from __future__ import annotations

import argparse
import json
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path
from typing import Any


PROJECT_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_SNAPSHOT_ROOT = PROJECT_ROOT / "scripts" / "scraping" / "data" / "derived" / "position_kpis"
DEFAULT_DICTIONARY_PATH = PROJECT_ROOT / "scripts" / "scraping" / "data" / "entities" / "master_entities.json"


def load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def safe_float(value: Any) -> float:
    try:
        return float(value or 0)
    except (TypeError, ValueError):
        return 0.0


def get_minutes(row: dict[str, Any]) -> float:
    context = row.get("context") or {}
    return safe_float(context.get("minutes_played"))


def get_matches(row: dict[str, Any]) -> float:
    context = row.get("context") or {}
    return safe_float(context.get("matches"))


def player_has_fotmob_id(row: dict[str, Any], dictionary: dict[str, Any]) -> bool:
    player_uid = row.get("player_uid")
    if not player_uid:
        return False
    player_entity = (dictionary.get("entities", {}).get("players", {}) or {}).get(str(player_uid), {})
    fotmob_id = (player_entity.get("source_ids") or {}).get("fotmob")
    return fotmob_id is not None and str(fotmob_id).strip() != ""


def player_gap_reason(row: dict[str, Any], dictionary: dict[str, Any]) -> str | None:
    if not row.get("player_uid"):
        if not row.get("team_uid") or not row.get("team_id"):
            return "player_team_unresolved"
        return "player_uid_missing"
    if not player_has_fotmob_id(row, dictionary):
        return "player_fotmob_id_missing"
    return None


def append_sample(samples: list[str], value: str, limit: int = 5) -> None:
    if value and value not in samples and len(samples) < limit:
        samples.append(value)


def normalize_entity_name(value: str | None) -> str:
    if not value:
        return ""
    ascii_value = unicodedata.normalize("NFKD", value).encode("ascii", errors="ignore").decode("ascii")
    return "".join(character.lower() for character in ascii_value if character.isalnum())


def entity_name_tokens(value: str | None) -> set[str]:
    if not value:
        return set()
    ascii_value = unicodedata.normalize("NFKD", value).encode("ascii", errors="ignore").decode("ascii")
    return {"".join(character.lower() for character in token if character.isalnum()) for token in ascii_value.split() if token}


def collect_entity_names(entity: dict[str, Any]) -> list[str]:
    names: list[str] = []
    for key in ("display_name", "canonical_name"):
        value = entity.get(key)
        if isinstance(value, str) and value not in names:
            names.append(value)
    for value in entity.get("aliases") or []:
        if isinstance(value, str) and value not in names:
            names.append(value)
    for source_values in (entity.get("source_names") or {}).values():
        for value in source_values or []:
            if isinstance(value, str) and value not in names:
                names.append(value)
    return names


def team_match_score(query: str, candidate_name: str) -> int:
    normalized_query = normalize_entity_name(query)
    normalized_candidate = normalize_entity_name(candidate_name)
    if not normalized_query or not normalized_candidate:
        return 0
    if normalized_query == normalized_candidate:
        return 100
    query_tokens = entity_name_tokens(query)
    candidate_tokens = entity_name_tokens(candidate_name)
    if query_tokens and query_tokens.issubset(candidate_tokens):
        return 85
    return 0


def find_team_override_candidates(team_name: str | None, league_id: str | None, dictionary: dict[str, Any]) -> list[dict[str, Any]]:
    if not team_name or not league_id:
        return []
    teams = (dictionary.get("entities", {}).get("teams", {}) or {})
    candidates: list[dict[str, Any]] = []
    for entity_uid, entity in teams.items():
        if entity.get("league_uid") != f"league:{league_id}" and not str(entity_uid).startswith(f"team:{league_id}:"):
            continue
        fotmob_id = (entity.get("source_ids") or {}).get("fotmob")
        if fotmob_id is None:
            continue
        best_score = 0
        best_name = ""
        for candidate_name in collect_entity_names(entity):
            score = team_match_score(team_name, candidate_name)
            if score > best_score:
                best_score = score
                best_name = candidate_name
        if best_score:
            candidates.append(
                {
                    "entity_uid": entity_uid,
                    "fotmob_id": fotmob_id,
                    "display_name": entity.get("display_name") or entity.get("canonical_name") or best_name,
                    "matched_name": best_name,
                    "score": best_score,
                }
            )
    return sorted(candidates, key=lambda candidate: (-safe_float(candidate["score"]), str(candidate["display_name"])))[:3]


