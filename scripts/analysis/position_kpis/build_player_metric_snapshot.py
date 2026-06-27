from __future__ import annotations

import argparse
import json
import sys
from collections import defaultdict
from datetime import datetime, timezone
from math import hypot
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[3]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.analysis.position_kpis.extractors import (
    META_TYPES,
    PLAY_PERIODS,
    SHOT_ON_TARGET_TYPES,
    SHOT_TYPES,
    LOSS_TYPES,
    PlayerMetricAccumulator,
    coerce_position_label,
    get_qualifier_value,
    has_qualifier,
    infer_position_bucket,
    is_successful,
    safe_float,
)
from scripts.analysis.position_kpis.normalization_context import PlayerContextAccumulator
from scripts.analysis.position_kpis.opta_mapping import resolve_all_kpi_values
from scripts.analysis.position_kpis.xg_model import estimate_shot_xg, estimate_shot_xgot


EVENTING_ROOT = PROJECT_ROOT / "scripts" / "scraping" / "data" / "EventingData"
DERIVED_ROOT = PROJECT_ROOT / "scripts" / "scraping" / "data" / "derived" / "position_kpis"
POSITION_INDEX_ROOT = PROJECT_ROOT / "scripts" / "scraping" / "data" / "derived" / "position_kpis_by_position"
ENTITY_DICTIONARY_PATH = PROJECT_ROOT / "scripts" / "scraping" / "data" / "entities" / "master_entities.json"
CARRY_MIN_SECONDS = 0.5
CARRY_MAX_SECONDS = 15.0
CARRY_MIN_DISTANCE = 5.0
CARRY_PROGRESSIVE_X_GAIN = 15.0
PITCH_LENGTH_METERS = 105.0
PITCH_WIDTH_METERS = 68.0
ACCELERATION_PROXY_MAX_SECONDS = 5.0
ACCELERATION_PROXY_MIN_DISTANCE_METERS = 10.0
ACCELERATION_PROXY_MIN_FORWARD_GAIN_METERS = 10.0
ACCELERATION_PROXY_MIN_SPEED_METERS_PER_SECOND = 3.0
THROW_IN_BOX_VALUE_WINDOW_SECONDS = 10.0
THROW_IN_BOX_VALUE_MAX_SAME_TEAM_EVENTS = 5
CARRY_TERMINAL_TYPES = {
    "Pass",
    "Ball Touch",
    "Take On",
    "Dispossessed",
    "Possession Loss",
    "Failed Touch",
    "Turnover",
    "Miss",
    "Attempt Saved",
    "Goal",
    "Post",
}
CARRY_CONTROL_TYPES = {"Ball Touch", "Take On", "Ball Recovery", "Interception"}


def load_entity_dictionary() -> dict | None:
    if not ENTITY_DICTIONARY_PATH.exists():
        return None
    with ENTITY_DICTIONARY_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def resolve_league_context(dictionary: dict | None, provider_league: str) -> tuple[str | None, str | None, str]:
    if not dictionary:
        return None, None, provider_league.replace("_", " ")

    league_uid = dictionary.get("lookups", {}).get("by_source", {}).get("league", {}).get(f"opta_scoresway:{provider_league}")
    league_entity = (dictionary.get("entities", {}).get("leagues", {}) or {}).get(league_uid or "", {})
    league_id = league_entity.get("source_ids", {}).get("fotmob")
    league_name = league_entity.get("display_name") or provider_league.replace("_", " ")
    return str(league_uid) if league_uid else None, str(league_id) if league_id is not None else None, str(league_name)


def resolve_team_context(dictionary: dict | None, league_id: str | None, provider_team_name: str) -> tuple[str | None, str | None, str]:
    if not dictionary or not league_id:
        return None, None, provider_team_name

    team_uid = dictionary.get("lookups", {}).get("by_source", {}).get("team", {}).get(
        f"opta_scoresway:{league_id}:{provider_team_name}"
    )
    team_entity = (dictionary.get("entities", {}).get("teams", {}) or {}).get(team_uid or "", {})
    team_id = team_entity.get("source_ids", {}).get("fotmob")
    team_name = team_entity.get("display_name") or provider_team_name
    return str(team_uid) if team_uid else None, str(team_id) if team_id is not None else None, str(team_name)


def resolve_player_context(
    dictionary: dict | None,
    league_id: str | None,
    team_id: str | None,
    provider_player_name: str,
) -> tuple[str | None, str]:
    if not dictionary or not league_id or not team_id:
        return None, provider_player_name

    player_uid = dictionary.get("lookups", {}).get("by_source", {}).get("player", {}).get(
        f"opta_scoresway:{league_id}:{team_id}:{provider_player_name}"
    )
    player_entity = (dictionary.get("entities", {}).get("players", {}) or {}).get(player_uid or "", {})
    player_name = player_entity.get("display_name") or provider_player_name
    return str(player_uid) if player_uid else None, str(player_name)


def read_match(file_path: Path) -> dict:
    with file_path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def get_match_clock_minutes(event: dict) -> float:
    return safe_float(event.get("timeMin")) + safe_float(event.get("timeSec")) / 60.0


def get_match_clock_seconds(event: dict) -> float:
    return safe_float(event.get("timeMin")) * 60.0 + safe_float(event.get("timeSec"))


def get_or_create_player(team_players: dict[str, PlayerMetricAccumulator], event: dict) -> PlayerMetricAccumulator | None:
    player_id = event.get("playerId")
    if not player_id:
        return None
    player_name = str(event.get("playerName") or "").strip()
    if player_id not in team_players:
        team_players[player_id] = PlayerMetricAccumulator(
            player_id=str(player_id),
            player_name=player_name or "Unknown",
            team_name=str(event.get("teamName") or "Unknown"),
        )
    elif player_name and team_players[player_id].player_name in {str(player_id), "Unknown"}:
        # Team Set Up only exposes player ids; the first real event usually carries playerName.
        team_players[player_id].player_name = player_name
    return team_players[player_id]


