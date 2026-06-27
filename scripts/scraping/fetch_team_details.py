import json
import requests
import os
import sys
import time

from fotmob_api import build_api_url, should_fetch_file

def fetch_team_details():
    force = "--force" in sys.argv
    teams_path = 'scripts/scraping/all_teams.json'
    output_dir = 'scripts/scraping/data/teams'
    
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
        
    with open(teams_path, 'r', encoding='utf-8') as f:
        leagues_data = json.load(f)
        
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }

    total_teams = sum(len(teams) for teams in leagues_data.values())
    count = 0

    for league_id, teams in leagues_data.items():
        league_team_dir = os.path.join(output_dir, league_id)
        if not os.path.exists(league_team_dir):
            os.makedirs(league_team_dir)
            
        for team in teams:
            count += 1
            team_id = team['id']
            team_name = team['name']
            print(f"[{count}/{total_teams}] Fetching details for {team_name} ({team_id})...")
            
            # Check if file already exists with content to avoid redundant calls if restarted
            dest_path = f"{league_team_dir}/{team_id}.json"
            if not should_fetch_file(dest_path, force=force):
                # print(f"  Skipped (exists)")
                continue

            url = build_api_url("teams", id=team_id)
            
            try:
                response = requests.get(url, headers=headers)
                if response.status_code == 200:
                    data = response.json()
                    
                    # Store filtered data to keep it light if needed, 
                    # but for now, full detail is good for development.
                    with open(dest_path, 'w', encoding='utf-8') as tf:
                        json.dump(data, tf, indent=4, ensure_ascii=False)
                else:
                    print(f"  Failed: Status {response.status_code}")
            except Exception as e:
                print(f"  Error: {e}")
            
            time.sleep(0.4)

    print("\nTeam details fetch complete.")

if __name__ == "__main__":
    fetch_team_details()
