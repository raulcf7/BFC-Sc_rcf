"""
Scoresway League Discovery Script (Selenium version).

Strategy:
1. Navigate to /soccer/competitions page
2. For each league, filter by its country using #countryFilter dropdown
3. Find the matching league link in the filtered results
4. Visit the league page â†’ extract ALL seasons from #season-select dropdown
5. Find tournament_id from a match page (constant across seasons)
"""

import json
import os
import re
import sys
import time
import urllib.parse
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)
from selenium_driver import create_driver, accept_cookies, wait_for_page

CONFIG_PATH = os.path.join(SCRIPT_DIR, "scoresway_config.json")
BASE_URL = "https://www.scoresway.com"


def load_config():
    with open(CONFIG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def save_config(config):
    with open(CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(config, f, indent=4, ensure_ascii=False)


def extract_ids_from_url(url):
    """Extract slug and scoresway_id from a Scoresway URL."""
    decoded = urllib.parse.unquote(url)
    match = re.search(r'/soccer/([^/]+)/([a-z0-9]{15,})(?:/|$|\?)', decoded)
    if match:
        return {"slug": match.group(1), "scoresway_id": match.group(2)}
    return None


def get_season_from_text(text):
    """Extract season from text like '2024/2025' -> '2024-2025'."""
    text = text.strip()
    m = re.search(r'(\d{4})\s*/\s*(\d{4})', text)
    if m:
        return f"{m.group(1)}-{m.group(2)}"
    m = re.search(r'(\d{4})\s*-\s*(\d{4})', text)
    if m:
        return f"{m.group(1)}-{m.group(2)}"
    
    # Handle single years (Summer leagues: Brazil, USA, Sweden, etc.)
    m = re.search(r'^(\d{4})$', text)
    if m:
        year = int(m.group(1))
        # Map 2026 to 2025-2026 format for our config
        return f"{year-1}-{year}"
        
    return None


# League-specific keywords to match within a country's filtered results
# These are much safer since we already filter by country first
LEAGUE_MATCH_KEYWORDS = {
    "esp-1": ["primera-divisi", "laliga"],
    "eng-1": ["premier-league"],
    "eng-2": ["championship"],
    "fra-1": ["ligue-1"],
    "fra-2": ["ligue-2"],
    "ger-1": ["bundesliga"],
    "ger-2": ["2-bundesliga", "2.-bundesliga"],
    "ita-1": ["serie-a"],
    "por-1": ["primeira-liga", "liga-portugal"],
    "bel-1": ["jupiler", "pro-league"],
    "ned-1": ["eredivisie"],
    "sui-1": ["super-league"],
    "sco-1": ["scottish-premiership", "premiership"],
    "den-1": ["superliga", "3f-superliga"],
    "swe-1": ["allsvenskan"],
    "nor-1": ["eliteserien"],
    "rus-1": ["premier-liga", "premier-league"],
    "tur-1": ["sÃ¼per-lig", "super-lig"],
    "gre-1": ["super-league"],
    "bra-1": ["brasileir", "serie-a"],
    "arg-1": ["liga-profesional", "primera-divisi"],
    "usa-1": ["mls", "major-league"],
    "kor-1": ["k-league", "k league 1"],
    "jpn-1": ["j1-league", "j-league", "meiji"],
}

# Negative keywords to exclude (within country context)
LEAGUE_EXCLUDE_KEYWORDS = {
    "ger-1": ["2-bundesliga", "2.-bundesliga"],
    "bra-1": ["serie-b", "serie-c", "serie-d"],
}

# Country name as shown in Scoresway's #countryFilter dropdown
COUNTRY_FILTER_NAME = {
    "esp-1": "Spain",
    "eng-1": "England",
    "eng-2": "England",
    "fra-1": "France",
    "fra-2": "France",
    "ger-1": "Germany",
    "ger-2": "Germany",
    "ita-1": "Italy",
    "por-1": "Portugal",
    "bel-1": "Belgium",
    "ned-1": "Netherlands",
    "sui-1": "Switzerland",
    "sco-1": "Scotland",
    "den-1": "Denmark",
    "swe-1": "Sweden",
    "nor-1": "Norway",
    "rus-1": "Russia",
    "tur-1": "TÃ¼rkiye",
    "gre-1": "Greece",
    "bra-1": "Brazil",
    "arg-1": "Argentina",
    "usa-1": "USA",
    "kor-1": "South Korea",
    "jpn-1": "Japan",
}

# Continent name as shown in Scoresway's continent dropdown
CONTINENT_FILTER_NAME = {
    "esp-1": "Europe",
    "eng-1": "Europe",
    "eng-2": "Europe",
    "fra-1": "Europe",
    "fra-2": "Europe",
    "ger-1": "Europe",
    "ger-2": "Europe",
    "ita-1": "Europe",
    "por-1": "Europe",
    "bel-1": "Europe",
    "ned-1": "Europe",
    "sui-1": "Europe",
    "sco-1": "Europe",
    "den-1": "Europe",
    "swe-1": "Europe",
    "nor-1": "Europe",
    "rus-1": "Europe",
    "tur-1": "Europe",
    "gre-1": "Europe",
    "bra-1": "South America",
    "arg-1": "South America",
    "usa-1": "North & Central America", 
    "kor-1": "Asia",
    "jpn-1": "Asia",
}


def find_league_on_competitions_page(driver, league_id, continent_name, country_name):
    """
    On the competitions page, filter by country and find the league link.
    Returns the league URL or None.
    """
    keywords = LEAGUE_MATCH_KEYWORDS.get(league_id, [])
    exclude = LEAGUE_EXCLUDE_KEYWORDS.get(league_id, [])
    
    try:
        # Wait for filters to appear (labels)
        WebDriverWait(driver, 10).until(
            EC.presence_of_element_located((By.XPATH, "//label[contains(text(), 'Country')]"))
        )
        
        # 1. Select Continent
        try:
            continent_label = driver.find_element(By.XPATH, "//label[contains(translate(text(), 'CONTINENT', 'continent'), 'continent')]")
            continent_select_el = continent_label.find_element(By.XPATH, "../following-sibling::div//select | ../following::select[1] | ./following-sibling::select | ./following-sibling::div//select")
            continent_select = Select(continent_select_el)
            
            for opt in continent_select.options:
                if continent_name.lower() in opt.text.lower() or opt.text.lower() in continent_name.lower():
                    # Native Selection
                    continent_select.select_by_visible_text(opt.text)
                    time.sleep(1)
                    break
        except Exception as e:
            print(f"    Continent filter error (continuing anyway): {e}")

        # 2. Select Country
        try:
            country_label = driver.find_element(By.XPATH, "//label[contains(translate(text(), 'COUNTRY', 'country'), 'country')]")
            country_select_el = country_label.find_element(By.XPATH, "../following-sibling::div//select | ../following::select[1] | ./following-sibling::select | ./following-sibling::div//select")
            country_select = Select(country_select_el)
            
            country_found = False
            for opt in country_select.options:
                if country_name.lower() == opt.text.lower().strip() or country_name.lower() in opt.text.lower():
                    country_select.select_by_visible_text(opt.text)
                    country_found = True
                    break
            
            if not country_found:
                alt_names = {
                    "TÃ¼rkiye": ["Turkey", "Turkiye"],
                    "South Korea": ["Korea Republic", "Korea"],
                    "USA": ["United States", "US", "America"],
                    "Japan": ["Japan"],
                    "Sweden": ["Sweden"],
                    "Norway": ["Norway"],
                    "Denmark": ["Denmark"],
                    "Russia": ["Russian Federation"]
                }
                for alt in alt_names.get(country_name, []):
                    for opt in country_select.options:
                        if alt.lower() in opt.text.lower():
                            country_select.select_by_visible_text(opt.text)
                            country_found = True
                            print(f"    Found with alt name: {opt.text}")
                            break
                    if country_found:
                        break
                        
            if not country_found:
                print(f"    Country filter '{country_name}' not found - Skipping to avoid match collision")
                return None
            
            time.sleep(2) # Give DOM time to update after native Select interaction
        except Exception as e:
            print(f"    Country filter error: {e}")
            return None
            
    except Exception as e:
        print(f"    Filter layout error: {e}")
        return None
    
    # Now search links ONLY in the filtered results container (#comps)
    try:
        comps_container = driver.find_element(By.ID, "comps")
        links = comps_container.find_elements(By.CSS_SELECTOR, 'a[href*="/soccer/"]')
    except Exception:
        # Fallback if #comps somehow missing
        links = driver.find_elements(By.CSS_SELECTOR, 'a[href*="/soccer/"]')
    
    for link in links:
        try:
            href = link.get_attribute("href") or ""
            text = link.text.strip().lower() if link.text else ""
            href_decoded = urllib.parse.unquote(href).lower()
            
            # Check if it matches our league keywords
            has_keyword = any(kw in href_decoded or kw in text for kw in keywords)
            if not has_keyword:
                continue
            
            # Check exclusions
            has_exclude = any(kw in href_decoded for kw in exclude)
            if has_exclude:
                continue
            
            # Must have the pattern /soccer/slug/id/
            ids = extract_ids_from_url(href)
            if ids:
                return href
        except Exception:
            continue
    
    return None


def discover_tournament_id(driver, slug, scoresway_id):
    """Visit match pages to find the Perform API tournament_id."""
    encoded_slug = urllib.parse.quote(slug, safe='/-Ã¡Ã©Ã­Ã³ÃºÃ±Ã¼ÃÃ‰ÃÃ“ÃšÃ‘Ãœ')
    
    for endpoint in ["results", "fixtures"]:
        url = f"{BASE_URL}/en_GB/soccer/{encoded_slug}/{scoresway_id}/{endpoint}"
        
        try:
            driver.get(url)
            wait_for_page(driver, 5)
            
            match_els = driver.find_elements(By.CSS_SELECTOR, 'a[href*="/match/view/"]')
            if not match_els:
                continue
            
            # Visit first match's player-stats tab
            match_url = match_els[0].get_attribute("href")
            match_url = re.sub(r'/(match-summary|match-stats|formations|opta-stream)$', '', match_url.rstrip('/'))
            match_url += "/player-stats"
            
            driver.get(match_url)
            wait_for_page(driver, 8)
            
            # Check performance entries for performfeeds
            perf_entries = driver.execute_script("""
                return performance.getEntriesByType('resource')
                    .filter(e => e.name.includes('performfeeds.com'))
                    .map(e => e.name);
            """)
            
            for api_url in perf_entries:
                m = re.search(r'/soccerdata/\w+/([a-z0-9]{15,})/', api_url)
                if m:
                    return m.group(1)
            
            # Fallback: page source
            src = driver.page_source
            tid_match = re.search(r'performfeeds\.com/soccerdata/\w+/([a-z0-9]{15,})/', src)
            if tid_match:
                return tid_match.group(1)
            
        except Exception as e:
            print(f"    Tournament ID error: {e}")
            continue
    
    return None


def main():
    config = load_config()
    target_seasons = set(config["seasons"])
    
    target_league = None
    for i, arg in enumerate(sys.argv):
        if arg == "--league" and i + 1 < len(sys.argv):
            target_league = sys.argv[i + 1]

    driver = create_driver(headless=True)
    
    try:
        # Step 1: Navigate to competitions page
        print("Loading Scoresway competitions page...")
        competitions_url = f"{BASE_URL}/en_GB/soccer/competitions"
        driver.get(competitions_url)
        wait_for_page(driver, 8)
        accept_cookies(driver)
        time.sleep(2)
        
        # Step 2: Process each league
        for league in config["leagues"]:
            if target_league and league["id"] != target_league:
                continue
            
            league_id = league["id"]
            country_name = COUNTRY_FILTER_NAME.get(league_id, "")
            continent_name = CONTINENT_FILTER_NAME.get(league_id, "")
            
            print(f"\n{'='*60}")
            print(f"{league['name']} ({league_id}) - Continent: {continent_name}, Country: {country_name}")
            print(f"{'='*60}")
            
            if "seasons" not in league:
                league["seasons"] = {}
                
            # Check if already fully discovered
            all_done = all(
                league["seasons"].get(s, {}).get("scoresway_id", "") not in ("", "TO_DISCOVER") and
                league["seasons"].get(s, {}).get("tournament_id", "") not in ("", "TO_DISCOVER")
                for s in target_seasons
            )
            if all_done:
                print("  Already fully discovered, skipping")
                continue
            
            # Check if we already have a slug/id from config
            current_slug = None
            current_sid = None
            for s, sdata in league.get("seasons", {}).items():
                if sdata.get("scoresway_id") and sdata["scoresway_id"] != "TO_DISCOVER":
                    current_slug = sdata["slug"]
                    current_sid = sdata["scoresway_id"]
                    break
            
            # If no existing data, find on competitions page
            if not current_sid:
                # Reload competitions page for each country
                driver.get(competitions_url)
                wait_for_page(driver, 5)
                time.sleep(1)
                
                league_url = find_league_on_competitions_page(driver, league_id, continent_name, country_name)
                
                if league_url:
                    ids = extract_ids_from_url(league_url)
                    if ids:
                        current_slug = ids["slug"]
                        current_sid = ids["scoresway_id"]
                        print(f"  Found: {current_slug} / {current_sid[:12]}...")
                
                if not current_sid:
                    print(f"  FAIL Could not find league on competitions page")
                    continue
            else:
                print(f"  Have existing: {current_slug}")
            
            # Step 3: Visit league page and extract ALL seasons from dropdown
            encoded_slug = urllib.parse.quote(current_slug, safe='/-Ã¡Ã©Ã­Ã³ÃºÃ±Ã¼ÃÃ‰ÃÃ“ÃšÃ‘Ãœ')
            league_page = f"{BASE_URL}/en_GB/soccer/{encoded_slug}/{current_sid}/fixtures"
            print(f"  Loading league page...")
            
            driver.get(league_page)
            wait_for_page(driver, 6)
            
            # Extract season dropdown
            season_options = driver.execute_script("""
                const select = document.getElementById('season-select');
                if (!select) return [];
                return Array.from(select.options).map(opt => ({
                    value: opt.value,
                    text: opt.textContent.trim()
                }));
            """)
            
            print(f"  Season dropdown: {len(season_options)} options")
            
            # Map each option to our target seasons
            for opt in season_options:
                opt_season = get_season_from_text(opt["text"])
                if not opt_season or opt_season not in target_seasons:
                    continue
                
                ids = extract_ids_from_url(opt["value"])
                if not ids:
                    ids = extract_ids_from_url(f"{BASE_URL}{opt['value']}")
                
                if ids:
                    existing = league["seasons"].get(opt_season, {})
                    if (existing.get("scoresway_id") and 
                        existing.get("scoresway_id") != "TO_DISCOVER" and
                        existing.get("tournament_id") and
                        existing.get("tournament_id") != "TO_DISCOVER"):
                        print(f"    [{opt_season}] Already done")
                        continue
                    
                    league["seasons"][opt_season] = {
                        "slug": ids["slug"],
                        "scoresway_id": ids["scoresway_id"],
                        "tournament_id": "TO_DISCOVER"
                    }
                    print(f"    [{opt_season}] OK slug={ids['slug']}, sid={ids['scoresway_id'][:12]}...")
                    save_config(config)
            
            # Also ensure current season from competitions page is saved
            for s in target_seasons:
                s_years = s.split("-")
                single_year_match = (len(s_years) == 2 and s_years[1] in current_slug)
                
                if (s.replace("-", "") in current_slug.replace("-", "") or 
                    s in current_slug or 
                    single_year_match):
                    if not league["seasons"].get(s, {}).get("scoresway_id"):
                        league["seasons"][s] = {
                            "slug": current_slug,
                            "scoresway_id": current_sid,
                            "tournament_id": "TO_DISCOVER"
                        }
                        print(f"    [{s}] (from competitions) slug={current_slug}")
                        save_config(config)
            
            # Step 4: Get tournament_id (constant across seasons)
            tournament_id = None
            
            # Check if already have it
            for s, sdata in league["seasons"].items():
                tid = sdata.get("tournament_id", "")
                if tid and tid != "TO_DISCOVER":
                    tournament_id = tid
                    break
            
            if not tournament_id:
                # Try to find from matches (prefer results page - has completed matches)
                for s in sorted(league["seasons"].keys(), reverse=False):
                    sdata = league["seasons"][s]
                    if sdata.get("scoresway_id") and sdata["scoresway_id"] != "TO_DISCOVER":
                        print(f"  Finding tournament_id from {s}...")
                        tournament_id = discover_tournament_id(driver, sdata["slug"], sdata["scoresway_id"])
                        if tournament_id:
                            print(f"  OK Tournament ID: {tournament_id}")
                            break
                        else:
                            print(f"  FAIL No tournament_id from {s}, trying next...")
            
            if tournament_id:
                for s in league["seasons"]:
                    league["seasons"][s]["tournament_id"] = tournament_id
                save_config(config)
                print(f"  OK Applied tournament_id to all seasons")
            else:
                print(f"  FAIL WARNING: Could not find tournament_id")
            
            time.sleep(1)
    
    finally:
        driver.quit()
    
    # Summary
    print(f"\n{'='*60}")
    print("DISCOVERY SUMMARY")
    print(f"{'='*60}")
    complete = 0
    incomplete = 0
    for league in config["leagues"]:
        if target_league and league["id"] != target_league:
            continue
        for s in config["seasons"]:
            sdata = league.get("seasons", {}).get(s, {})
            sid = sdata.get("scoresway_id", "")
            tid = sdata.get("tournament_id", "")
            ok = sid and sid != "TO_DISCOVER" and tid and tid != "TO_DISCOVER"
            status = "âœ“" if ok else "âœ—"
            sid_short = (sid[:12] + "...") if sid else "MISSING"
            tid_short = (tid[:12] + "...") if tid and tid != "TO_DISCOVER" else "MISSING"
            print(f"  {status} {league['name']:25s} {s}: sid={sid_short:18s} tid={tid_short}")
            if ok:
                complete += 1
            else:
                incomplete += 1
    
    print(f"\nComplete: {complete}, Incomplete: {incomplete}")
    print(f"{'='*60}")


if __name__ == "__main__":
    main()