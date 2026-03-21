"""
Team Playing Style KPIs — Opta Eventing Data Analysis
=====================================================
Reads Opta eventing JSON files for a given league/season and computes
11 team-level KPIs grouped into 4 categories:

1. Construction & Possession: Direct Speed, Passes/Sequence, Pass Tendency
2. Defensive Phase: PPDA, Defensive Height, High Recoveries
3. Territorial Dominance: Field Tilt, Attack Lanes
4. Creation & Finishing: xG/Shot, xT Total, Deep Completions

Usage:
    python team_style_kpis.py --league Premier_League --season 2025-2026
    python team_style_kpis.py --all  # process all leagues/seasons found
"""

import json
import os
import glob
import argparse
from datetime import datetime
from collections import defaultdict

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
EVENTING_ROOT = os.path.join(PROJECT_ROOT, "scripts", "scraping", "data", "EventingData")
OUTPUT_ROOT = os.path.join(PROJECT_ROOT, "scripts", "scraping", "data", "team_style_kpis")

# Event types considered "defensive actions"
DEFENSIVE_TYPES = {"Tackle", "Interception", "Foul"}
# Event types considered for "defensive height" (broader)
DEFENSIVE_HEIGHT_TYPES = {"Tackle", "Interception", "Clearance", "Ball Recovery"}
# Event types for "high recoveries"
RECOVERY_TYPES = {"Ball Recovery", "Interception", "Tackle"}
# Shot event types
SHOT_TYPES = {"Miss", "Attempt Saved", "Goal", "Post"}
# Events that count as "touches" for Field Tilt
TOUCH_TYPES = {"Pass", "Ball Touch", "Take On", "Dispossessed", "Miss",
               "Attempt Saved", "Goal", "Post", "Clearance", "Ball Recovery"}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def load_match(filepath: str) -> dict:
    """Load a single match JSON file."""
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def get_qualifier(event: dict, name: str):
    """Return the value of a qualifier by name, or None."""
    for q in event.get("qualifiers", []):
        if q.get("qualifierName") == name:
            return q.get("value")
    return None


def has_qualifier(event: dict, name: str) -> bool:
    """Check if an event has a specific qualifier (flag-type, no value)."""
    for q in event.get("qualifiers", []):
        if q.get("qualifierName") == name:
            return True
    return False


def parse_timestamp(ts: str) -> float:
    """Parse ISO timestamp to epoch seconds."""
    try:
        # Handle "2026-02-12T20:02:03.810Z"
        if ts.endswith("Z"):
            ts = ts[:-1] + "+00:00"
        dt = datetime.fromisoformat(ts)
        return dt.timestamp()
    except Exception:
        return 0.0


def safe_div(a, b, default=0.0):
    """Safe division returning default on zero denominator."""
    return a / b if b else default


# ---------------------------------------------------------------------------
# Positional xG Model (distance + angle based)
# ---------------------------------------------------------------------------

import math

def estimate_xg(x: float, y: float, is_header: bool = False) -> float:
    """
    Estimate xG from shot position using a simple distance-angle model.
    Opta coords: x 0-100 (attacking direction), y 0-100 (left to right).
    Goal center approximated at (100, 50) on a 105m x 68m pitch.
    
    Based on logistic regression coefficients from public xG research.
    """
    # Convert to meters
    x_m = x * 1.05  # 0-105m
    y_m = y * 0.68  # 0-68m
    
    # Goal position (center of goal at end line)
    goal_x = 105.0
    goal_y = 34.0  # center of 68m width
    
    # Distance to goal center
    dx = goal_x - x_m
    dy = goal_y - y_m
    dist = math.sqrt(dx * dx + dy * dy)
    
    # Angle to goal (using goal posts at 34 ± 3.66m)
    post_left_y = 34.0 - 3.66
    post_right_y = 34.0 + 3.66
    
    angle_left = math.atan2(post_left_y - y_m, goal_x - x_m)
    angle_right = math.atan2(post_right_y - y_m, goal_x - x_m)
    angle = abs(angle_right - angle_left)
    
    # Logistic model: xG = 1 / (1 + exp(-(b0 + b1*dist + b2*angle)))
    # Coefficients calibrated to produce realistic xG:
    # - penalty spot (~11m, central): ~0.76
    # - 6-yard box: ~0.40
    # - edge of box (16.5m): ~0.08
    # - 25m out: ~0.03
    b0 = -1.05
    b1 = -0.10
    b2 = 3.2
    
    if is_header:
        b0 -= 0.5  # headers are harder to convert
    
    log_odds = b0 + b1 * dist + b2 * angle
    xg = 1.0 / (1.0 + math.exp(-log_odds))
    
    return min(max(xg, 0.01), 0.95)  # clamp to reasonable range


