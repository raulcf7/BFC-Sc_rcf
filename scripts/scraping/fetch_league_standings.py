import json
import requests
import os
import time

def fetch_standings():
    mapping_path = 'scripts/scraping/league_mapping.json'
    output_dir = 'scripts/scraping/data/leagues'
    
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
        
    with open(mapping_path, 'r', encoding='utf-8') as f:
        mapping = json.load(f)
        
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }

    all_standings = {}

    for league in mapping['leagues']:
        league_id = league['id']
        fotmob_id = league['fotmob_id']
        print(f"Fetching standings for {league['name']} ({league_id})...")
        
        # Try current and previous seasons
        seasons_to_try = [None, "2025", "2025/2026", "2024"]
        table_data = {}
        working_season = "2025/2026"
        team_form = {}
        next_opponent = {}
        
        for season in seasons_to_try:
            # We use tltable as it's more consistent for all league types
            url = f"https://www.fotmob.com/api/tltable?leagueId={fotmob_id}"
            if season:
                url += f"&season={season}"
                
            try:
                response = requests.get(url, headers=headers)
                if response.status_code == 200:
                    data = response.json()
                    # Could be { "table": { "all": [...] } } or a list of such objects
                    containers = data if isinstance(data, list) else [data]
                    
                    found_tables = {}
                    current_working_season = season
                    for container in containers:
                        # Data might be in root or under 'data'
                        if not isinstance(container, dict):
                            continue
                            
                        target = container.get('data', container)
                        if not isinstance(target, dict):
                            continue

                        if 'table' in target:
                            # If 'table' is an object with 'all', 'home', etc.
                            if isinstance(target['table'], dict):
                                for table_type in ['all', 'home', 'away', 'form', 'xg']:
                                    if table_type in target['table']:
                                        found_tables[table_type] = target['table'][table_type]
                            # Sometimes it might be a list where each item has 'all', etc.
                            elif isinstance(target['table'], list):
                                for item in target['table']:
                                    if isinstance(item, dict) and 'table' in item and isinstance(item.get('table'), dict):
                                        for table_type in ['all', 'home', 'away', 'form', 'xg']:
                                            if table_type in item['table']:
                                                found_tables[table_type] = item['table'][table_type]
                        
                        if 'selectedSeason' in target:
                            current_working_season = target['selectedSeason']
                        
                        # Capture Form and Next Opponent
                        # Check both container and target (data) levels
                        if 'teamForm' in container:
                            team_form.update(container['teamForm'])
                        elif 'teamForm' in target:
                            team_form.update(target['teamForm'])
                            
                        if 'nextOpponent' in container:
                            next_opponent.update(container['nextOpponent'])
                        elif 'nextOpponent' in target:
                            next_opponent.update(target['nextOpponent'])
                    
                    if found_tables:
                        table_data = found_tables
                        working_season = current_working_season
                        found_types = ", ".join(found_tables.keys())
                        print(f"  Found tables ({found_types}) using season: {season if season else 'default'}")
                        break
            except Exception as e:
                print(f"  Error fetching {season}: {e}")
                
        if table_data:
            try:
                all_standings[league_id] = {
                    "name": league['name'],
                    "fotmob_id": fotmob_id,
                    "table": table_data,
                    "teamForm": team_form,
                    "nextOpponent": next_opponent
                }
                
                with open(f"{output_dir}/{league_id}.json", 'w', encoding='utf-8') as lf:
                    json.dump(all_standings[league_id], lf, indent=4, ensure_ascii=False)
                    
                print(f"  Saved tables for {league_id}")

                # --- Fetch TOTW ---
                # Ensure working_season is valid for TOTW
                totw_season = working_season if working_season else "2025/2026"
                rounds_url = f"https://www.fotmob.com/api/data/team-of-the-week/rounds?leagueId={fotmob_id}&season={totw_season}"
                rounds_resp = requests.get(rounds_url, headers=headers)
                if rounds_resp.status_code == 200 and rounds_resp.text and rounds_resp.text != 'null':
                    try:
                        rounds_data = rounds_resp.json()
                        if rounds_data:
                            if isinstance(rounds_data, list):
                                rounds_list = rounds_data
                            else:
                                rounds_list = rounds_data.get('rounds', [])
                            
                            if rounds_list:
                                # Create directory for multiple rounds
                                totw_dir = f"{output_dir}/league_totw/{league_id}_totw"
                                if not os.path.exists(totw_dir):
                                    os.makedirs(totw_dir)
                                
                                # Save round metadata
                                with open(f"{totw_dir}/rounds.json", 'w', encoding='utf-8') as rf:
                                    json.dump(rounds_list, rf, indent=4, ensure_ascii=False)
                                
                                # Fetch each round
                                for r in rounds_list:
                                    if isinstance(r, dict):
                                        rid = r.get('roundId')
                                        rname = r.get('roundName', f"Round {rid}")
                                    else:
                                        rid = r
                                        rname = f"Round {rid}"
                                    
                                    round_file = f"{totw_dir}/round_{rid}.json"
                                    # Fetch if doesn't exist (primitive cache)
                                    if not os.path.exists(round_file):
                                        totw_url = f"https://www.fotmob.com/api/data/team-of-the-week/team?leagueId={fotmob_id}&roundId={rid}&season={totw_season}"
                                        totw_resp = requests.get(totw_url, headers=headers)
                                        if totw_resp.status_code == 200:
                                            t_data = totw_resp.json()
                                            if t_data:
                                                with open(round_file, 'w', encoding='utf-8') as tf:
                                                    json.dump(t_data, tf, indent=4, ensure_ascii=False)
                                                print(f"    Saved TOTW for {league_id} {rname}")
                                        time.sleep(0.1)
                    except Exception as e:
                         print(f"  Error processing TOTW for {league_id}: {e}")
            except Exception as e:
                print(f"  Error processing data for {league_id}: {e}")
        else:
            print(f"  Failed: No data found for {league_id} in tried seasons")

        time.sleep(0.5)

    # Save consolidated file
    with open('scripts/scraping/data/all_standings.json', 'w', encoding='utf-8') as af:
        json.dump(all_standings, af, indent=4, ensure_ascii=False)
    
    print("\nStandings fetch complete.")

if __name__ == "__main__":
    fetch_standings()
