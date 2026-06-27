from __future__ import annotations

import argparse
import json
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable

PROJECT_ROOT = Path(__file__).resolve().parents[3]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.scraping.opta_mappings import EVENT_TYPES, QUALIFIERS


EVENTING_ROOT = PROJECT_ROOT / "scripts" / "scraping" / "data" / "EventingData"

KPI_CANDIDATE_QUALIFIERS: dict[str, tuple[str, ...]] = {
    "xg": ("Shot Xg",),
    "xg_carry": ("xG Carry",),
    "shot_chain_links": ("Related Event ID", "2nd Related Event ID", "Opposite Related Event ID"),
    "crosses": ("Cross",),
    "assists": ("Assist", "Intentional Assist", "Assisted", "2nd Assist", "2nd Assisted"),
    "line_breaking_passes": ("Through Ball", "Put Through"),
    "forward_progression_inputs": ("Pass End X", "Pass End Y", "Length", "Attacking Pass"),
    "keeper_back_pass_context": ("Back Pass", "Own Player", "GK Start"),
    "one_v_one_context": ("1 on 1",),
    "goalkeeper_goalmouth_context": ("GK X Coordinate", "GK Y Coordinate"),
}


def safe_int(value) -> int | None:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def resolve_event_type(event: dict) -> str:
    type_name = event.get("typeName")
    if type_name:
        return str(type_name)

    type_id = safe_int(event.get("typeId"))
    if type_id is None:
        return "Unknown"

    return EVENT_TYPES.get(type_id, f"Unknown ({type_id})")


def resolve_qualifiers(event: dict) -> list[dict]:
    raw_qualifiers = event.get("qualifier", event.get("qualifiers", []))
    if not isinstance(raw_qualifiers, list):
        return []

    qualifiers = []
    for qualifier in raw_qualifiers:
        qualifier_id = safe_int(qualifier.get("qualifierId"))
        qualifier_name = qualifier.get("qualifierName")
        if not qualifier_name and qualifier_id is not None:
            qualifier_name = QUALIFIERS.get(qualifier_id, f"Unknown ({qualifier_id})")
        qualifiers.append(
            {
                "qualifier_id": qualifier_id,
                "qualifier_name": str(qualifier_name or "Unknown"),
                "value": qualifier.get("value"),
            }
        )

    return qualifiers


def build_example(event: dict, event_type: str, qualifier: dict) -> dict:
    return {
        "event_id": event.get("eventId") or event.get("id"),
        "type": event_type,
        "player_id": event.get("playerId"),
        "player_name": event.get("playerName"),
        "team_name": event.get("teamName"),
        "qualifier_id": qualifier["qualifier_id"],
        "value": qualifier["value"],
        "x": event.get("x"),
        "y": event.get("y"),
    }


def audit_events(events: Iterable[dict], *, max_examples: int = 5) -> dict:
    event_type_counts: Counter[str] = Counter()
    qualifier_counts: Counter[str] = Counter()
    qualifier_ids: dict[str, set[int]] = defaultdict(set)
    qualifier_event_type_counts: dict[str, Counter[str]] = defaultdict(Counter)
    qualifier_examples: dict[str, list[dict]] = defaultdict(list)

    total_events = 0
    for event in events:
        total_events += 1
        event_type = resolve_event_type(event)
        event_type_counts[event_type] += 1

        for qualifier in resolve_qualifiers(event):
            qualifier_name = qualifier["qualifier_name"]
            qualifier_counts[qualifier_name] += 1
            if qualifier["qualifier_id"] is not None:
                qualifier_ids[qualifier_name].add(qualifier["qualifier_id"])
            qualifier_event_type_counts[qualifier_name][event_type] += 1
            if len(qualifier_examples[qualifier_name]) < max_examples:
                qualifier_examples[qualifier_name].append(build_example(event, event_type, qualifier))

    qualifiers = {}
    for qualifier_name, count in qualifier_counts.most_common():
        qualifiers[qualifier_name] = {
            "count": count,
            "qualifier_ids": sorted(qualifier_ids[qualifier_name]),
            "event_types": dict(qualifier_event_type_counts[qualifier_name].most_common()),
            "examples": qualifier_examples[qualifier_name],
        }

    candidate_qualifiers = {}
    for candidate_id, qualifier_names in KPI_CANDIDATE_QUALIFIERS.items():
        matched_names = [name for name in qualifier_names if name in qualifiers]
        candidate_qualifiers[candidate_id] = {
            "qualifier_names": list(qualifier_names),
            "matched_qualifier_names": matched_names,
            "count": sum(qualifier_counts[name] for name in matched_names),
            "event_types": dict(
                sum((qualifier_event_type_counts[name] for name in matched_names), Counter()).most_common()
            ),
        }

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "total_events": total_events,
        "event_types": {
            event_type: {"count": count}
            for event_type, count in event_type_counts.most_common()
        },
        "qualifiers": qualifiers,
        "kpi_candidate_qualifiers": candidate_qualifiers,
    }