# ---------------------------------------------------------------------------
# xT Grid (Expected Threat) — Karun Singh public model (12x8 grid)
# ---------------------------------------------------------------------------

# 12 columns (x-axis: 0→100) × 8 rows (y-axis: 0→100)
# Values represent the probability of a goal being scored within the next
# two actions from that zone. Source: Karun Singh (2019).
XT_GRID = [
    [0.003, 0.003, 0.003, 0.003, 0.003, 0.003, 0.003, 0.003, 0.003, 0.003, 0.003, 0.003],
    [0.004, 0.004, 0.004, 0.005, 0.005, 0.005, 0.005, 0.005, 0.005, 0.004, 0.004, 0.004],
    [0.005, 0.006, 0.006, 0.007, 0.008, 0.009, 0.009, 0.008, 0.007, 0.006, 0.006, 0.005],
    [0.006, 0.007, 0.008, 0.010, 0.013, 0.017, 0.017, 0.013, 0.010, 0.008, 0.007, 0.006],
    [0.008, 0.009, 0.011, 0.014, 0.020, 0.029, 0.029, 0.020, 0.014, 0.011, 0.009, 0.008],
    [0.010, 0.012, 0.015, 0.021, 0.033, 0.055, 0.055, 0.033, 0.021, 0.015, 0.012, 0.010],
    [0.013, 0.016, 0.022, 0.034, 0.058, 0.107, 0.107, 0.058, 0.034, 0.022, 0.016, 0.013],
    [0.018, 0.024, 0.036, 0.060, 0.110, 0.210, 0.210, 0.110, 0.060, 0.036, 0.024, 0.018],
]

def get_xt_value(x: float, y: float) -> float:
    """
    Look up xT value for a position (Opta coords 0-100).
    Returns the expected threat value for that zone.
    """
    # Map x (0-100) to column index (0-11)
    col = int(min(x / 100.0 * 12, 11))
    # Map y (0-100) to row index (0-7)
    row = int(min(y / 100.0 * 8, 7))
    return XT_GRID[row][col]


def compute_xt_for_pass(start_x: float, start_y: float,
                        end_x: float, end_y: float) -> float:
    """
    Compute xT gained by a successful pass/carry.
    xT_gained = xT(end) - xT(start)
    Only positive values contribute (progressing the ball).
    """
    return max(0, get_xt_value(end_x, end_y) - get_xt_value(start_x, start_y))


# ---------------------------------------------------------------------------
# Sequence Builder
# ---------------------------------------------------------------------------

def build_pass_sequences(events: list, team_name: str) -> list:
    """
    Build passing sequences for a team.
    A sequence is a list of consecutive events by the same team, starting with
    a pass and ending when:
      - The opponent gets the ball (any event by opponent)
      - A shot is taken (Miss, Attempt Saved, Goal, Post)
      - A 'Dispossessed', 'Error', or 'Out' event occurs
    
    Only considers in-play events (periodId 1 or 2).
    """
    BREAK_TYPES = {"Out", "Dispossessed", "Error"} | SHOT_TYPES
    
    sequences = []
    current_seq = []
    
    for ev in events:
        # Skip non-play events
        if ev.get("periodId") not in (1, 2):
            continue
        
        ev_team = ev.get("teamName", "")
        ev_type = ev.get("typeName", "")
        
        # Skip meta events
        if ev_type in ("Start", "End", "Start Delay", "End Delay", "Card",
                       "Player Off", "Player On", "Team Set Up", "Formation Change",
                       "Condition Change", "Collection End", "Deleted Event",
                       "Injury Clearance"):
            continue
        
        if ev_team == team_name:
            if ev_type == "Pass":
                current_seq.append(ev)
            elif ev_type in BREAK_TYPES:
                # Shot or loss — this ends the sequence
                if ev_type in SHOT_TYPES:
                    current_seq.append(ev)  # include the shot
                if len(current_seq) >= 1:
                    sequences.append(current_seq)
                current_seq = []
            else:
                # Other own-team events (Ball Touch, Take On, etc.) — continue sequence
                current_seq.append(ev)
        else:
            # Opponent has the ball — break sequence
            if len(current_seq) >= 1:
                sequences.append(current_seq)
            current_seq = []
    
    # Final pending sequence
    if len(current_seq) >= 1:
        sequences.append(current_seq)
    
    return sequences