def is_player_name_placeholder(player_id: object, player_name: object) -> bool:
    normalized_name = str(player_name or "").strip()
    return normalized_name in {"", "Unknown", str(player_id)}


def parse_team_setup(team_players: dict[str, PlayerMetricAccumulator], setup_event: dict) -> None:
    involved = [item.strip() for item in str(get_qualifier_value(setup_event, "Involved") or "").split(",") if item.strip()]
    positions = [item.strip() for item in str(get_qualifier_value(setup_event, "Player Position") or "").split(",") if item.strip()]
    formation_positions = [
        item.strip()
        for item in str(get_qualifier_value(setup_event, "Team Player Formation") or "").split(",")
        if item.strip()
    ]

    for index, player_id in enumerate(involved):
        formation_position = formation_positions[index] if index < len(formation_positions) else None
        if formation_position == "1":
            coarse_position = "Goalkeeper"
        elif formation_position == "0":
            coarse_position = "Substitute"
        else:
            coarse_position = coerce_position_label(positions[index] if index < len(positions) else None)
        if player_id not in team_players:
            team_players[player_id] = PlayerMetricAccumulator(
                player_id=player_id,
                player_name=player_id,
                team_name=str(setup_event.get("teamName") or "Unknown"),
            )
        player = team_players[player_id]
        player.coarse_position = coarse_position
        if coarse_position and coarse_position != "Substitute":
            player.on_pitch = True
            player.started_match = True
            player.entered_minute = 0.0


def close_player_interval(player: PlayerMetricAccumulator, context: PlayerContextAccumulator, match_minute: float, real_match_minute: float) -> None:
    if not player.on_pitch or player.entered_minute is None:
        return

    interval_start = player.entered_minute
    context.minutes_played += max(0.0, min(90.0, match_minute) - min(90.0, interval_start))
    context.minutes_played_real += max(0.0, real_match_minute - interval_start)
    player.on_pitch = False
    player.entered_minute = None


def is_pass_into_box(event: dict) -> bool:
    end_x = safe_float(get_qualifier_value(event, "Pass End X"))
    end_y = safe_float(get_qualifier_value(event, "Pass End Y"))
    return end_x >= 83 and 21 <= end_y <= 79


def is_successful_throw_in_to_box(event: dict) -> bool:
    return str(event.get("typeName") or "") == "Pass" and is_successful(event) and has_qualifier(event, "Throw-in") and is_pass_into_box(event)


def is_pass_into_final_third(event: dict) -> bool:
    return safe_float(get_qualifier_value(event, "Pass End X")) >= 66.7


def is_forward_pass(event: dict) -> bool:
    return safe_float(get_qualifier_value(event, "Pass End X")) > safe_float(event.get("x")) + 5


def is_progressive_pass(event: dict) -> bool:
    return safe_float(get_qualifier_value(event, "Pass End X")) - safe_float(event.get("x")) >= 15


def is_short_medium_pass(event: dict) -> bool:
    length = safe_float(get_qualifier_value(event, "Length"))
    excluded_qualifiers = ("Long Ball", "Cross", "Corner Taken", "Free Kick Taken", "Throw-in", "Goal Kick")
    return length < 15 and not any(has_qualifier(event, qualifier) for qualifier in excluded_qualifiers)


def is_dangerous_take_on(event: dict) -> bool:
    return safe_float(event.get("x")) >= 66.7


def is_line_breaking_pass(event: dict) -> bool:
    return has_qualifier(event, "Through Ball") or has_qualifier(event, "Put Through")


def is_own_half_event(event: dict) -> bool:
    return safe_float(event.get("x")) < 50


def add_ball_loss(player: PlayerMetricAccumulator, event: dict) -> None:
    player.add("ball_losses")
    if is_own_half_event(event):
        player.add("losses_own_half")


def is_team_ball_loss_event(event: dict) -> bool:
    event_type = str(event.get("typeName") or "")
    if event_type in LOSS_TYPES:
        return True
    return event_type in {"Pass", "Take On"} and not is_successful(event)


def is_offensive_duel_event(event: dict) -> bool:
    return str(event.get("typeName") or "") in {"Aerial", "Challenge", "Tackle", "Take On"} and has_qualifier(event, "Offensive")


def is_defensive_duel_event(event: dict) -> bool:
    return str(event.get("typeName") or "") in {"Challenge", "Tackle"} and has_qualifier(event, "Defensive")


def is_defensive_pressure_event(event: dict) -> bool:
    event_type = str(event.get("typeName") or "")
    if event_type in {"Challenge", "Tackle"}:
        return has_qualifier(event, "Defensive")
    return event_type == "Foul" and has_qualifier(event, "Attempted Tackle")


def get_event_xy(event: dict) -> tuple[float, float] | None:
    if event.get("x") is None or event.get("y") is None:
        return None
    return safe_float(event.get("x")), safe_float(event.get("y"))


def get_pass_end_xy(event: dict) -> tuple[float, float] | None:
    end_x = get_qualifier_value(event, "Pass End X")
    end_y = get_qualifier_value(event, "Pass End Y")
    if end_x is None or end_y is None:
        return None
    return safe_float(end_x), safe_float(end_y)


def is_carry_terminal_event(event: dict) -> bool:
    return str(event.get("typeName") or "") in CARRY_TERMINAL_TYPES and get_event_xy(event) is not None


