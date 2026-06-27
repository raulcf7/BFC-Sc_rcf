from __future__ import annotations

from math import atan2, exp, hypot

from scripts.analysis.position_kpis.extractors import get_qualifier_value, has_qualifier, safe_float


PITCH_LENGTH_METERS = 105.0
PITCH_WIDTH_METERS = 68.0
GOAL_WIDTH_METERS = 7.32
PENALTY_XG = 0.76
ON_TARGET_TYPES = {"Attempt Saved", "Goal"}


def _sigmoid(value: float) -> float:
    if value >= 0:
        z = exp(-value)
        return 1.0 / (1.0 + z)
    z = exp(value)
    return z / (1.0 + z)


def _shot_distance_and_angle(event: dict) -> tuple[float, float]:
    x_to_goal = max(0.1, (100.0 - safe_float(event.get("x"))) * PITCH_LENGTH_METERS / 100.0)
    y_offset = (safe_float(event.get("y")) - 50.0) * PITCH_WIDTH_METERS / 100.0
    distance = hypot(x_to_goal, y_offset)
    denominator = max(0.1, x_to_goal * x_to_goal + y_offset * y_offset - (GOAL_WIDTH_METERS / 2.0) ** 2)
    angle = atan2(GOAL_WIDTH_METERS * x_to_goal, denominator)
    return distance, max(0.0, angle)


def _related_pass_has_qualifier(event: dict, event_by_id: dict[str, dict] | None, qualifier_name: str) -> bool:
    if not event_by_id:
        return False
    for related_name in ("Related Event ID", "2nd Related Event ID"):
        related_id = get_qualifier_value(event, related_name)
        if related_id is None:
            continue
        related_event = event_by_id.get(str(related_id))
        if related_event and related_event.get("typeName") == "Pass" and has_qualifier(related_event, qualifier_name):
            return True
    return False


def estimate_shot_xg(event: dict, event_by_id: dict[str, dict] | None = None) -> float:
    """Estimate pre-shot BFC xG from Opta EventingData fields.

    This deliberately avoids post-shot fields such as Goal Mouth, goalkeeper coordinates,
    and blocked-shot coordinates so the value remains a pre-shot chance-quality estimate.
    """
    if has_qualifier(event, "Penalty"):
        return PENALTY_XG

    distance, angle = _shot_distance_and_angle(event)
    logit = -1.90 - 0.080 * distance + 1.40 * angle

    if has_qualifier(event, "Big Chance"):
        logit += 0.85
    if has_qualifier(event, "1 on 1"):
        logit += 0.45
    if has_qualifier(event, "Assisted") or has_qualifier(event, "Intentional Assist"):
        logit += 0.18
    if has_qualifier(event, "Head"):
        logit -= 0.55
    if has_qualifier(event, "From Corner"):
        logit -= 0.25
    if has_qualifier(event, "Out of Box-Centre") or has_qualifier(event, "Out of Box-Left") or has_qualifier(event, "Out of Box-Right"):
        logit -= 0.35
    if _related_pass_has_qualifier(event, event_by_id, "Cross"):
        logit -= 0.20
    if _related_pass_has_qualifier(event, event_by_id, "Through Ball") or _related_pass_has_qualifier(event, event_by_id, "Put Through"):
        logit += 0.20

    return min(0.95, max(0.01, _sigmoid(logit)))


def estimate_shot_xgot(event: dict, event_by_id: dict[str, dict] | None = None) -> float | None:
    """Estimate post-shot BFC xGoT from on-target Opta EventingData shots.

    Penalties are excluded because the goalkeeper KPI definition is non-penalty goals
    prevented. This is not official Opta xGoT.
    """
    if str(event.get("typeName") or "") not in ON_TARGET_TYPES:
        return None
    if has_qualifier(event, "Penalty") or has_qualifier(event, "Own Goal"):
        return None

    base_xg = estimate_shot_xg(event, event_by_id)
    goalmouth_y = safe_float(get_qualifier_value(event, "Goal Mouth Y"), 50.0)
    goalmouth_z = safe_float(get_qualifier_value(event, "Goal Mouth Z"), 18.0)
    horizontal_difficulty = min(1.0, abs(goalmouth_y - 50.0) / 50.0)
    vertical_difficulty = min(1.0, max(0.0, goalmouth_z) / 100.0)

    logit = -1.35 + 2.80 * base_xg + 1.05 * horizontal_difficulty + 0.65 * vertical_difficulty
    if has_qualifier(event, "Big Chance"):
        logit += 0.25
    if has_qualifier(event, "1 on 1"):
        logit += 0.20
    if has_qualifier(event, "Head"):
        logit -= 0.15

    return min(0.98, max(0.01, _sigmoid(logit)))