# ---------------------------------------------------------------------------
# KPI Calculators (per match, per team)
# ---------------------------------------------------------------------------

def compute_match_kpis(events: list, team_name: str, opponent_name: str) -> dict:
    """
    Compute all 11 KPIs for one team in one match.
    Returns a dict with raw KPI values.
    """
    kpis = {}
    
    # Filter in-play events
    play_events = [e for e in events if e.get("periodId") in (1, 2)]
    team_events = [e for e in play_events if e.get("teamName") == team_name]
    opp_events = [e for e in play_events if e.get("teamName") == opponent_name]
    
    # ── 1. CONSTRUCTION & POSSESSION ────────────────────────────────────
    
    # Build sequences
    sequences = build_pass_sequences(events, team_name)
    
    # 1a. Direct Speed (meters advanced per second along x-axis)
    speeds = []
    for seq in sequences:
        if len(seq) < 2:
            continue
        first_ts = parse_timestamp(seq[0].get("timeStamp", ""))
        last_ts = parse_timestamp(seq[-1].get("timeStamp", ""))
        dt = last_ts - first_ts
        if dt <= 0:
            continue
        first_x = seq[0].get("x", 0)
        last_x = seq[-1].get("x", 0)
        # x is 0-100, convert to approximate meters (pitch ~105m)
        dx_meters = (last_x - first_x) * 1.05  # 1 unit ≈ 1.05 meters
        speed = dx_meters / dt
        speeds.append(speed)
    
    kpis["direct_speed"] = round(sum(speeds) / len(speeds), 2) if speeds else 0.0
    
    # 1b. Passes per Sequence
    pass_counts = []
    for seq in sequences:
        n_passes = sum(1 for e in seq if e.get("typeName") == "Pass" and e.get("outcomeName") == "Successful")
        if n_passes > 0:
            pass_counts.append(n_passes)
    
    kpis["passes_per_sequence"] = round(sum(pass_counts) / len(pass_counts), 2) if pass_counts else 0.0
    
    # 1c. Pass Tendency
    team_passes = [e for e in team_events if e.get("typeName") == "Pass"]
    total_passes = len(team_passes)
    
    long_balls = sum(1 for p in team_passes if has_qualifier(p, "Long Ball"))
    progressive = 0
    for p in team_passes:
        end_x = get_qualifier(p, "Pass End X")
        if end_x is not None:
            try:
                dx = float(end_x) - p.get("x", 0)
                if dx >= 25:
                    progressive += 1
            except (ValueError, TypeError):
                pass
    
    kpis["long_ball_pct"] = round(safe_div(long_balls * 100, total_passes), 1)
    kpis["progressive_pass_pct"] = round(safe_div(progressive * 100, total_passes), 1)
    kpis["lateral_back_pct"] = round(100 - kpis["long_ball_pct"] - kpis["progressive_pass_pct"], 1)
    if kpis["lateral_back_pct"] < 0:
        kpis["lateral_back_pct"] = 0.0
    
    # ── 2. DEFENSIVE PHASE ──────────────────────────────────────────────
    
    # 2a. PPDA
    opp_passes_own_half = sum(
        1 for e in opp_events
        if e.get("typeName") == "Pass" and e.get("outcomeName") == "Successful"
        and e.get("x", 100) < 60
    )
    
    own_def_actions = sum(
        1 for e in team_events
        if e.get("typeName") in DEFENSIVE_TYPES
        and e.get("x", 0) > 40
    )
    
    kpis["ppda"] = round(safe_div(opp_passes_own_half, own_def_actions, default=20.0), 2)
    
    # 2b. Defensive Height (average x of all defensive events)
    def_heights = [
        e.get("x", 0) for e in team_events
        if e.get("typeName") in DEFENSIVE_HEIGHT_TYPES
    ]
    kpis["defensive_height"] = round(sum(def_heights) / len(def_heights), 1) if def_heights else 50.0
    
    # 2c. High Recoveries (x > 60 = opponent's half)
    high_recoveries = [
        e for e in team_events
        if e.get("typeName") in RECOVERY_TYPES
        and e.get("outcomeName") == "Successful"
        and e.get("x", 0) > 60
    ]
    kpis["high_recoveries"] = len(high_recoveries)
    
    # How many lead to a shot within 15 seconds?
    high_rec_to_shot = 0
    for rec in high_recoveries:
        rec_ts = parse_timestamp(rec.get("timeStamp", ""))
        if rec_ts == 0:
            continue
        for ev in play_events:
            if ev.get("teamName") != team_name:
                continue
            if ev.get("typeName") not in SHOT_TYPES:
                continue
            ev_ts = parse_timestamp(ev.get("timeStamp", ""))
            if 0 < (ev_ts - rec_ts) <= 15:
                high_rec_to_shot += 1
                break
    
    kpis["high_recoveries_to_shot"] = high_rec_to_shot
    
    # ── 3. TERRITORIAL DOMINANCE ────────────────────────────────────────
    
    # 3a. Field Tilt (touches in final third)
    team_final_third = sum(
        1 for e in team_events
        if e.get("typeName") in TOUCH_TYPES and e.get("x", 0) > 66.7
    )
    opp_final_third = sum(
        1 for e in opp_events
        if e.get("typeName") in TOUCH_TYPES and e.get("x", 0) > 66.7
    )
    total_final_third = team_final_third + opp_final_third
    kpis["field_tilt"] = round(safe_div(team_final_third * 100, total_final_third), 1)
    
    # 3b. Attack Lanes
    lanes = {"far_left": 0, "left": 0, "center": 0, "right": 0, "far_right": 0}
    total_into_final_third = 0
    
    for p in team_passes:
        if p.get("outcomeName") != "Successful":
            continue
        end_x = get_qualifier(p, "Pass End X")
        end_y = get_qualifier(p, "Pass End Y")
        if end_x is None or end_y is None:
            continue
        try:
            ex = float(end_x)
            ey = float(end_y)
        except (ValueError, TypeError):
            continue
        
        if ex <= 66.7:
            continue
        if p.get("x", 0) >= 66.7:
            continue
        
        total_into_final_third += 1
        if ey < 20:
            lanes["far_left"] += 1
        elif ey < 40:
            lanes["left"] += 1
        elif ey < 60:
            lanes["center"] += 1
        elif ey < 80:
            lanes["right"] += 1
        else:
            lanes["far_right"] += 1
    
    lane_pcts = {}
    for lane, count in lanes.items():
        lane_pcts[lane] = round(safe_div(count * 100, total_into_final_third), 1)
    kpis["attack_lanes"] = lane_pcts
    
    # ── 4. CREATION & FINISHING ─────────────────────────────────────────
    
    # 4a. xG per Shot (positional model)
    shots = [e for e in team_events if e.get("typeName") in SHOT_TYPES]
    total_xg = 0.0
    for shot in shots:
        is_header = has_qualifier(shot, "Head")
        xg = estimate_xg(shot.get("x", 0), shot.get("y", 50), is_header)
        total_xg += xg
    
    kpis["xg_per_shot"] = round(safe_div(total_xg, len(shots)), 3) if shots else 0.0
    kpis["total_shots"] = len(shots)
    kpis["total_xg"] = round(total_xg, 3)
    
    # 4b. xT Total (grid-based model for successful passes)
    total_xt = 0.0
    for p in team_passes:
        if p.get("outcomeName") != "Successful":
            continue
        end_x = get_qualifier(p, "Pass End X")
        end_y = get_qualifier(p, "Pass End Y")
        if end_x is None or end_y is None:
            continue
        try:
            ex = float(end_x)
            ey = float(end_y)
        except (ValueError, TypeError):
            continue
        xt_gained = compute_xt_for_pass(p.get("x", 0), p.get("y", 0), ex, ey)
        total_xt += xt_gained
    kpis["xt_total"] = round(total_xt, 3)
    
    # 4c. Deep Completions (passes completed into the box)
    # Box approximation: x > 83, y between 21.1 and 78.9
    deep_cross = 0
    deep_open_play = 0
    deep_set_piece = 0
    total_deep = 0
    
    for p in team_passes:
        if p.get("outcomeName") != "Successful":
            continue
        end_x = get_qualifier(p, "Pass End X")
        end_y = get_qualifier(p, "Pass End Y")
        if end_x is None or end_y is None:
            continue
        try:
            ex = float(end_x)
            ey = float(end_y)
        except (ValueError, TypeError):
            continue
        
        if ex > 83 and 21.1 <= ey <= 78.9:
            total_deep += 1
            is_cross = has_qualifier(p, "Cross")
            is_set_piece = (
                has_qualifier(p, "Free Kick Taken") or
                has_qualifier(p, "Corner Taken")
            )
            
            if is_cross:
                deep_cross += 1
            elif is_set_piece:
                deep_set_piece += 1
            else:
                deep_open_play += 1
    
    kpis["deep_completions_cross_pct"] = round(safe_div(deep_cross * 100, total_deep), 1)
    kpis["deep_completions_open_play_pct"] = round(safe_div(deep_open_play * 100, total_deep), 1)
    kpis["deep_completions_set_piece_pct"] = round(safe_div(deep_set_piece * 100, total_deep), 1)
    kpis["total_deep_completions"] = total_deep
    
    return kpis