def is_carry_control_event(event: dict) -> bool:
    event_type = str(event.get("typeName") or "")
    return event_type in CARRY_CONTROL_TYPES and is_successful(event) and get_event_xy(event) is not None


def is_carry_terminal_successful(event: dict) -> bool:
    event_type = str(event.get("typeName") or "")
    if event_type in LOSS_TYPES:
        return False
    if event_type in {"Pass", "Take On", "Ball Touch"}:
        return is_successful(event)
    if event_type in SHOT_TYPES:
        return True
    return is_successful(event)


def get_carry_movement_meters(start_x: float, start_y: float, end_x: float, end_y: float) -> tuple[float, float]:
    delta_x_meters = (end_x - start_x) * PITCH_LENGTH_METERS / 100.0
    delta_y_meters = (end_y - start_y) * PITCH_WIDTH_METERS / 100.0
    return hypot(delta_x_meters, delta_y_meters), delta_x_meters


def add_progressive_carry_if_applicable(
    player: PlayerMetricAccumulator,
    event: dict,
    carry_points: dict[tuple[str, str], dict],
) -> None:
    if not is_carry_terminal_event(event):
        return

    team_name = str(event.get("teamName") or "")
    player_id = str(player.player_id)
    start = carry_points.get((team_name, player_id))
    end_xy = get_event_xy(event)
    if not start or not end_xy:
        return
    if start.get("event_key") == get_event_key(event):
        return
    if start.get("period_id") != event.get("periodId"):
        return

    seconds_elapsed = get_match_clock_seconds(event) - float(start.get("second", 0.0))
    if seconds_elapsed < CARRY_MIN_SECONDS or seconds_elapsed > CARRY_MAX_SECONDS:
        return

    start_x = float(start["x"])
    start_y = float(start["y"])
    end_x, end_y = end_xy
    carry_distance = hypot(end_x - start_x, end_y - start_y)
    if carry_distance < CARRY_MIN_DISTANCE:
        return

    distance_meters, forward_gain_meters = get_carry_movement_meters(start_x, start_y, end_x, end_y)
    speed_meters_per_second = distance_meters / seconds_elapsed
    if (
        seconds_elapsed <= ACCELERATION_PROXY_MAX_SECONDS
        and distance_meters >= ACCELERATION_PROXY_MIN_DISTANCE_METERS
        and forward_gain_meters >= ACCELERATION_PROXY_MIN_FORWARD_GAIN_METERS
        and speed_meters_per_second >= ACCELERATION_PROXY_MIN_SPEED_METERS_PER_SECOND
    ):
        player.add("accelerations")

    if end_x - start_x < CARRY_PROGRESSIVE_X_GAIN:
        return

    player.add("progressive_carry_attempts")
    if is_carry_terminal_successful(event):
        player.add("progressive_carry_success")


def clear_carry_points_for_other_teams(carry_points: dict[tuple[str, str], dict], team_name: str) -> None:
    for key in list(carry_points):
        if key[0] != team_name:
            carry_points.pop(key, None)


def clear_pending_throw_ins_for_other_teams(pending_throw_ins: dict[str, dict], team_name: str) -> None:
    for pending_team in list(pending_throw_ins):
        if pending_team != team_name:
            pending_throw_ins.pop(pending_team, None)


def credit_throw_in_box_value_if_applicable(
    team_players: dict[str, PlayerMetricAccumulator],
    event: dict,
    pending_throw_ins: dict[str, dict],
    event_by_id: dict[str, dict],
) -> None:
    if str(event.get("typeName") or "") not in SHOT_TYPES:
        return

    team_name = str(event.get("teamName") or "")
    pending = pending_throw_ins.get(team_name)
    if not pending:
        return
    if pending.get("period_id") != event.get("periodId"):
        pending_throw_ins.pop(team_name, None)
        return

    seconds_elapsed = get_match_clock_seconds(event) - float(pending.get("second", 0.0))
    if seconds_elapsed > THROW_IN_BOX_VALUE_WINDOW_SECONDS:
        pending_throw_ins.pop(team_name, None)
        return
    if int(pending.get("events", 0)) > THROW_IN_BOX_VALUE_MAX_SAME_TEAM_EVENTS:
        pending_throw_ins.pop(team_name, None)
        return
    if not is_xa_eligible_shot(event):
        return

    thrower = team_players.get(str(pending.get("player_id") or ""))
    if thrower:
        thrower.add_once(
            "throw_in_vaep_to_box",
            f"{pending.get('event_key')}:{get_event_key(event)}",
            estimate_shot_xg(event, event_by_id),
        )


def is_touch_in_box(event: dict) -> bool:
    x = safe_float(event.get("x"))
    y = safe_float(event.get("y"))
    return x >= 83 and 21 <= y <= 79


def get_event_key(event: dict) -> str | None:
    event_id = event.get("eventId") or event.get("id")
    return str(event_id) if event_id is not None else None


def get_related_event_ids(event: dict) -> list[str]:
    related_ids = []
    for qualifier_name in ("Related Event ID", "2nd Related Event ID"):
        related_id = get_qualifier_value(event, qualifier_name)
        if related_id is not None:
            related_ids.append(str(related_id))
    return related_ids


def get_event_sort_value(event: dict) -> float:
    event_id = event.get("eventId") or event.get("id")
    try:
        return float(event_id)
    except (TypeError, ValueError):
        return get_match_clock_seconds(event)


def is_xa_eligible_shot(event: dict) -> bool:
    return str(event.get("typeName") or "") in SHOT_TYPES and not has_qualifier(event, "Penalty") and not has_qualifier(event, "Own Goal")


