import json
import requests
import os
import time

def fetch_player_stats():
    players_path = 'scripts/scraping/all_players.json'
    output_dir = 'scripts/scraping/data/players'
    checkpoint_path = 'scripts/scraping/data/player_fetch_checkpoint.json'
    
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
        
    with open(players_path, 'r', encoding='utf-8') as f:
        all_leagues_players = json.load(f)
        
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }

    checkpoint = {"last_league": None, "last_team": None, "processed_players": []}
    if os.path.exists(checkpoint_path):
        try:
            with open(checkpoint_path, 'r') as f:
                checkpoint = json.load(f)
        except:
            pass

    processed_set = set(checkpoint.get('processed_players', []))
    
    # Flatten player list for easier progress tracking
    flat_list = []
    for league_id, teams in all_leagues_players.items():
        for team_id, team_data in teams.items():
            team_name = team_data['team_name']
            for p in team_data['players']:
                flat_list.append({
                    "league_id": league_id,
                    "team_id": team_id,
                    "team_name": team_name,
                    "player_id": p['id'],
                    "player_name": p['name']
                })

    total_players = len(flat_list)
    print(f"Total players to process: {total_players}")
    print(f"Already processed: {len(processed_set)}")

    batch_size = 50
    current_batch = 0

    for i, p in enumerate(flat_list):
        player_id_str = str(p['player_id'])
        if player_id_str in processed_set:
            continue
            
        # Physical check on disk as well to avoid re-fetching if checkpoint is outdated
        p_folder = os.path.join(output_dir, player_id_str[0:2])
        dest_path = f"{p_folder}/{player_id_str}.json"
        if os.path.exists(dest_path) and os.path.getsize(dest_path) > 1000:
            processed_set.add(player_id_str)
            continue

        print(f"[{i+1}/{total_players}] Fetching stats for {p['player_name']} ({p['player_id']})...")
        
        url = f"https://www.fotmob.com/api/data/playerData?id={p['player_id']}&includeMarketValues=false"
        
        try:
            response = requests.get(url, headers=headers)
            if response.status_code == 200:
                data = response.json()
                
                # Save by ID
                p_folder = os.path.join(output_dir, str(p['player_id'])[0:2]) # Split into subfolders by first 2 digits to avoid too many files in one dir
                if not os.path.exists(p_folder):
                    os.makedirs(p_folder)
                    
                with open(f"{p_folder}/{p['player_id']}.json", 'w', encoding='utf-8') as pf:
                    json.dump(data, pf, indent=4, ensure_ascii=False)
                
                processed_set.add(str(p['player_id']))
                current_batch += 1
                
                # Periodic checkpoint
                if current_batch >= batch_size:
                    checkpoint['processed_players'] = list(processed_set)
                    with open(checkpoint_path, 'w') as f:
                        json.dump(checkpoint, f)
                    current_batch = 0
                    print(f"--- Checkpoint saved ({len(processed_set)} total) ---")
            else:
                print(f"  Failed p {p['player_id']}: Status {response.status_code}")
                # Some players might not have data (retired, youth, etc)
                # Still add to processed so we don't retry forever
                processed_set.add(str(p['player_id']))
                
        except Exception as e:
            print(f"  Error p {p['player_id']}: {e}")
            
        time.sleep(0.4)

    # Final checkpoint
    checkpoint['processed_players'] = list(processed_set)
    with open(checkpoint_path, 'w') as f:
        json.dump(checkpoint, f)
        
    print("\nPlayer stats fetch complete.")

if __name__ == "__main__":
    fetch_player_stats()
