"""
Scoresway Eventing Data Fetcher (Selenium version).
Downloads match eventing data from api.performfeeds.com and maps Opta IDs.
Saves enriched JSON files in the hierarchical folder structure.
"""

import json
import os
import re
import sys
import time
from datetime import datetime
from selenium.webdriver.common.by import By

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)
from selenium_driver import create_driver, accept_cookies, wait_for_page
from opta_mappings import map_all_events

CONFIG_PATH = os.path.join(SCRIPT_DIR, "scoresway_config.json")
DATA_DIR = os.path.join(SCRIPT_DIR, "data", "EventingData")
CHECKPOINT_PATH = os.path.join(SCRIPT_DIR, "data", "eventing_checkpoint.json")


def load_config():
    with open(CONFIG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)

def seasons_to_process(league, configured_seasons, all_seasons):
    """Return all configured seasons, or only the newest valid one for a league."""
    available = [
        season for season in configured_seasons
        if league.get("seasons", {}).get(season, {}).get("scoresway_id") not in ("", "TO_DISCOVER", None)
    ]
    return available if all_seasons else available[:1]

def sanitize_name(name):
    return re.sub(r'[^\w\-]', '_', name).strip('_')


def sanitize_team_name(name):
    clean = name.strip()
    clean = re.sub(r'\s+', '', clean)
    clean = re.sub(r'[^\w]', '', clean)
    return clean


def build_filename(home_team, away_team, date_str):
    home = sanitize_team_name(home_team) if home_team else "Unknown"
    away = sanitize_team_name(away_team) if away_team else "Unknown"
    date = date_str if date_str else "NoDate"
    return f"{home}_{away}_{date}.json"


def load_checkpoint():
    if os.path.exists(CHECKPOINT_PATH):
        with open(CHECKPOINT_PATH, 'r', encoding='utf-8') as f:
            return json.load(f)
    return {"completed_matches": []}


def save_checkpoint(checkpoint):
    os.makedirs(os.path.dirname(CHECKPOINT_PATH), exist_ok=True)
    with open(CHECKPOINT_PATH, 'w', encoding='utf-8') as f:
        json.dump(checkpoint, f, indent=2)


def mark_completed(checkpoint, checkpoint_key):
    if checkpoint_key not in checkpoint["completed_matches"]:
        checkpoint["completed_matches"].append(checkpoint_key)
        save_checkpoint(checkpoint)


def load_existing_eventing_match_ids(league_dir):
    match_ids = set()
    if not os.path.exists(league_dir):
        return match_ids

    for filename in os.listdir(league_dir):
        if not filename.endswith(".json") or filename.startswith("_"):
            continue
        file_path = os.path.join(league_dir, filename)
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                payload = json.load(f)
        except Exception:
            continue
        match_id = payload.get("matchInfo", {}).get("matchId")
        if match_id:
            match_ids.add(str(match_id))

    return match_ids


def fetch_eventing_for_match(driver, match_info, tournament_id):
    """
    Navigate to a match's player-stats page and capture the eventing data
    from Perform API calls via the browser's performance entries.
    """
    match_id = match_info["matchId"]
    match_url = match_info.get("url", "")

    # Build the player-stats URL
    match_url = re.sub(r'/(match-summary|match-stats|formations|opta-stream)$', '', match_url.rstrip('/'))
    match_url += "/player-stats"

    driver.get(match_url)
    wait_for_page(driver, 8)

    # Collect API URLs from performance entries
    perf_entries = driver.execute_script("""
        return performance.getEntriesByType('resource')
            .filter(e => e.name.includes('performfeeds.com') && e.name.includes('matchevent'))
            .map(e => e.name);
    """)

    eventing_data = None
    captured_tid = tournament_id

    if perf_entries:
        api_url = perf_entries[0]
        # Extract tournament_id from API URL
        tid_match = re.search(r'/matchevent/([a-z0-9]+)/', api_url)
        if tid_match:
            captured_tid = tid_match.group(1)

        # Fetch the eventing data via JavaScript (same origin from the browser)
        try:
            raw_text = driver.execute_script(f"""
                return await fetch("{api_url.split('&_clbk=')[0]}&_fmt=json")
                    .then(r => r.text())
                    .catch(() => null);
            """)
            if raw_text:
                json_match = re.search(r'\{.*\}', raw_text, re.DOTALL)
                if json_match:
                    eventing_data = json.loads(json_match.group())
        except Exception:
            pass

    # Fallback: Try direct API call with known tournament_id
    if not eventing_data and captured_tid and captured_tid != "TO_DISCOVER":
        api_url = f"https://api.performfeeds.com/soccerdata/matchevent/{captured_tid}/{match_id}?_rt=c&_lcl=en&_fmt=json"
        try:
            raw_text = driver.execute_script(f"""
                try {{
                    const resp = await fetch("{api_url}");
                    return await resp.text();
                }} catch(e) {{
                    return null;
                }}
            """)
            if raw_text:
                json_match = re.search(r'\{.*\}', raw_text, re.DOTALL)
                if json_match:
                    eventing_data = json.loads(json_match.group())
        except Exception:
            pass

    # Another fallback: extract JSONP data from page source
    if not eventing_data:
        try:
            page_source = driver.page_source
            # Look for Opta event data embedded in scripts
            jsonp_match = re.search(r'W[a-f0-9]+\((\{.*?"liveData".*?\})\)', page_source, re.DOTALL)
            if jsonp_match:
                eventing_data = json.loads(jsonp_match.group(1))
        except Exception:
            pass

    return {"raw": eventing_data, "tournament_id": captured_tid}