def select_xa_pass_event(shot_event: dict, event_by_id: dict[str, dict]) -> dict | None:
    shot_team = str(shot_event.get("teamName") or "")
    pass_events = []
    for related_event_id in get_related_event_ids(shot_event):
        related_event = event_by_id.get(related_event_id)
        if not related_event or related_event.get("typeName") != "Pass":
            continue
        if str(related_event.get("teamName") or "") != shot_team:
            continue
        pass_events.append(related_event)
    if not pass_events:
        return None
    return max(pass_events, key=get_event_sort_value)


def credit_shot_chain_metrics(
    team_players: dict[str, PlayerMetricAccumulator],
    shot_event: dict,
    event_by_id: dict[str, dict],
) -> None:
    if str(shot_event.get("typeName") or "") not in SHOT_TYPES:
        return

    shot_team = str(shot_event.get("teamName") or "")
    shot_event_key = get_event_key(shot_event)
    scorer = get_or_create_player(team_players, shot_event)

    for related_event_id in get_related_event_ids(shot_event):
        related_event = event_by_id.get(related_event_id)
        if not related_event or related_event.get("typeName") != "Pass":
            continue
        if str(related_event.get("teamName") or "") != shot_team:
            continue

        passer = get_or_create_player(team_players, related_event)
        if passer:
            passer.add_once("passes_ending_in_shot", get_event_key(related_event))

        if scorer and shot_event.get("typeName") == "Goal" and has_qualifier(related_event, "Cross"):
            scorer.add_once("goals_from_crosses", f"{shot_event_key}:{related_event_id}")

    if is_xa_eligible_shot(shot_event):
        xa_pass_event = select_xa_pass_event(shot_event, event_by_id)
        if xa_pass_event:
            xa_passer = get_or_create_player(team_players, xa_pass_event)
            if xa_passer:
                xa_passer.add_once("xA", f"xA:{shot_event_key}", estimate_shot_xg(shot_event, event_by_id))


def enrich_player_metrics(player: PlayerMetricAccumulator, event: dict, event_by_id: dict[str, dict] | None = None) -> None:
    event_type = str(event.get("typeName") or "")
    if event_type in META_TYPES:
        return

    player.touch(event)
    if event_type in SHOT_TYPES:
        player.add("xg", estimate_shot_xg(event, event_by_id))

    if event_type == "Pass":
        if not is_successful(event):
            add_ball_loss(player, event)
        if is_progressive_pass(event):
            player.add("progressive_pass_attempts")
            if is_successful(event):
                player.add("progressive_pass_success")
        if has_qualifier(event, "Long Ball"):
            player.add("long_ball_attempts")
            if is_successful(event):
                player.add("long_ball_success")
        if is_short_medium_pass(event):
            player.add("short_medium_pass_attempts")
            if is_successful(event):
                player.add("short_medium_pass_success")
        if is_forward_pass(event):
            player.add("forward_pass_attempts")
            if is_successful(event):
                player.add("forward_pass_success")
        if is_pass_into_final_third(event):
            player.add("final_third_pass_attempts")
            if is_successful(event):
                player.add("final_third_pass_success")
        if is_pass_into_box(event):
            player.add("pass_to_box_attempts")
            if is_successful(event):
                player.add("pass_to_box_success")
            if has_qualifier(event, "Cross"):
                player.add("cross_to_box_attempts")
                if is_successful(event):
                    player.add("cross_to_box_success")
        if has_qualifier(event, "Assist") or has_qualifier(event, "Intentional Assist"):
            player.add("assists")
        if int(event.get("keyPass") or 0) == 1:
            player.add("key_passes")
            player.add_once("passes_ending_in_shot", get_event_key(event))
        if is_line_breaking_pass(event) and is_successful(event):
            player.add("line_breaking_passes")

    elif event_type == "Take On":
        if is_offensive_duel_event(event):
            player.add("offensive_duel_attempts")
            if is_successful(event):
                player.add("offensive_duel_wins")
        if not is_successful(event):
            add_ball_loss(player, event)
        if is_dangerous_take_on(event):
            player.add("dangerous_take_on_attempts")
            if is_successful(event):
                player.add("dangerous_take_on_success")

    elif event_type in {"Aerial", "Tackle", "Challenge"}:
        if event_type == "Aerial":
            player.add("aerial_duel_attempts")
            if is_successful(event):
                player.add("aerial_duel_wins")
        if is_offensive_duel_event(event):
            player.add("offensive_duel_attempts")
            if is_successful(event):
                player.add("offensive_duel_wins")
        if is_defensive_duel_event(event):
            player.add("defensive_duel_attempts")
            player.add("one_v_one_defensive_duel_attempts")
            if is_successful(event):
                player.add("defensive_duel_wins")
                player.add("one_v_one_defensive_duel_wins")
        if is_defensive_pressure_event(event):
            player.add("defensive_pressures")

    elif event_type == "Interception":
        player.add("interceptions")

    elif event_type == "Clearance":
        player.add("clearances")

    elif event_type == "Ball Recovery":
        player.add("recoveries")
        if safe_float(event.get("x")) >= 66.7:
            player.add("recoveries_final_third")
        if safe_float(event.get("x")) >= 50:
            player.add("recoveries_opponent_half")

    elif event_type == "Foul":
        player.add("fouls_committed")
        if is_defensive_pressure_event(event):
            player.add("defensive_pressures")

    elif event_type == "Claim":
        player.add("keeper_claims")

    elif event_type == "Keeper Sweeper":
        player.add("keeper_sweeper_actions")

    elif event_type == "Save":
        player.add("saves")

    elif event_type in LOSS_TYPES:
        add_ball_loss(player, event)

    elif event_type == "Goal":
        player.add("goals")
        player.add("shots_on_target")
        if not has_qualifier(event, "Penalty"):
            player.add("non_penalty_goals")

    elif event_type == "Miss":
        player.add("misses")

    elif event_type == "Post":
        player.add("shots_post")

    elif event_type in SHOT_ON_TARGET_TYPES:
        player.add("shots_on_target")

    if is_touch_in_box(event):
        player.add("touches_in_opp_box")