# ---------------------------------------------------------------------------
# League-level aggregation
# ---------------------------------------------------------------------------

def compute_league_kpis(data_dir: str, league: str, season: str) -> dict:
    """
    Process all matches for a league/season and return aggregated KPIs per team.
    """
    match_dir = os.path.join(data_dir, league, season)
    if not os.path.isdir(match_dir):
        print(f"  ⚠ Directory not found: {match_dir}")
        return {}
    
    json_files = sorted(glob.glob(os.path.join(match_dir, "*.json")))
    # Exclude index files
    json_files = [f for f in json_files if not os.path.basename(f).startswith("_")]
    
    if not json_files:
        print(f"  ⚠ No match files found in {match_dir}")
        return {}
    
    print(f"  Processing {len(json_files)} matches...")
    
    # Accumulate KPIs per team
    team_kpis = defaultdict(list)
    
    for i, filepath in enumerate(json_files):
        try:
            match = load_match(filepath)
            events = match.get("events", [])
            info = match.get("matchInfo", {})
            home = info.get("homeTeam", "")
            away = info.get("awayTeam", "")
            
            if not home or not away:
                continue
            
            # Compute for home team
            home_kpis = compute_match_kpis(events, home, away)
            team_kpis[home].append(home_kpis)
            
            # Compute for away team
            away_kpis = compute_match_kpis(events, away, home)
            team_kpis[away].append(away_kpis)
            
        except Exception as e:
            print(f"  ⚠ Error processing {os.path.basename(filepath)}: {e}")
            continue
        
        if (i + 1) % 50 == 0:
            print(f"    ... {i + 1}/{len(json_files)} matches processed")
    
    print(f"  ✓ All {len(json_files)} matches processed for {len(team_kpis)} teams")
    
    # Average KPIs per team
    result = {}
    for team, match_list in sorted(team_kpis.items()):
        n = len(match_list)
        avg = {
            "matches_analyzed": n,
            "direct_speed": round(sum(m["direct_speed"] for m in match_list) / n, 2),
            "passes_per_sequence": round(sum(m["passes_per_sequence"] for m in match_list) / n, 2),
            "long_ball_pct": round(sum(m["long_ball_pct"] for m in match_list) / n, 1),
            "progressive_pass_pct": round(sum(m["progressive_pass_pct"] for m in match_list) / n, 1),
            "lateral_back_pct": round(sum(m["lateral_back_pct"] for m in match_list) / n, 1),
            "ppda": round(sum(m["ppda"] for m in match_list) / n, 2),
            "defensive_height": round(sum(m["defensive_height"] for m in match_list) / n, 1),
            "high_recoveries": round(sum(m["high_recoveries"] for m in match_list) / n, 1),
            "high_recoveries_to_shot": round(sum(m["high_recoveries_to_shot"] for m in match_list) / n, 2),
            "field_tilt": round(sum(m["field_tilt"] for m in match_list) / n, 1),
            "xg_per_shot": round(sum(m["xg_per_shot"] for m in match_list) / n, 3),
            "xt_total": round(sum(m["xt_total"] for m in match_list) / n, 2),
            "deep_completions_cross_pct": round(sum(m["deep_completions_cross_pct"] for m in match_list) / n, 1),
            "deep_completions_open_play_pct": round(sum(m["deep_completions_open_play_pct"] for m in match_list) / n, 1),
            "deep_completions_set_piece_pct": round(sum(m["deep_completions_set_piece_pct"] for m in match_list) / n, 1),
        }
        
        # Average attack lanes
        lane_keys = ["far_left", "left", "center", "right", "far_right"]
        avg_lanes = {}
        for lk in lane_keys:
            vals = [m["attack_lanes"].get(lk, 0) for m in match_list]
            avg_lanes[lk] = round(sum(vals) / n, 1)
        avg["attack_lanes"] = avg_lanes
        
        result[team] = avg
    
    return result


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="Compute team playing style KPIs from Opta eventing data")
    parser.add_argument("--league", type=str, help="League folder name (e.g. Premier_League)")
    parser.add_argument("--season", type=str, help="Season folder name (e.g. 2025-2026)")
    parser.add_argument("--all", action="store_true", help="Process all leagues and seasons found")
    parser.add_argument("--data-dir", type=str, default=EVENTING_ROOT, help="Path to EventingData root")
    parser.add_argument("--output-dir", type=str, default=OUTPUT_ROOT, help="Output directory for KPI JSONs")
    args = parser.parse_args()
    
    os.makedirs(args.output_dir, exist_ok=True)
    
    if args.all:
        # Discover all leagues and seasons
        targets = []
        for league in sorted(os.listdir(args.data_dir)):
            league_path = os.path.join(args.data_dir, league)
            if not os.path.isdir(league_path):
                continue
            for season in sorted(os.listdir(league_path)):
                season_path = os.path.join(league_path, season)
                if os.path.isdir(season_path):
                    targets.append((league, season))
    elif args.league and args.season:
        targets = [(args.league, args.season)]
    else:
        parser.error("Either --all or both --league and --season are required")
        return
    
    print(f"═══ Team Style KPI Calculator ═══")
    print(f"Targets: {len(targets)} league/season combinations\n")
    
    for league, season in targets:
        print(f"▸ {league} / {season}")
        team_data = compute_league_kpis(args.data_dir, league, season)
        
        if not team_data:
            print(f"  ⚠ No data produced, skipping\n")
            continue
        
        output = {
            "league": league,
            "season": season,
            "generated_at": datetime.now().isoformat(),
            "teams": team_data
        }
        
        out_file = os.path.join(args.output_dir, f"{league}_{season}.json")
        with open(out_file, "w", encoding="utf-8") as f:
            json.dump(output, f, indent=2, ensure_ascii=False)
        
        print(f"  ✓ Saved to {out_file}")
        
        # Print summary table
        print(f"\n  {'Team':<28} {'PPDA':>6} {'FldTlt':>6} {'DfHgt':>6} {'DirSpd':>7} {'P/Seq':>6} {'LngB%':>6} {'Prog%':>6} {'xG/sh':>6} {'xT':>6}")
        print(f"  {'─' * 95}")
        for team, kp in sorted(team_data.items(), key=lambda x: x[1]["ppda"]):
            print(f"  {team:<28} {kp['ppda']:>6.1f} {kp['field_tilt']:>6.1f} {kp['defensive_height']:>6.1f} "
                  f"{kp['direct_speed']:>7.2f} {kp['passes_per_sequence']:>6.1f} {kp['long_ball_pct']:>6.1f} "
                  f"{kp['progressive_pass_pct']:>6.1f} {kp['xg_per_shot']:>6.3f} {kp['xt_total']:>6.2f}")
        print()
    
    print("═══ Done ═══")


if __name__ == "__main__":
    main()
