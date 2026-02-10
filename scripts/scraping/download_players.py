import os
import json
import requests
import time
import re

def sanitize_filename(name):
    # Remove characters that aren't alphanumeric, spaces, or underscores
    name = re.sub(r'[^\w\s-]', '', name)
    # Replace spaces with underscores
    name = re.sub(r'[\s]+', '_', name).strip('_')
    return name

def download_image(url, folder, filename, overwrite=False):
    if not os.path.exists(folder):
        os.makedirs(folder)
    
    filepath = os.path.join(folder, filename)
    if not overwrite and os.path.exists(filepath):
        if os.path.getsize(filepath) > 0:
            return False

    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }

    try:
        response = requests.get(url, headers=headers, stream=True, timeout=10)
        if response.status_code == 200:
            with open(filepath, 'wb') as f:
                for chunk in response.iter_content(1024):
                    f.write(chunk)
            # print(f"  Downloaded: {filename}")
            return True
        elif response.status_code == 404:
            # print(f"  Missing (404): {filename}")
            return False
        else:
            print(f"  Failed: {filename} (Status {response.status_code})")
            return False
    except Exception as e:
        print(f"  Error downloading {filename}: {e}")
        return False

def main():
    players_path = 'scripts/scraping/all_players.json'
    base_path = 'public/assets/images/players'
    
    if not os.path.exists(players_path):
        print(f"Error: {players_path} not found.")
        return

    with open(players_path, 'r', encoding='utf-8') as f:
        all_players_data = json.load(f)

    # URL template for player images
    # https://images.fotmob.com/image_resources/playerimages/{id}.png
    player_url_template = "https://images.fotmob.com/image_resources/playerimages/{id}.png"

    total_leagues = len(all_players_data)
    print(f"Starting player photo download for {total_leagues} leagues...")

    for i, (league_id, teams) in enumerate(all_players_data.items()):
        print(f"Processing League {i+1}/{total_leagues}: {league_id}")
        
        for team_id, team_data in teams.items():
            team_name = team_data['team_name']
            players = team_data['players']
            
            sanitized_team_name = sanitize_filename(team_name)
            
            # Create team folder: public/assets/images/players/{league_id}/{TeamName}_{TeamID}/
            team_folder = os.path.join(base_path, league_id, f"{sanitized_team_name}_{team_id}")
            
            # print(f"  Checking {team_name} ({len(players)} players)...")
            
            download_count = 0
            missing_count = 0
            
            for player in players:
                player_id = player['id']
                player_name = player['name']
                
                sanitized_player_name = sanitize_filename(player_name)
                filename = f"{sanitized_player_name}_{player_id}.png"
                url = player_url_template.format(id=player_id)
                
                if download_image(url, team_folder, filename):
                    download_count += 1
                else:
                    missing_count += 1
                
                # Sleep a tiny bit every few requests or rely on connection overhead?
                # Let's be safe.
                # time.sleep(0.01) 
            
            print(f"  {team_name}: {download_count} new, {missing_count} missing/skipped.")

    print("\nAll player photos process completed.")

if __name__ == "__main__":
    main()