def finalize_row_payload(
    player: PlayerMetricAccumulator,
    context: PlayerContextAccumulator,
) -> tuple[dict[str, float | None], dict[str, str], dict[str, dict]]:
    metrics = dict(player.metrics)
    unresolved = dict(player.unresolved)
    resolved_metrics, resolved_unresolved, mapping_traces = resolve_all_kpi_values(player, context)

    metrics.update(resolved_metrics)
    unresolved.update(resolved_unresolved)

    return metrics, unresolved, mapping_traces


def process_match(file_path: Path) -> dict[str, dict]:
    match = read_match(file_path)
    match_info = match.get("matchInfo") or {}
    events = match.get("events") or []
    provider_league = file_path.parts[-3]
    season = file_path.parts[-2]

    team_players: dict[str, dict[str, PlayerMetricAccumulator]] = defaultdict(dict)
    team_contexts: dict[str, dict[str, PlayerContextAccumulator]] = defaultdict(dict)
    goal_sequence: list[tuple[str, str]] = []
    event_by_id: dict[str, dict] = {}
    last_team_loss_second: dict[str, float] = {}
    pending_completed_pass_team: dict[str, dict] = {}
    pending_throw_ins_to_box: dict[str, dict] = {}
    carry_points: dict[tuple[str, str], dict] = {}
    match_clock = 90.0
    first_goal_assigned = False

    for event in events:
        event_by_id[str(event.get("eventId") or event.get("id") or "")] = event
        if event.get("periodId") in PLAY_PERIODS:
            match_clock = max(match_clock, get_match_clock_minutes(event))

        if event.get("typeName") == "Team Set Up":
            team_name = str(event.get("teamName") or "Unknown")
            parse_team_setup(team_players[team_name], event)

    for team_name, players in team_players.items():
        for player in players.values():
            team_contexts[team_name][player.player_id] = PlayerContextAccumulator(
                matches=1 if player.started_match else 0,
                starts=1 if player.started_match else 0,
            )

    current_goalkeepers: dict[str, str] = {}
    for team_name, players in team_players.items():
        for player_id, player in players.items():
            if player.coarse_position == "Goalkeeper" and player.on_pitch:
                current_goalkeepers[team_name] = player_id
                break

    home_team = str(match_info.get("homeTeam") or "")
    away_team = str(match_info.get("awayTeam") or "")
    team_names = [team for team in (home_team, away_team) if team]

    for event in events:
        team_name = str(event.get("teamName") or "")
        event_type = str(event.get("typeName") or "")
        match_minute = get_match_clock_minutes(event)

        if event_type == "Player Off":
            player = get_or_create_player(team_players[team_name], event)
            if player:
                context = team_contexts[team_name].setdefault(player.player_id, PlayerContextAccumulator(matches=1))
                close_player_interval(player, context, match_minute, match_minute)
                if current_goalkeepers.get(team_name) == player.player_id:
                    current_goalkeepers.pop(team_name, None)
            continue

        if event_type == "Player On":
            player = get_or_create_player(team_players[team_name], event)
            if player:
                player.coarse_position = coerce_position_label(get_qualifier_value(event, "Player Position")) or player.coarse_position
                player.on_pitch = True
                player.entered_minute = match_minute
                context = team_contexts[team_name].setdefault(player.player_id, PlayerContextAccumulator())
                context.matches = 1
                if player.coarse_position == "Goalkeeper":
                    current_goalkeepers[team_name] = player.player_id
            continue

        if event_type == "Player Changed Position":
            player = get_or_create_player(team_players[team_name], event)
            if player:
                player.coarse_position = coerce_position_label(get_qualifier_value(event, "Player Position")) or player.coarse_position
                if player.coarse_position == "Goalkeeper":
                    current_goalkeepers[team_name] = player.player_id
            continue

        if event.get("periodId") not in PLAY_PERIODS:
            continue

        player = get_or_create_player(team_players[team_name], event)
        if player:
            context = team_contexts[team_name].setdefault(player.player_id, PlayerContextAccumulator(matches=1))
            if event_type not in META_TYPES:
                context.actions_total += 1

            for pending_team in list(pending_completed_pass_team):
                if pending_team != team_name:
                    pending_completed_pass_team.pop(pending_team, None)
            clear_pending_throw_ins_for_other_teams(pending_throw_ins_to_box, team_name)
            if is_carry_terminal_event(event) or is_carry_control_event(event):
                clear_carry_points_for_other_teams(carry_points, team_name)

            pending_pass = pending_completed_pass_team.get(team_name)
            event_key = get_event_key(event)
            if pending_pass and event_key != pending_pass.get("event_key"):
                if player.player_id == current_goalkeepers.get(team_name):
                    player.add("back_passes_received_from_goalkeeper")
                pass_end = pending_pass.get("end_xy")
                if pass_end and is_carry_terminal_event(event):
                    carry_points[(team_name, player.player_id)] = {
                        "x": pass_end[0],
                        "y": pass_end[1],
                        "second": pending_pass.get("second", get_match_clock_seconds(event)),
                        "period_id": pending_pass.get("period_id"),
                        "event_key": f"pass-reception:{pending_pass.get('event_key')}:{player.player_id}",
                    }
                pending_completed_pass_team.pop(team_name, None)

            add_progressive_carry_if_applicable(player, event, carry_points)
            enrich_player_metrics(player, event, event_by_id)

            event_second = get_match_clock_seconds(event)
            pending_throw_in = pending_throw_ins_to_box.get(team_name)
            if pending_throw_in and event_key != pending_throw_in.get("event_key"):
                if pending_throw_in.get("period_id") != event.get("periodId"):
                    pending_throw_ins_to_box.pop(team_name, None)
                elif event_second - float(pending_throw_in.get("second", 0.0)) > THROW_IN_BOX_VALUE_WINDOW_SECONDS:
                    pending_throw_ins_to_box.pop(team_name, None)
                else:
                    pending_throw_in["events"] = int(pending_throw_in.get("events", 0)) + 1
                    if pending_throw_in["events"] <= THROW_IN_BOX_VALUE_MAX_SAME_TEAM_EVENTS:
                        credit_throw_in_box_value_if_applicable(
                            team_players[team_name],
                            event,
                            pending_throw_ins_to_box,
                            event_by_id,
                        )
                    else:
                        pending_throw_ins_to_box.pop(team_name, None)
            if event_type == "Ball Recovery":
                loss_second = last_team_loss_second.get(team_name)
                if loss_second is not None and 0 <= event_second - loss_second <= 5:
                    player.add("quick_recoveries_after_loss")
            if is_team_ball_loss_event(event):
                last_team_loss_second[team_name] = event_second
                carry_points.pop((team_name, player.player_id), None)
                pending_throw_ins_to_box.pop(team_name, None)
            if event_type == "Pass" and is_successful(event):
                if is_successful_throw_in_to_box(event):
                    pending_throw_ins_to_box[team_name] = {
                        "player_id": player.player_id,
                        "event_key": event_key or "",
                        "second": event_second,
                        "period_id": event.get("periodId"),
                        "events": 0,
                    }
                pending_completed_pass_team[team_name] = {
                    "event_key": event_key or "",
                    "end_xy": get_pass_end_xy(event),
                    "second": event_second,
                    "period_id": event.get("periodId"),
                }
                carry_points.pop((team_name, player.player_id), None)
            elif is_carry_control_event(event):
                event_xy = get_event_xy(event)
                if event_xy:
                    carry_points[(team_name, player.player_id)] = {
                        "x": event_xy[0],
                        "y": event_xy[1],
                        "second": event_second,
                        "period_id": event.get("periodId"),
                        "event_key": event_key,
                    }
            elif event_type in SHOT_TYPES:
                carry_points.pop((team_name, player.player_id), None)

            if event_type == "Goal":
                own_goal = has_qualifier(event, "Own Goal")
                if not own_goal and not first_goal_assigned:
                    player.add("first_goals")
                    first_goal_assigned = True
                goal_sequence.append((team_name, player.player_id))

        if event_type in SHOT_TYPES:
            credit_shot_chain_metrics(team_players[team_name], event, event_by_id)
            for opponent_team in team_names:
                if opponent_team and opponent_team != team_name:
                    goalkeeper_id = current_goalkeepers.get(opponent_team)
                    if goalkeeper_id:
                        goalkeeper = team_players[opponent_team].get(goalkeeper_id)
                        opponent_context = team_contexts[opponent_team].setdefault(goalkeeper_id, PlayerContextAccumulator(matches=1))
                        opponent_context.shots_against += 1
                        xgot = estimate_shot_xgot(event, event_by_id)
                        if goalkeeper and xgot is not None:
                            goalkeeper.add("xgot_faced", xgot)
                        if event_type == "Goal":
                            opponent_context.goals_conceded += 1
                            if goalkeeper and not has_qualifier(event, "Penalty") and not has_qualifier(event, "Own Goal"):
                                goalkeeper.add("non_penalty_goals_conceded")

    for team_name, players in team_players.items():
        for player in players.values():
            context = team_contexts[team_name].setdefault(player.player_id, PlayerContextAccumulator(matches=1))
            close_player_interval(player, context, match_clock, match_clock)
            if player.started_match and player.coarse_position == "Goalkeeper" and context.goals_conceded == 0:
                context.clean_sheets += 1

    home_score = int(match_info.get("score", {}).get("home") or 0)
    away_score = int(match_info.get("score", {}).get("away") or 0)
    if home_score != away_score:
        winning_team = home_team if home_score > away_score else away_team
        losing_goals = away_score if winning_team == home_team else home_score
        winning_goals = [player_id for team_name, player_id in goal_sequence if team_name == winning_team]
        if len(winning_goals) > losing_goals:
            winner_id = winning_goals[losing_goals]
            winner = team_players[winning_team].get(winner_id)
            if winner:
                winner.add("winning_goals")

    rows = {}
    for team_name, players in team_players.items():
        for player_id, player in players.items():
            context = team_contexts[team_name].setdefault(player_id, PlayerContextAccumulator(matches=1))
            rows[f"{team_name}:{player_id}"] = {
                "player_id": player.player_id,
                "player_name": player.player_name,
                "team_name": player.team_name,
                "provider_league": provider_league,
                "season": season,
                "primary_position_raw": player.coarse_position,
                "position_bucket": infer_position_bucket(player.coarse_position, player.average_y()),
                "context": context.to_payload(),
                "metrics": dict(player.metrics),
                "unresolved": dict(player.unresolved),
            }

    return rows


