"""
Scoresway Eventing Pipeline Orchestrator.
Runs the complete pipeline: discover IDs -> fetch fixtures -> fetch eventing data.
"""

import json
import os
import sys
import subprocess
from datetime import datetime

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
SCRIPTS_ROOT = os.path.dirname(SCRIPT_DIR)
PROJECT_ROOT = os.path.dirname(SCRIPTS_ROOT)
ANALYSIS_DIR = os.path.join(SCRIPTS_ROOT, "analysis")
CONFIG_PATH = os.path.join(SCRIPT_DIR, "scoresway_config.json")
LOG_PATH = os.path.join(SCRIPT_DIR, "data", "pipeline_log.txt")


def log(msg):
    """Log to both console and file."""
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    line = f"[{timestamp}] {msg}"
    print(line)
    os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
    with open(LOG_PATH, 'a', encoding='utf-8') as f:
        f.write(line + "\n")


def run_python_script(script_path, args=None, cwd=None):
    """Run a Python script and return success status."""
    cmd = [sys.executable, script_path]
    if args:
        cmd.extend(args)

    log(f"Running: {' '.join(cmd)}")

    try:
        result = subprocess.run(cmd, capture_output=False, text=True, cwd=cwd or SCRIPT_DIR)
        if result.returncode == 0:
            log(f"âœ“ {os.path.basename(script_path)} completed successfully")
            return True
        else:
            log(f"âœ— {os.path.basename(script_path)} failed with exit code {result.returncode}")
            return False
    except Exception as e:
        log(f"âœ— Error running {os.path.basename(script_path)}: {e}")
        return False


def run_script(script_name, args=None):
    return run_python_script(os.path.join(SCRIPT_DIR, script_name), args=args, cwd=SCRIPT_DIR)


def load_config():
    with open(CONFIG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def check_config_completeness():
    """Check how many league/season combos have been discovered."""
    config = load_config()
    total = 0
    discovered = 0
    missing = []

    for league in config["leagues"]:
        for season in config["seasons"]:
            total += 1
            season_data = league.get("seasons", {}).get(season, {})
            sid = season_data.get("scoresway_id", "")
            if sid and sid != "TO_DISCOVER":
                discovered += 1
            else:
                missing.append(f"  - {league['name']} ({season})")

    return total, discovered, missing


def main():
    log("=" * 60)
    log("SCORESWAY EVENTING PIPELINE")
    log("=" * 60)

    # Parse args
    target_league = None
    target_season = None
    skip_discover = False
    skip_fixtures = False
    all_seasons = "--all-seasons" in sys.argv
    for i, arg in enumerate(sys.argv):
        if arg == "--league" and i + 1 < len(sys.argv):
            target_league = sys.argv[i + 1]
        if arg == "--season" and i + 1 < len(sys.argv):
            target_season = sys.argv[i + 1]
        if arg == "--skip-discover":
            skip_discover = True
        if arg == "--skip-fixtures":
            skip_fixtures = True

    extra_args = []
    if target_league:
        extra_args.extend(["--league", target_league])
    if target_season:
        extra_args.extend(["--season", target_season])
    if all_seasons:
        extra_args.append("--all-seasons")
    # STEP 1: Discover Scoresway IDs
    if not skip_discover:
        log("\n" + "=" * 60)
        log("STEP 1: Discovering Scoresway League IDs")
        log("=" * 60)

        success = run_script("discover_scoresway_ids.py", extra_args)
        if not success:
            log("Warning: Discovery had issues. Checking config...")

        total, discovered, missing = check_config_completeness()
        log(f"\nConfig status: {discovered}/{total} league/season combos discovered")
        if missing:
            log("Missing:\n" + "\n".join(missing[:10]))
            if len(missing) > 10:
                log(f"  ... and {len(missing) - 10} more")
    else:
        log("Skipping discovery step (--skip-discover)")

    # STEP 2: Fetch Fixtures
    if not skip_fixtures:
        log("\n" + "=" * 60)
        log("STEP 2: Fetching Fixtures")
        log("=" * 60)

        success = run_script("fetch_scoresway_fixtures.py", extra_args)
        if not success:
            log("Warning: Fixtures fetch had issues")
    else:
        log("Skipping fixtures step (--skip-fixtures)")

    # STEP 3: Fetch Eventing Data
    log("\n" + "=" * 60)
    log("STEP 3: Fetching & Mapping Eventing Data")
    log("=" * 60)

    success = run_script("fetch_eventing_data.py", extra_args)
    if not success:
        log("Warning: Eventing data fetch had issues")

    # STEP 4: Rebuild the entity dictionary
    log("\n" + "=" * 60)
    log("STEP 4: Rebuilding Master Entity Dictionary")
    log("=" * 60)

    success = run_python_script(
        os.path.join(ANALYSIS_DIR, "entity_resolution.py"),
        args=extra_args,
        cwd=PROJECT_ROOT,
    )
    if not success:
        log("Warning: Entity resolution build had issues")

    # Summary
    log("\n" + "=" * 60)
    log("PIPELINE COMPLETE")
    log("=" * 60)

    # Count output files
    data_dir = os.path.join(SCRIPT_DIR, "data", "EventingData")
    total_files = 0
    if os.path.exists(data_dir):
        for root, dirs, files in os.walk(data_dir):
            total_files += len([f for f in files if f.endswith('.json') and not f.startswith('_')])

    log(f"Total eventing files generated: {total_files}")
    log(f"Output directory: {data_dir}")
    log(f"Log file: {LOG_PATH}")


if __name__ == "__main__":
    main()
