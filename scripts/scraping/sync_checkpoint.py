import os
import json

def sync_checkpoint():
    players_dir = 'scripts/scraping/data/players'
    checkpoint_path = 'scripts/scraping/data/player_fetch_checkpoint.json'
    
    found_ids = set()
    
    if os.path.exists(players_dir):
        for root, dirs, files in os.walk(players_dir):
            for file in files:
                if file.endswith('.json'):
                    player_id = file.replace('.json', '')
                    found_ids.add(player_id)
    
    print(f"Found {len(found_ids)} players on disk.")
    
    if os.path.exists(checkpoint_path):
        with open(checkpoint_path, 'r') as f:
            checkpoint = json.load(f)
    else:
        checkpoint = {"last_league": null, "last_team": null, "processed_players": []}
        
    checkpoint['processed_players'] = list(found_ids)
    
    with open(checkpoint_path, 'w') as f:
        json.dump(checkpoint, f)
        
    print(f"Checkpoint updated with {len(found_ids)} players.")

if __name__ == "__main__":
    sync_checkpoint()
