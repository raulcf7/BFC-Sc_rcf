"""
Re-map existing eventing JSON files with the updated opta_mappings.py.
Reads each JSON, strips old mapping fields, re-applies the current mappings,
and overwrites the file in place.
"""

import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)
from opta_mappings import map_event, EVENT_TYPES, QUALIFIERS, PERIODS, OUTCOMES

DATA_DIR = os.path.join(SCRIPT_DIR, "data", "EventingData")


def strip_mapped_fields(event):
    """Remove derived labels while retaining the qualifier IDs and values.

    Stored eventing files contain ``qualifiers`` rather than the original raw
    ``qualifier`` field.  Those entries are therefore the source data needed
    to rebuild ``qualifierName`` during a remap and must not be discarded.
    """
    stripped = dict(event)
    for key in ["typeName", "periodName", "outcomeName", "teamName"]:
        stripped.pop(key, None)

    qualifiers = stripped.get("qualifiers")
    if isinstance(qualifiers, list):
        stripped["qualifiers"] = [
            {key: value for key, value in qualifier.items() if key != "qualifierName"}
            if isinstance(qualifier, dict) else qualifier
            for qualifier in qualifiers
        ]
    return stripped


def remap_file(filepath):
    """Re-map a single eventing JSON file."""
    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)

    events = data.get("events", [])
    if not events:
        return 0

    # Build contestant map from matchInfo
    contestant_map = {}
    mi = data.get("matchInfo", {})
    if mi.get("homeTeamId"):
        contestant_map[mi["homeTeamId"]] = mi.get("homeTeam", "")
    if mi.get("awayTeamId"):
        contestant_map[mi["awayTeamId"]] = mi.get("awayTeam", "")

    remapped = []
    for event in events:
        clean = strip_mapped_fields(event)
        mapped = map_event(clean)
        # Re-apply teamName
        cid = mapped.get("contestantId", "")
        if cid and cid in contestant_map:
            mapped["teamName"] = contestant_map[cid]
        remapped.append(mapped)

    data["events"] = remapped
    data["totalEvents"] = len(remapped)

    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

    return len(remapped)


def main():
    if not os.path.exists(DATA_DIR):
        print(f"No data directory found: {DATA_DIR}")
        return

    total_files = 0
    total_events = 0

    for root, dirs, files in os.walk(DATA_DIR):
        for fname in files:
            if fname.endswith(".json") and not fname.startswith("_"):
                filepath = os.path.join(root, fname)
                try:
                    count = remap_file(filepath)
                    total_files += 1
                    total_events += count
                    if total_files % 10 == 0:
                        print(f"  Remapped {total_files} files...")
                except Exception as e:
                    print(f"  Error remapping {fname}: {e}")

    print(f"\n✓ Done! Remapped {total_files} files ({total_events} total events)")


if __name__ == "__main__":
    main()
