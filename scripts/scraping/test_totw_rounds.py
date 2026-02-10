import json
import requests
import os
import time
import shutil

def test_totw_rounds(league_id, fotmob_id):
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    
    output_dir = 'scripts/scraping/data/leagues'
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)

    print(f"Testing TOTW rounds for {league_id} ({fotmob_id})...")
    
    totw_season = "2025/2026"
    rounds_url = f"https://www.fotmob.com/api/data/team-of-the-week/rounds?leagueId={fotmob_id}&season={totw_season}"
    rounds_resp = requests.get(rounds_url, headers=headers)
    
    if rounds_resp.status_code == 200 and rounds_resp.text != 'null':
        rounds_data = rounds_resp.json()
        if rounds_data:
            rounds_list = rounds_data if isinstance(rounds_data, list) else rounds_data.get('rounds', [])
            if rounds_list:
                # Create directory for multiple rounds
                totw_dir = f"{output_dir}/{league_id}_totw"
                if not os.path.exists(totw_dir):
                    os.makedirs(totw_dir)
                
                # Save round metadata
                with open(f"{totw_dir}/rounds.json", 'w', encoding='utf-8') as rf:
                    json.dump(rounds_list, rf, indent=4, ensure_ascii=False)
                print(f"  Saved rounds metadata to {totw_dir}/rounds.json")
                
                # Fetch 2 rounds for testing (too many takes too long)
                for r in rounds_list[-3:]: # Fetch last 3
                    if isinstance(r, dict):
                        rid = r.get('roundId')
                    else:
                        rid = r
                    
                    round_file = f"{totw_dir}/round_{rid}.json"
                    totw_url = f"https://www.fotmob.com/api/data/team-of-the-week/team?leagueId={fotmob_id}&roundId={rid}&season={totw_season}"
                    totw_resp = requests.get(totw_url, headers=headers)
                    if totw_resp.status_code == 200:
                        t_data = totw_resp.json()
                        if t_data:
                            with open(round_file, 'w', encoding='utf-8') as tf:
                                json.dump(t_data, tf, indent=4, ensure_ascii=False)
                            print(f"    Saved TOTW for {league_id} Round {rid}")
                    time.sleep(0.1)

if __name__ == "__main__":
    test_totw_rounds("esp-1", 87)
    test_totw_rounds("eng-1", 47)