def merge_rows(existing: dict, incoming: dict) -> dict:
    for key, row in incoming.items():
        if key not in existing:
            existing[key] = row
            continue

        current = existing[key]
        if is_player_name_placeholder(current.get("player_id"), current.get("player_name")) and not is_player_name_placeholder(
            row.get("player_id"), row.get("player_name")
        ):
            current["player_name"] = row["player_name"]
        current_context = current["context"]
        next_context = row["context"]
        for field in current_context:
            if isinstance(current_context[field], (int, float)) and isinstance(next_context[field], (int, float)):
                current_context[field] += next_context[field]

        for metric_id, metric_value in row["metrics"].items():
            if metric_value is None:
                continue
            previous = current["metrics"].get(metric_id)
            if previous is None:
                current["metrics"][metric_id] = metric_value
            else:
                current["metrics"][metric_id] = previous + metric_value

        current["unresolved"].update(row["unresolved"])
        if not current.get("primary_position_raw") and row.get("primary_position_raw"):
            current["primary_position_raw"] = row["primary_position_raw"]
        if not current.get("position_bucket") and row.get("position_bucket"):
            current["position_bucket"] = row["position_bucket"]

    return existing


def build_rows_payload(
    merged_rows: dict,
    dictionary: dict | None,
    provider_league: str,
    season: str,
) -> list[dict]:
    league_uid, league_id, league_name = resolve_league_context(dictionary, provider_league)
    rows = []

    for row in merged_rows.values():
        if safe_float(row["context"].get("minutes_played_real")) <= 0:
            continue
        team_uid, team_id, team_name = resolve_team_context(dictionary, league_id, row["team_name"])
        player_uid, player_display_name = resolve_player_context(dictionary, league_id, team_id, row["player_name"])
        metrics, unresolved, mapping_traces = finalize_row_payload(
            PlayerMetricAccumulator(
                player_id=row["player_id"],
                player_name=row["player_name"],
                team_name=row["team_name"],
                coarse_position=row["primary_position_raw"],
                metrics=row["metrics"],
                unresolved=row["unresolved"],
            ),
            PlayerContextAccumulator(**row["context"]),
        )
        rows.append(
            {
                "player_uid": player_uid,
                "player_id": row["player_id"],
                "player_name": row["player_name"],
                "player_display_name": player_display_name,
                "team_uid": team_uid,
                "team_id": team_id,
                "team_name": team_name,
                "league_uid": league_uid,
                "league_id": league_id,
                "league_name": league_name,
                "season": season,
                "provider_league": provider_league,
                "primary_position_raw": row["primary_position_raw"],
                "position_bucket": row["position_bucket"],
                "context": row["context"],
                "metrics": metrics,
                "unresolved": unresolved,
                "mapping_traces": mapping_traces,
            }
        )

    rows.sort(key=lambda item: (item["league_name"], item["team_name"], item["player_display_name"]))
    return rows


