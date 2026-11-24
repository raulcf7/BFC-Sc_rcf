"""
Scoresway Fixtures Fetcher (Selenium version).
Fetches all match info for each league/season.
Supports INCREMENTAL mode: only enriches new matches not already in the index.
Outputs a flat matches list in _fixtures_index.json per league/season.
"""

import json
import os
import re
import sys
import time
import urllib.parse
from datetime import datetime
from selenium.webdriver.common.by import By

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)
from selenium_driver import create_driver, accept_cookies, wait_for_page

CONFIG_PATH = os.path.join(SCRIPT_DIR, "scoresway_config.json")
DATA_DIR = os.path.join(SCRIPT_DIR, "data", "EventingData")
BASE_URL = "https://www.scoresway.com"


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


def load_existing_index(index_path):
    """Load existing fixtures index and return (matches_list, known_match_ids)."""
    if os.path.exists(index_path):
        with open(index_path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        matches = data.get("matches", [])
        known_ids = {m["matchId"] for m in matches}
        return matches, known_ids
    return [], set()


def scrape_match_ids(driver, season_data):
    """Navigate to results/fixtures page and return all matchIds and their URLs."""
    slug = season_data["slug"]
    scoresway_id = season_data["scoresway_id"]
    encoded_slug = urllib.parse.quote(slug, safe='/-Ã¡Ã©Ã­Ã³ÃºÃ±Ã¼ÃÃ‰ÃÃ“ÃšÃ‘Ãœ')

    results_url = f"{BASE_URL}/en_GB/soccer/{encoded_slug}/{scoresway_id}/results"
    print(f"  Navigating to: {results_url}")

    driver.get(results_url)
    wait_for_page(driver, 6)

    # Scroll down to load all content
    for _ in range(5):
        driver.execute_script("window.scrollTo(0, document.body.scrollHeight)")
        time.sleep(1)

    # Extract all match links
    match_elements = driver.find_elements(By.CSS_SELECTOR, 'a[href*="/match/view/"]')
    match_ids = set()
    match_urls = {}

    for el in match_elements:
        href = el.get_attribute("href") or ""
        m = re.search(r'/match/view/([a-z0-9]+)', href)
        if m:
            mid = m.group(1)
            if mid not in match_ids:
                match_ids.add(mid)
                match_urls[mid] = href

    print(f"  Found {len(match_ids)} unique matches on results page")

    if not match_ids:
        print(f"  No played matches found (season may not have started yet)")

    return match_ids, match_urls


def enrich_matches(driver, match_ids, match_urls):
    """Navigate to each match page and extract team names, date, round."""
    enriched = []
    total = len(match_ids)

    for idx, match_id in enumerate(sorted(match_ids)):
        match_url = match_urls.get(match_id, "")
        summary_url = re.sub(r'/(player-stats|match-stats|formations|opta-stream)$', '', match_url.rstrip('/'))
        if not summary_url.endswith("/match-summary"):
            summary_url = summary_url.rstrip("/") + "/match-summary"

        try:
            driver.get(summary_url)
            wait_for_page(driver, 3)

            title = driver.title or ""
            home_team = ""
            away_team = ""
            match_date = ""
            round_num = "unknown"

            title_match = re.match(r'^(.+?)\s+(?:vs?|[-â€“])\s+(.+?)\s+[-â€“]\s+(.+?)[-â€“]', title)
            if title_match:
                home_team = title_match.group(1).strip()
                away_team = title_match.group(2).strip()

            page_text = driver.execute_script("return document.body.innerText.substring(0, 3000)")

            date_match = re.search(r'(\d{1,2}/\d{1,2}/\d{4})', page_text)
            if date_match:
                try:
                    dt = datetime.strptime(date_match.group(1), "%d/%m/%Y")
                    match_date = dt.strftime("%d-%m-%Y")
                except ValueError:
                    match_date = date_match.group(1).replace("/", "-")

            round_match = re.search(r'(?:Round|Matchday|Jornada|Gameweek|Spieltag)\s*(\d+)', page_text, re.I)
            if round_match:
                round_num = round_match.group(1)

            enriched.append({
                "matchId": match_id,
                "homeTeam": home_team,
                "awayTeam": away_team,
                "date": match_date,
                "round": round_num,
                "pageTitle": title,
                "url": summary_url
            })

            if (idx + 1) % 10 == 0:
                print(f"    Enriched {idx + 1}/{total} new matches...")

        except Exception as e:
            print(f"    Error enriching {match_id}: {e}")
            enriched.append({
                "matchId": match_id, "homeTeam": "", "awayTeam": "",
                "date": "", "round": "unknown", "url": summary_url
            })

        time.sleep(0.5)

    return enriched


def main():
    config = load_config()

    target_league = None
    target_season = None
    all_seasons = "--all-seasons" in sys.argv
    for i, arg in enumerate(sys.argv):
        if arg == "--league" and i + 1 < len(sys.argv):
            target_league = sys.argv[i + 1]
        if arg == "--season" and i + 1 < len(sys.argv):
            target_season = sys.argv[i + 1]

    driver = create_driver(headless=True)

    try:
        driver.get(f"{BASE_URL}/en_GB/soccer/")
        wait_for_page(driver, 5)
        accept_cookies(driver)

        for league in config["leagues"]:
            if target_league and league["id"] != target_league:
                continue

            seasons = [target_season] if target_season else seasons_to_process(
                league, config["seasons"], all_seasons
            )
            for season in seasons:
                season_data = league.get("seasons", {}).get(season, {})
                if not season_data or not season_data.get("scoresway_id") or season_data.get("scoresway_id") == "TO_DISCOVER":
                    print(f"\nSkipping {league['name']} {season} - no Scoresway ID.")
                    continue

                print(f"\n{'='*60}")
                print(f"Fetching: {league['name']} - {season}")
                print(f"{'='*60}")

                # Load existing index for incremental mode
                league_dir = os.path.join(DATA_DIR, sanitize_name(league["name"]), season)
                os.makedirs(league_dir, exist_ok=True)
                index_path = os.path.join(league_dir, "_fixtures_index.json")

                existing_matches, known_ids = load_existing_index(index_path)
                if known_ids:
                    print(f"  Existing index: {len(known_ids)} matches already known")

                # Scrape all matchIds from the web
                all_match_ids, match_urls = scrape_match_ids(driver, season_data)

                if not all_match_ids:
                    print(f"\n  âœ— No fixtures found")
                    continue

                # Find new matches only
                new_ids = all_match_ids - known_ids
                print(f"  New matches to enrich: {len(new_ids)}")

                if new_ids:
                    new_matches = enrich_matches(driver, new_ids, match_urls)
                    # Merge: existing + new
                    all_matches = existing_matches + new_matches
                else:
                    all_matches = existing_matches
                    print(f"  âœ“ Already up to date!")

                # Save merged index
                index_data = {
                    "league": league["name"],
                    "leagueId": league["id"],
                    "season": season,
                    "scoresway_id": season_data["scoresway_id"],
                    "tournament_id": season_data.get("tournament_id", ""),
                    "fetchedAt": datetime.now().isoformat(),
                    "matches": all_matches,
                    "totalMatches": len(all_matches)
                }

                with open(index_path, 'w', encoding='utf-8') as f:
                    json.dump(index_data, f, indent=4, ensure_ascii=False)

                print(f"\n  âœ“ Saved: {len(all_matches)} total matches ({len(new_ids)} new)")

    finally:
        driver.quit()

    print("\nFixtures fetch complete!")


if __name__ == "__main__":
    main()