def process_eventing_data(raw_data, match_info, league_info, season):
    """Process raw Opta eventing data: map IDs and build output structure."""
    if not raw_data:
        return None

    match_details = raw_data.get("matchInfo", raw_data.get("match", {}))
    live_data = raw_data.get("liveData", {})

    events = live_data.get("event", [])
    if not events and "event" in raw_data:
        events = raw_data["event"]

    # Map all events using Opta mappings
    mapped_events = map_all_events(events)

    # Extract contestant info
    contestants = match_details.get("contestant", [])
    home_team_data = {}
    away_team_data = {}
    for c in contestants:
        if c.get("position") == "home":
            home_team_data = c
        elif c.get("position") == "away":
            away_team_data = c

    home_team = home_team_data.get("name", home_team_data.get("officialName", match_info.get("homeTeam", "")))
    away_team = away_team_data.get("name", away_team_data.get("officialName", match_info.get("awayTeam", "")))

    # Map contestant IDs to names
    contestant_map = {}
    for c in contestants:
        cid = c.get("id", c.get("contestantId", ""))
        cname = c.get("name", c.get("officialName", ""))
        if cid:
            contestant_map[cid] = cname

    for event in mapped_events:
        cid = event.get("contestantId", "")
        if cid and cid in contestant_map:
            event["teamName"] = contestant_map[cid]

    # Score
    scores = live_data.get("matchDetails", {}).get("scores", {})
    total_scores = scores.get("total", {})
    home_score = total_scores.get("home", "")
    away_score = total_scores.get("away", "")

    date_str = match_details.get("date", match_info.get("date", ""))

    output = {
        "matchInfo": {
            "matchId": match_info.get("matchId", ""),
            "homeTeam": home_team,
            "homeTeamId": home_team_data.get("id", ""),
            "awayTeam": away_team,
            "awayTeamId": away_team_data.get("id", ""),
            "date": date_str,
            "competition": league_info.get("name", ""),
            "season": season,
            "matchday": match_info.get("round", ""),
            "score": {"home": home_score, "away": away_score},
            "venue": match_details.get("venue", {}).get("longName", ""),
        },
        "totalEvents": len(mapped_events),
        "events": mapped_events
    }

    return output