def iter_eventing_files(root: Path, *, league: str | None = None, season: str | None = None, max_files: int | None = None):
    search_root = root
    if league:
        search_root = search_root / league
    if season:
        search_root = search_root / season

    count = 0
    for file_path in sorted(search_root.rglob("*.json")):
        if file_path.name.startswith("_"):
            continue
        yield file_path
        count += 1
        if max_files is not None and count >= max_files:
            return


def read_events(file_path: Path) -> list[dict]:
    with file_path.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)
    events = payload.get("events", [])
    return events if isinstance(events, list) else []


def audit_eventing_root(
    root: Path = EVENTING_ROOT,
    *,
    league: str | None = None,
    season: str | None = None,
    max_files: int | None = None,
    max_examples: int = 5,
) -> dict:
    files = list(iter_eventing_files(root, league=league, season=season, max_files=max_files))
    events: list[dict] = []
    for file_path in files:
        events.extend(read_events(file_path))

    report = audit_events(events, max_examples=max_examples)
    report["scope"] = {
        "root": str(root),
        "league": league,
        "season": season,
        "max_files": max_files,
        "files_scanned": len(files),
    }
    return report


def render_markdown(report: dict, *, top_qualifiers: int = 60) -> str:
    lines = [
        "# Opta Qualifier Audit",
        "",
        f"- Generated at: `{report['generated_at']}`",
        f"- Total events: `{report['total_events']}`",
    ]

    scope = report.get("scope")
    if scope:
        lines.extend(
            [
                f"- Root: `{scope['root']}`",
                f"- League: `{scope['league'] or 'all'}`",
                f"- Season: `{scope['season'] or 'all'}`",
                f"- Files scanned: `{scope['files_scanned']}`",
                "",
            ]
        )

    lines.extend(["## KPI Candidate Qualifiers", "", "| Candidate | Count | Matched qualifiers | Event types |", "|---|---:|---|---|"])
    for candidate_id, candidate in report["kpi_candidate_qualifiers"].items():
        matched = ", ".join(candidate["matched_qualifier_names"]) or "-"
        event_types = ", ".join(f"{name}: {count}" for name, count in candidate["event_types"].items()) or "-"
        lines.append(f"| `{candidate_id}` | {candidate['count']} | {matched} | {event_types} |")

    lines.extend(["", "## Event Types", "", "| Event type | Count |", "|---|---:|"])
    for event_type, payload in report["event_types"].items():
        lines.append(f"| {event_type} | {payload['count']} |")

    lines.extend(["", f"## Top {top_qualifiers} Qualifiers", "", "| Qualifier | IDs | Count | Event types | Example value |", "|---|---|---:|---|---|"])
    for qualifier_name, payload in list(report["qualifiers"].items())[:top_qualifiers]:
        ids = ", ".join(str(item) for item in payload["qualifier_ids"]) or "-"
        event_types = ", ".join(f"{name}: {count}" for name, count in payload["event_types"].items())
        example_value = "-"
        if payload["examples"]:
            value = payload["examples"][0].get("value")
            example_value = "-" if value is None else str(value)
        lines.append(f"| {qualifier_name} | {ids} | {payload['count']} | {event_types} | {example_value} |")

    return "\n".join(lines) + "\n"


def write_report(report: dict, output_path: Path, output_format: str) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if output_format == "json":
        output_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    elif output_format == "markdown":
        output_path.write_text(render_markdown(report), encoding="utf-8")
    else:
        raise ValueError(f"Unsupported output format: {output_format}")


def emit_text(text: str, *, stdout=None) -> None:
    stream = stdout or sys.stdout
    try:
        stream.write(text)
        stream.flush()
        return
    except UnicodeEncodeError:
        buffer = getattr(stream, "buffer", None)
        if buffer is None:
            stream.write(text.encode("ascii", errors="backslashreplace").decode("ascii"))
            stream.flush()
            return

        buffer.write(text.encode("utf-8"))
        buffer.flush()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Audit Opta EventingData event types and qualifiers for Position KPIs.")
    parser.add_argument("--root", type=Path, default=EVENTING_ROOT)
    parser.add_argument("--league")
    parser.add_argument("--season")
    parser.add_argument("--max-files", type=int)
    parser.add_argument("--max-examples", type=int, default=5)
    parser.add_argument("--format", choices=("json", "markdown"), default="markdown")
    parser.add_argument("--output", type=Path)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    report = audit_eventing_root(
        args.root,
        league=args.league,
        season=args.season,
        max_files=args.max_files,
        max_examples=args.max_examples,
    )

    if args.output:
        write_report(report, args.output, args.format)
        print(f"Wrote Opta qualifier audit to {args.output}")
        return

    if args.format == "json":
        emit_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    else:
        emit_text(render_markdown(report))


if __name__ == "__main__":
    main()
