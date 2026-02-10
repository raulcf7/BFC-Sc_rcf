import json
import requests
import os

def test_single_league(league_name, fotmob_id):
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    
    output_dir = 'scripts/scraping/data/leagues'
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)

    print(f"Testing {league_name} ({fotmob_id})...")
    
    seasons_to_try = [None, "2025", "2025/2026", "2024"]
    table_rows = []
    
    for season in seasons_to_try:
        url = f"https://www.fotmob.com/api/tltable?leagueId={fotmob_id}"
        if season:
            url += f"&season={season}"
            
        print(f"  Trying {url}...")
        try:
            response = requests.get(url, headers=headers)
            print(f"  Status: {response.status_code}")
            if response.status_code == 200:
                data = response.json()
                containers = data if isinstance(data, list) else [data]
                
                found_rows = []
                for container in containers:
                    if 'data' in container:
                        inner = container['data']
                        if 'table' in inner and 'all' in inner['table']:
                            found_rows.extend(inner['table']['all'])
                    elif 'table' in container and 'all' in container['table']:
                        found_rows.extend(container['table']['all'])
                
                if found_rows:
                    table_rows = found_rows
                    print(f"  SUCCESS: Found {len(table_rows)} rows using season {season}")
                    # Save it!
                    save_path = os.path.abspath(f"{output_dir}/{league_name}.json")
                    with open(save_path, 'w', encoding='utf-8') as f:
                        json.dump({"name": league_name, "table": table_rows}, f, indent=4)
                    print(f"  SAVED to {save_path}")
                    print(f"  Exists after save: {os.path.exists(save_path)}")
                    break
        except Exception as e:
            print(f"  Error: {e}")

if __name__ == "__main__":
    test_single_league("arg-1", 112)
    test_single_league("usa-1", 130)
