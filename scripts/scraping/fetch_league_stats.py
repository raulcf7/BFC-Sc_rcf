import json
import requests
import os
import time

from fotmob_api import build_api_url, has_non_empty_section

def fetch_league_stats():
    mapping_path = 'scripts/scraping/league_mapping.json'
    teams_mapping_path = 'scripts/scraping/all_teams.json'
    output_dir = 'scripts/scraping/data/leagues/league_stats'
    
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
        
    with open(mapping_path, 'r', encoding='utf-8') as f:
        mapping = json.load(f)

    # Load all teams mapping to fix ID 0 issue
    teams_by_league = {}
    if os.path.exists(teams_mapping_path):
        with open(teams_mapping_path, 'r', encoding='utf-8') as f:
            teams_by_league = json.load(f)
        
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }

    for league in mapping['leagues']:
        league_id = league['id']
        fotmob_id = league['fotmob_id']
        print(f"Fetching statistics for {league['name']} ({league_id})...")
        
        # Create a name-to-id lookup for this league
        team_lookup = {t['name']: t['id'] for t in teams_by_league.get(league_id, [])}
        # Add some common variations or fuzzy matching logic if needed, but standard names should work mostly
        
        # Endpoint identified during research
        url = build_api_url("leagues", id=fotmob_id, type="teams", stats="all")
        
        try:
            response = requests.get(url, headers=headers)
            if response.status_code == 200:
                data = response.json()
                
                # The data we need is under the 'stats' key
                if 'stats' in data:
                    stats_data = data['stats']
                    if not isinstance(stats_data, dict) or not has_non_empty_section(stats_data, "players", "teams"):
                        print(f"  Warning: No usable stats sections found for {league['name']}")
                        time.sleep(0.5)
                        continue
                    
                    # Fix Team IDs in topThree
                    if isinstance(stats_data.get('teams'), list):
                        for stat in stats_data['teams']:
                            for team in stat.get('topThree') or []:
                                if team.get('id') == 0 or not team.get('id'):
                                    name = team.get('name')
                                    if name in team_lookup:
                                        team['id'] = team_lookup[name]
                                    else:
                                        # Try case-insensitive and partial matches?
                                        for t_name, t_id in team_lookup.items():
                                            if name.lower() in t_name.lower() or t_name.lower() in name.lower():
                                                team['id'] = t_id
                                                break

                    output_path = os.path.join(output_dir, f"{league_id}.json")
                    with open(output_path, 'w', encoding='utf-8') as sf:
                        json.dump(stats_data, sf, indent=4, ensure_ascii=False)
                    print(f"  Saved statistics to {output_path}")
                else:
                    print(f"  Warning: No 'stats' key found in response for {league['name']}")
            else:
                print(f"  Failed: Status {response.status_code} for {league['name']}")
        except Exception as e:
            print(f"  Error fetching {league['name']}: {e}")
            
        time.sleep(0.5) # Respectful delay

    print("\nLeague statistics fetch complete.")

if __name__ == "__main__":
    fetch_league_stats()
