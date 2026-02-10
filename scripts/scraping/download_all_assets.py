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
            print(f"  Downloaded: {filename}")
            return True
        else:
            print(f"  Failed: {filename} (Status {response.status_code})")
            return False
    except Exception as e:
        print(f"  Error downloading {filename}: {e}")
        return False

def main():
    mapping_path = 'scripts/scraping/league_mapping.json'
    teams_path = 'scripts/scraping/all_teams.json'
    base_path = 'public/assets/images'
    
    with open(mapping_path, 'r', encoding='utf-8') as f:
        leagues_data = json.load(f)
    
    with open(teams_path, 'r', encoding='utf-8') as f:
        teams_data = json.load(f)

    # 1. Download League Logos
    print("--- Downloading League Logos ---")
    league_url_template = "https://images.fotmob.com/image_resources/logo/leaguelogo/{id}.png"
    for league in leagues_data['leagues']:
        url = league_url_template.format(id=league['fotmob_id'])
        filename = f"{league['id']}.png"
        download_image(url, os.path.join(base_path, 'leagues'), filename)
    
    # 2. Download Country Flags
    print("\n--- Downloading Country Flags ---")
    country_url_template = "https://images.fotmob.com/image_resources/logo/teamlogo/{code}.png"
    for league in leagues_data['leagues']:
        url = country_url_template.format(code=league['country_code'])
        filename = f"{league['country_code']}.png"
        download_image(url, os.path.join(base_path, 'countries'), filename)

    # 3. Download Team Crests (New Hierarchical Structure)
    print("\n--- Downloading Team Crests ---")
    team_url_template = "https://images.fotmob.com/image_resources/logo/teamlogo/{id}.png"
    total_leagues = len(teams_data)
    for i, (league_internal_id, teams) in enumerate(teams_data.items()):
        print(f"Processing league {i+1}/{total_leagues}: {league_internal_id}")
        league_dir = os.path.join(base_path, 'teams', league_internal_id)
        count = 0
        for team in teams:
            url = team_url_template.format(id=team['id'])
            sanitized_name = sanitize_filename(team['name'])
            filename = f"{sanitized_name}_{team['id']}.png"
            if download_image(url, league_dir, filename):
                count += 1
                time.sleep(0.05)
        print(f"  Finished {league_internal_id}. Downloaded {count} new crests.")

    print("\nAll assets process completed.")

if __name__ == "__main__":
    main()