def iter_match_files(league: str, season: str) -> list[Path]:
    league_root = EVENTING_ROOT / league / season
    if not league_root.exists():
        raise FileNotFoundError(f"Eventing folder not found: {league_root}")
    return sorted(league_root.glob("*.json"))


def discover_leagues_for_season(season: str) -> list[str]:
    if not EVENTING_ROOT.exists():
        raise FileNotFoundError(f"Eventing root not found: {EVENTING_ROOT}")

    leagues = []
    for league_root in sorted(EVENTING_ROOT.iterdir()):
        if not league_root.is_dir():
            continue
        season_root = league_root / season
        if season_root.exists() and any(season_root.glob("*.json")):
            leagues.append(league_root.name)
    return leagues


def discover_available_seasons() -> list[str]:
    if not EVENTING_ROOT.exists():
        raise FileNotFoundError(f"Eventing root not found: {EVENTING_ROOT}")

    seasons = set()
    for league_root in sorted(EVENTING_ROOT.iterdir()):
        if not league_root.is_dir():
            continue
        for season_root in league_root.iterdir():
            if season_root.is_dir() and any(season_root.glob("*.json")):
                seasons.add(season_root.name)
    return sorted(seasons)


def build_snapshot(league: str, season: str, max_files: int | None = None) -> dict:
    dictionary = load_entity_dictionary()
    merged_rows = {}
    files = iter_match_files(league, season)
    if max_files is not None:
        files = files[: max(0, max_files)]

    for file_path in files:
        merge_rows(merged_rows, process_match(file_path))

    rows = build_rows_payload(merged_rows, dictionary, league, season)

    return {
        "meta": {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "league_id": rows[0]["league_id"] if rows else None,
            "league_uid": rows[0]["league_uid"] if rows else None,
            "league_name": rows[0]["league_name"] if rows else league.replace("_", " "),
            "season": season,
            "provider_league": league,
            "rows": len(rows),
            "notes": [
                "Counts come from Opta eventing match snapshots aggregated offline.",
                "Several advanced metrics remain explicitly unresolved until their Opta definitions are confirmed.",
                "Position buckets are inferred heuristically from eventing lineup roles plus touch-map width.",
            ],
        },
        "rows": rows,
    }


def write_snapshot(snapshot: dict, output_path: Path) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with output_path.open("w", encoding="utf-8") as handle:
        json.dump(snapshot, handle, indent=2, ensure_ascii=False)

    print(f"[position-kpis] wrote {len(snapshot['rows'])} player rows to {output_path}")


def load_existing_snapshot_rows() -> list[dict]:
    if not DERIVED_ROOT.exists():
        raise FileNotFoundError(f"Derived snapshot folder not found: {DERIVED_ROOT}")

    rows: list[dict] = []
    snapshot_files = sorted(DERIVED_ROOT.glob("*.json"))
    if not snapshot_files:
        raise FileNotFoundError(f"No derived position KPI snapshots found in {DERIVED_ROOT}")

    for snapshot_file in snapshot_files:
        with snapshot_file.open("r", encoding="utf-8") as handle:
            snapshot = json.load(handle)
        snapshot_rows = snapshot.get("rows") or []
        rows.extend(snapshot_rows)
        print(f"[position-kpis] loaded {len(snapshot_rows)} rows from {snapshot_file.name}")

    return rows


