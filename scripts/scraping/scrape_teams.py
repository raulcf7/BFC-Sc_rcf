import os
import json
import requests
import time
from bs4 import BeautifulSoup

HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
}

def download_image(url, folder, filename):
    if not os.path.exists(folder):
        os.makedirs(folder)
    
    filepath = os.path.join(folder, filename)
    
    try:
        response = requests.get(url, stream=True, timeout=10, headers=HEADERS)
        if response.status_code == 200:
            with open(filepath, 'wb') as f:
                for chunk in response.iter_content(1024):
                    f.write(chunk)
            print(f"Downloaded {filename}")
            return True
        else:
            print(f"Failed to download {url}: Status {response.status_code}")
            return False
    except Exception as e:
        print(f"Error downloading {url}: {e}")
        return False

def get_teams_from_league(league_id):
    url = f"https://www.fotmob.com/leagues/{league_id}/overview"
    try:
        response = requests.get(url, headers=HEADERS)
        if response.status_code == 200:
            # Fotmob often puts data in a JSON in the script tag
            soup = BeautifulSoup(response.text, 'html.parser')
            script = soup.find('script', id='__NEXT_DATA__')
            if script:
                data = json.loads(script.string)
                # This structure is complex and changes, but let's try to find teams
                # Usually in props.pageProps.initialData.tableData[0].table.all
                try:
                    table = data['props']['pageProps']['initialData']['tableData'][0]['table']['all']
                    teams = []
                    for row in table:
                        teams.append({
                            'id': row['id'],
                            'name': row['name']
                        })
                    return teams
                except KeyError:
                    print("Could not find table data in JSON")
            else:
                print("Could not find __NEXT_DATA__ script")
        else:
            print(f"Failed to fetch league page {url}: Status {response.status_code}")
    except Exception as e:
        print(f"Error fetching teams: {e}")
    return []

def main():
    mapping_path = os.path.join(os.path.dirname(__file__), 'league_mapping.json')
    with open(mapping_path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    base_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../public/assets/images'))
    
    # 1. Retry Norway Logo explicitly
    print("Retrying Norway Logo...")
    download_image("https://images.fotmob.com/image_resources/logo/leaguelogo/103.png", os.path.join(base_path, 'leagues'), "nor-1.png")

    # 2. Iterate through all leagues
    for league in data['leagues']:
        print(f"\n--- Processing {league['name']} (ID: {league['fotmob_id']}) ---")
        teams = get_teams_from_league(league['fotmob_id'])
        if teams:
            print(f"Found {len(teams)} teams.")
            for team in teams:
                team_url = f"https://images.fotmob.com/image_resources/logo/teamlogo/{team['id']}.png"
                team_filename = f"{team['id']}.png"
                download_image(team_url, os.path.join(base_path, 'teams'), team_filename)
                time.sleep(0.1) # Faster but careful
        else:
            print(f"No teams found for {league['name']}.")
        
        time.sleep(0.5)

if __name__ == "__main__":
    main()