def sorted_gap_items(grouped: dict[tuple[Any, ...], dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(grouped.values(), key=lambda item: (-safe_float(item["total_minutes"]), item.get("league_id") or "", item.get("team_name") or ""))


def safe_console_text(text: str) -> str:
    encoding = getattr(sys.stdout, "encoding", None)
    if not encoding:
        return text
    return text.encode(encoding, errors="replace").decode(encoding, errors="replace")


def safe_print(text: str) -> None:
    print(safe_console_text(text))


def iter_snapshot_rows(snapshot_root: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for snapshot_path in sorted(snapshot_root.glob("*.json")):
        snapshot = load_json(snapshot_path, {})
        for row in snapshot.get("rows") or []:
            if isinstance(row, dict):
                rows.append(row)
    return rows


def audit_entity_resolution_gaps(snapshot_root: Path, dictionary_path: Path | None = None) -> dict[str, Any]:
    dictionary = load_json(dictionary_path or DEFAULT_DICTIONARY_PATH, {})
    team_gaps: dict[tuple[Any, ...], dict[str, Any]] = {}
    player_gaps: dict[tuple[Any, ...], dict[str, Any]] = {}

    for row in iter_snapshot_rows(snapshot_root):
        minutes = get_minutes(row)
        matches = get_matches(row)
        league_id = row.get("league_id")
        provider_league = row.get("provider_league")
        league_name = row.get("league_name")
        season = row.get("season")
        team_name = row.get("team_name")
        player_name = row.get("player_display_name") or row.get("player_name") or row.get("player_id")

        if not row.get("team_uid") or not row.get("team_id"):
            key = (league_id, provider_league, team_name)
            item = team_gaps.setdefault(
                key,
                {
                    "league_id": league_id,
                    "provider_league": provider_league,
                    "league_name": league_name,
                    "team_name": team_name,
                    "reason": "team_uid_or_fotmob_id_missing",
                    "total_minutes": 0.0,
                    "total_matches": 0.0,
                    "seasons": [],
                    "sample_players": [],
                    "candidate_overrides": find_team_override_candidates(team_name, league_id, dictionary),
                },
            )
            item["total_minutes"] += minutes
            item["total_matches"] += matches
            append_sample(item["seasons"], str(season))
            append_sample(item["sample_players"], str(player_name))

        reason = player_gap_reason(row, dictionary)
        if reason:
            key = (league_id, provider_league, row.get("team_id"), team_name, row.get("player_id"), player_name, reason)
            item = player_gaps.setdefault(
                key,
                {
                    "league_id": league_id,
                    "provider_league": provider_league,
                    "league_name": league_name,
                    "team_id": row.get("team_id"),
                    "team_name": team_name,
                    "player_id": row.get("player_id"),
                    "player_uid": row.get("player_uid"),
                    "player_name": player_name,
                    "reason": reason,
                    "total_minutes": 0.0,
                    "total_matches": 0.0,
                    "seasons": [],
                    "positions": [],
                },
            )
            item["total_minutes"] += minutes
            item["total_matches"] += matches
            append_sample(item["seasons"], str(season))
            append_sample(item["positions"], str(row.get("position_bucket") or "unknown"))

    teams = sorted_gap_items(team_gaps)
    players = sorted_gap_items(player_gaps)
    return {
        "summary": {
            "snapshot_root": str(snapshot_root),
            "dictionary_path": str(dictionary_path or DEFAULT_DICTIONARY_PATH),
            "team_gaps": len(teams),
            "player_gaps": len(players),
        },
        "teams": teams,
        "players": players,
    }


def print_table(title: str, rows: list[dict[str, Any]], limit: int) -> None:
    safe_print(f"\n{title}")
    safe_print("-" * len(title))
    for index, row in enumerate(rows[:limit], start=1):
        if "player_name" in row:
            safe_print(
                f"{index:>3}. {row['player_name']} | {row['team_name']} | {row['league_name']} "
                f"| min {row['total_minutes']:.0f} | {row['reason']}"
            )
        else:
            samples = ", ".join(row.get("sample_players", []))
            candidates = row.get("candidate_overrides") or []
            candidate_note = ""
            if candidates:
                first_candidate = candidates[0]
                candidate_note = f" | candidate: {first_candidate['display_name']}={first_candidate['fotmob_id']}"
            safe_print(
                f"{index:>3}. {row['team_name']} | {row['league_name']} "
                f"| min {row['total_minutes']:.0f} | samples: {samples}{candidate_note}"
            )


def main() -> None:
    parser = argparse.ArgumentParser(description="Audit unresolved entity links in Position KPI snapshots.")
    parser.add_argument("--snapshot-root", type=Path, default=DEFAULT_SNAPSHOT_ROOT)
    parser.add_argument("--dictionary", type=Path, default=DEFAULT_DICTIONARY_PATH)
    parser.add_argument("--output", type=Path, default=None, help="Optional JSON output path.")
    parser.add_argument("--limit", type=int, default=25, help="Rows to print per section.")
    args = parser.parse_args()

    audit = audit_entity_resolution_gaps(args.snapshot_root, args.dictionary)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(audit, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"[entity-gaps] wrote audit to {args.output}")

    print(
        f"[entity-gaps] team gaps: {audit['summary']['team_gaps']} | "
        f"player gaps: {audit['summary']['player_gaps']}"
    )
    print_table("Team gaps", audit["teams"], args.limit)
    print_table("Player gaps", audit["players"], args.limit)


if __name__ == "__main__":
    main()