def write_position_index(rows: list[dict]) -> None:
    """Write denormalized position shards so the Next detail pages avoid parsing every snapshot."""
    POSITION_INDEX_ROOT.mkdir(parents=True, exist_ok=True)
    for existing_file in POSITION_INDEX_ROOT.glob("*.json"):
        existing_file.unlink()

    grouped_rows: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        position_bucket = row.get("position_bucket")
        if position_bucket:
            grouped_rows[str(position_bucket)].append(row)

    generated_at = datetime.now(timezone.utc).isoformat()
    for position_id, position_rows in sorted(grouped_rows.items()):
        position_rows.sort(
            key=lambda item: (
                item.get("league_name") or "",
                item.get("season") or "",
                item.get("team_name") or "",
                item.get("player_display_name") or item.get("player_name") or "",
            )
        )
        snapshot = {
            "meta": {
                "generated_at": generated_at,
                "league_id": None,
                "league_uid": None,
                "league_name": "All leagues",
                "season": "All seasons",
                "provider_league": "all",
                "rows": len(position_rows),
                "notes": [
                    "Position shard generated from derived position KPI snapshots.",
                    "Used by the web app to avoid parsing every league/season snapshot for one detail page.",
                ],
            },
            "rows": position_rows,
        }
        output_path = POSITION_INDEX_ROOT / f"{position_id}.json"
        with output_path.open("w", encoding="utf-8") as handle:
            json.dump(snapshot, handle, indent=2, ensure_ascii=False)
        print(f"[position-kpis] wrote {len(position_rows)} {position_id} rows to {output_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build player-level position KPI snapshots from Opta EventingData.")
    parser.add_argument("--league", default=None, help="Provider league folder, e.g. Premier_League")
    parser.add_argument("--season", default=None, help="Season folder, e.g. 2024-2025")
    parser.add_argument("--all", action="store_true", help="Build snapshots for every league that has the requested season")
    parser.add_argument("--all-seasons", action="store_true", help="Build snapshots for every discovered season")
    parser.add_argument("--max-files", type=int, default=None, help="Optional cap to build a small sample snapshot")
    parser.add_argument(
        "--position-index-only",
        action="store_true",
        help="Build only derived/position_kpis_by_position shards from existing derived snapshots",
    )
    parser.add_argument(
        "--skip-position-index",
        action="store_true",
        help="Do not write derived/position_kpis_by_position shards after all-league builds",
    )
    parser.add_argument(
        "--output",
        default=None,
        help="Explicit output path for single-league mode. Defaults to derived/position_kpis/<league>_<season>.json",
    )
    args = parser.parse_args()

    if args.position_index_only:
        write_position_index(load_existing_snapshot_rows())
        return

    if args.all_seasons:
        if not args.all:
            raise ValueError("--all-seasons must be used with --all")
        if args.season:
            raise ValueError("Use either --season or --all-seasons, not both")
        if args.league:
            raise ValueError("--league is not supported with --all --all-seasons")
        if args.output:
            raise ValueError("--output is only supported when building a single league")

        seasons = discover_available_seasons()
        if not seasons:
            raise FileNotFoundError("No EventingData season folders with JSON files were found")

        print(f"[position-kpis] building all discovered seasons: {', '.join(seasons)}")
        grand_total_rows = 0
        grand_total_snapshots = 0
        all_position_rows = []
        for season in seasons:
            leagues = discover_leagues_for_season(season)
            print(f"[position-kpis] building {len(leagues)} league snapshots for {season}")
            for league in leagues:
                snapshot = build_snapshot(league, season, args.max_files)
                grand_total_rows += len(snapshot["rows"])
                grand_total_snapshots += 1
                all_position_rows.extend(snapshot["rows"])
                write_snapshot(snapshot, DERIVED_ROOT / f"{league}_{season}.json")
        if not args.skip_position_index:
            write_position_index(all_position_rows)
        print(
            f"[position-kpis] completed {grand_total_snapshots} snapshots across {len(seasons)} seasons "
            f"with {grand_total_rows} total player rows"
        )
        return

    if not args.season:
        raise ValueError("Provide --season or pass --all-seasons with --all")

    if args.all:
        if args.output:
            raise ValueError("--output is only supported when building a single league")

        leagues = discover_leagues_for_season(args.season)
        if not leagues:
            raise FileNotFoundError(f"No EventingData league folders found for season {args.season}")

        print(f"[position-kpis] building {len(leagues)} league snapshots for {args.season}")
        total_rows = 0
        all_position_rows = []
        for league in leagues:
            snapshot = build_snapshot(league, args.season, args.max_files)
            total_rows += len(snapshot["rows"])
            all_position_rows.extend(snapshot["rows"])
            write_snapshot(snapshot, DERIVED_ROOT / f"{league}_{args.season}.json")
        if not args.skip_position_index:
            write_position_index(all_position_rows)
        print(f"[position-kpis] completed {len(leagues)} league snapshots with {total_rows} total player rows")
        return

    if not args.league:
        raise ValueError("Provide --league for single-league mode or pass --all to build every league for a season")

    snapshot = build_snapshot(args.league, args.season, args.max_files)
    output_path = Path(args.output) if args.output else DERIVED_ROOT / f"{args.league}_{args.season}.json"
    write_snapshot(snapshot, output_path)


if __name__ == "__main__":
    main()