def main():
    config = load_config()
    checkpoint = load_checkpoint()

    target_league = None
    target_season = None
    all_seasons = "--all-seasons" in sys.argv
    target_match = None
    force = "--force" in sys.argv

    for i, arg in enumerate(sys.argv):
        if arg == "--league" and i + 1 < len(sys.argv):
            target_league = sys.argv[i + 1]
        if arg == "--season" and i + 1 < len(sys.argv):
            target_season = sys.argv[i + 1]
        if arg == "--match-id" and i + 1 < len(sys.argv):
            target_match = sys.argv[i + 1]

    driver = create_driver(headless=True)

    try:
        driver.get("https://www.scoresway.com/en_GB/soccer/")
        wait_for_page(driver, 5)
        accept_cookies(driver)

        # Single match test mode
        if target_match:
            print(f"Fetching single match: {target_match}")
            match_info = {
                "matchId": target_match,
                "url": f"https://www.scoresway.com/en_GB/soccer/match/view/{target_match}/player-stats"
            }
            eventing = fetch_eventing_for_match(driver, match_info, "")
            if eventing["raw"]:
                processed = process_eventing_data(eventing["raw"], match_info, {"name": "Test"}, "Test")
                if processed:
                    out_path = os.path.join(SCRIPT_DIR, "data", f"eventing_test_{target_match}.json")
                    os.makedirs(os.path.dirname(out_path), exist_ok=True)
                    with open(out_path, 'w', encoding='utf-8') as f:
                        json.dump(processed, f, indent=2, ensure_ascii=False)
                    print(f"âœ“ Saved: {out_path} ({processed['totalEvents']} events)")
                else:
                    print("âœ— Failed to process")
            else:
                print("âœ— No eventing data captured")
            driver.quit()
            return

        # Full pipeline mode
        total_processed = 0
        total_failed = 0

        for league in config["leagues"]:
            if target_league and league["id"] != target_league:
                continue

            seasons = [target_season] if target_season else seasons_to_process(
                league, config["seasons"], all_seasons
            )
            for season in seasons:
                season_data = league.get("seasons", {}).get(season, {})
                scoresway_id = season_data.get("scoresway_id", "")
                tournament_id = season_data.get("tournament_id", "")

                if not scoresway_id or scoresway_id == "TO_DISCOVER":
                    print(f"\nSkipping {league['name']} {season} - no Scoresway ID")
                    continue

                league_dir = os.path.join(DATA_DIR, sanitize_name(league["name"]), season)
                index_path = os.path.join(league_dir, "_fixtures_index.json")

                if not os.path.exists(index_path):
                    print(f"\nSkipping {league['name']} {season} - no fixtures index")
                    continue

                with open(index_path, 'r', encoding='utf-8') as f:
                    fixtures_index = json.load(f)

                print(f"\n{'='*60}")
                print(f"Processing: {league['name']} - {season}")
                print(f"Tournament ID: {tournament_id}")
                print(f"Total matches: {fixtures_index.get('totalMatches', 0)}")
                print(f"{'='*60}")

                matches = fixtures_index.get("matches", [])
                existing_match_ids = load_existing_eventing_match_ids(league_dir)
                for match_info in matches:
                        match_id = match_info["matchId"]
                        checkpoint_key = f"{league['id']}_{season}_{match_id}"

                        if checkpoint_key in checkpoint["completed_matches"] and str(match_id) in existing_match_ids and not force:
                            continue

                        filename = build_filename(
                            match_info.get("homeTeam", ""),
                            match_info.get("awayTeam", ""),
                            match_info.get("date", "")
                        )

                        output_path = os.path.join(league_dir, filename)
                        if os.path.exists(output_path) and not force:
                            existing_match_ids.add(str(match_id))
                            mark_completed(checkpoint, checkpoint_key)
                            continue

                        print(f"    Fetching: {match_info.get('homeTeam', '?')} vs {match_info.get('awayTeam', '?')}...")

                        try:
                            eventing = fetch_eventing_for_match(driver, match_info, tournament_id)
                        except Exception as e:
                            print(f"      âœ— Fetch error: {e}")
                            total_failed += 1
                            time.sleep(1)
                            continue

                        if eventing["raw"]:
                            # Update tournament_id if discovered
                            if eventing.get("tournament_id") and eventing["tournament_id"] != tournament_id:
                                tournament_id = eventing["tournament_id"]
                                config_copy = load_config()
                                for l in config_copy["leagues"]:
                                    if l["id"] == league["id"]:
                                        if season in l.get("seasons", {}):
                                            l["seasons"][season]["tournament_id"] = tournament_id
                                with open(CONFIG_PATH, 'w', encoding='utf-8') as cf:
                                    json.dump(config_copy, cf, indent=4, ensure_ascii=False)

                            processed = process_eventing_data(eventing["raw"], match_info, league, season)

                            if processed:
                                # Re-build filename with actual data
                                actual_home = processed["matchInfo"].get("homeTeam", "")
                                actual_away = processed["matchInfo"].get("awayTeam", "")
                                actual_date = processed["matchInfo"].get("date", match_info.get("date", ""))

                                if actual_date and len(actual_date) > 8:
                                    for fmt in ["%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%d", "%d/%m/%Y"]:
                                        try:
                                            dt = datetime.strptime(actual_date.split("T")[0], fmt.split("T")[0])
                                            actual_date = dt.strftime("%d-%m-%Y")
                                            break
                                        except ValueError:
                                            continue

                                if actual_home and actual_away:
                                    filename = build_filename(actual_home, actual_away, actual_date)
                                    output_path = os.path.join(league_dir, filename)

                                with open(output_path, 'w', encoding='utf-8') as f:
                                    json.dump(processed, f, indent=2, ensure_ascii=False)

                                print(f"      âœ“ {filename} ({processed['totalEvents']} events)")
                                total_processed += 1
                                existing_match_ids.add(str(match_id))

                                mark_completed(checkpoint, checkpoint_key)
                            else:
                                print(f"      âœ— Failed to process")
                                total_failed += 1
                        else:
                            print(f"      âœ— No eventing data")
                            total_failed += 1

                        time.sleep(1)

    finally:
        driver.quit()

    print(f"\n{'='*60}")
    print(f"Pipeline complete! Processed: {total_processed}, Failed: {total_failed}")
    print(f"{'='*60}")


if __name__ == "__main__":
    main()
