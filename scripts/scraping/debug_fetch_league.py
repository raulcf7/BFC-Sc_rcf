import json
import requests
import os

def debug_league(fotmob_id, season=None):
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    
    url = f"https://www.fotmob.com/api/leagues?id={fotmob_id}"
    if season:
        url += f"&season={season}"
    print(f"Fetching {url}...")
    
    try:
        response = requests.get(url, headers=headers)
        if response.status_code == 200:
            data = response.json()
            
            # Print structure summary
            print(f"Top-level keys: {list(data.keys())}")
            for k in data.keys():
                val = data[k]
                print(f"Key '{k}' type: {type(val)}")
                if isinstance(val, dict):
                    print(f"  Keys: {list(val.keys())}")
                elif isinstance(val, list):
                    print(f"  Length: {len(val)}")
            
            if 'table' in data:
                print(f"Table key exists. Length: {len(data['table'])}")
                for i, table_container in enumerate(data['table']):
                    print(f"Table [{i}] ALL keys: {list(table_container.keys())}")
                    # If it has nested stuff, show it
                    for k, v in table_container.items():
                        if isinstance(v, dict):
                            print(f"  Key '{k}' contains dict with keys: {list(v.keys())}")
                        elif isinstance(v, list) and len(v) > 0:
                            print(f"  Key '{k}' contains list of {len(v)} items. First item type: {type(v[0])}")
                            if isinstance(v[0], dict):
                                print(f"    First item keys: {list(v[0].keys())}")
            
            # Test tltable
            tltable_url = f"https://www.fotmob.com/api/tltable?leagueId={fotmob_id}"
            if season:
                tltable_url += f"&season={season}"
            print(f"Fetching tltable {tltable_url}...")
            tl_resp = requests.get(tltable_url, headers=headers)
            print(f"tltable status: {tl_resp.status_code}")
            if tl_resp.status_code == 200:
                tl_data = tl_resp.json()
                print(f"tltable keys: {list(tl_data.keys()) if isinstance(tl_data, dict) else 'List'}")
                if isinstance(tl_data, dict) and 'table' in tl_data:
                    print(f"tltable table keys: {tl_data['table'].keys()}")
                elif isinstance(tl_data, list) and len(tl_data) > 0:
                    print(f"tltable first item keys: {list(tl_data[0].keys())}")
                    if 'data' in tl_data[0]:
                        print(f"tltable first item data keys: {list(tl_data[0]['data'].keys())}")
                        if 'table' in tl_data[0]['data']:
                            print(f"tltable first item data table keys: {list(tl_data[0]['data']['table'].keys())}")
            
            # Check TOTW
            season = "2025/2026"
            rounds_url = f"https://www.fotmob.com/api/data/team-of-the-week/rounds?leagueId={fotmob_id}&season={season}"
            print(f"Fetching rounds {rounds_url}...")
            rounds_resp = requests.get(rounds_url, headers=headers)
            print(f"Rounds status: {rounds_resp.status_code}")
            if rounds_resp.status_code == 200:
                print(f"Rounds data: {rounds_resp.text[:200]}")
        else:
            print(f"Failed: {response.status_code}")
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    # Test Premier League (47), Argentina (112), MLS (130), K-League (9080)
    debug_league(47)
    debug_league(112, "2025")
    debug_league(130, "2025")
    debug_league(9080, "2025")
