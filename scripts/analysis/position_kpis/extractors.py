from __future__ import annotations

from dataclasses import dataclass, field


PLAY_PERIODS = {1, 2}
SHOT_TYPES = {"Miss", "Attempt Saved", "Goal", "Post"}
SHOT_ON_TARGET_TYPES = {"Attempt Saved", "Goal"}
LOSS_TYPES = {"Dispossessed", "Possession Loss", "Failed Touch", "Turnover"}
META_TYPES = {
    "Start",
    "End",
    "Start Delay",
    "End Delay",
    "Card",
    "Player Off",
    "Player On",
    "Team Set Up",
    "Formation Change",
    "Condition Change",
    "Collection End",
    "Deleted Event",
    "Injury Clearance",
}
TOUCH_TYPES = {
    "Pass",
    "Ball Touch",
    "Take On",
    "Dispossessed",
    "Miss",
    "Attempt Saved",
    "Goal",
    "Post",
    "Clearance",
    "Ball Recovery",
    "Interception",
    "Tackle",
    "Challenge",
}

SETUP_POSITION_MAP = {
    "1": "Goalkeeper",
    "2": "Defender",
    "3": "Midfielder",
    "4": "Forward",
    "5": "Substitute",
}


def safe_float(value, default: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def get_qualifier_value(event: dict, qualifier_name: str):
    for qualifier in event.get("qualifiers", []):
        if qualifier.get("qualifierName") == qualifier_name:
            return qualifier.get("value")
    return None


def has_qualifier(event: dict, qualifier_name: str) -> bool:
    return any(qualifier.get("qualifierName") == qualifier_name for qualifier in event.get("qualifiers", []))


def is_successful(event: dict) -> bool:
    return int(event.get("outcome") or 0) == 1


def coerce_position_label(raw_value) -> str | None:
    if raw_value is None:
        return None
    text = str(raw_value).strip()
    if not text:
        return None
    return SETUP_POSITION_MAP.get(text, text)


def infer_position_bucket(position_label: str | None, average_y: float | None) -> str | None:
    if not position_label:
        return None

    if position_label == "Goalkeeper":
        return "goalkeeper"

    if position_label == "Defender":
        if average_y is not None and (average_y <= 28 or average_y >= 72):
            return "full-back"
        return "centre-back"

    if position_label == "Midfielder":
        if average_y is not None and (average_y <= 26 or average_y >= 74):
            return "winger"
        return "midfielder"

    if position_label == "Forward":
        if average_y is not None and (average_y <= 22 or average_y >= 78):
            return "winger"
        return "forward"

    return None


@dataclass
class PlayerMetricAccumulator:
    player_id: str
    player_name: str
    team_name: str
    coarse_position: str | None = None
    on_pitch: bool = False
    started_match: bool = False
    entered_minute: float | None = None
    y_sum: float = 0.0
    y_count: int = 0
    metrics: dict[str, float] = field(default_factory=dict)
    unresolved: dict[str, str] = field(default_factory=dict)
    metric_event_ids: dict[str, set[str]] = field(default_factory=dict)

    def add(self, metric_id: str, value: float = 1.0) -> None:
        self.metrics[metric_id] = self.metrics.get(metric_id, 0.0) + value

    def add_once(self, metric_id: str, event_key: str | int | None, value: float = 1.0) -> None:
        if event_key is None:
            self.add(metric_id, value)
            return

        event_key_text = str(event_key)
        seen = self.metric_event_ids.setdefault(metric_id, set())
        if event_key_text in seen:
            return

        seen.add(event_key_text)
        self.add(metric_id, value)

    def average_y(self) -> float | None:
        if self.y_count <= 0:
            return None
        return self.y_sum / self.y_count

    def touch(self, event: dict) -> None:
        if event.get("typeName") in TOUCH_TYPES:
            self.y_sum += safe_float(event.get("y"))
            self.y_count += 1


def build_ratio(numerator: float, denominator: float) -> float | None:
    if denominator <= 0:
        return None
    return numerator / denominator
