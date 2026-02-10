import os
import json
import requests
import time

def download_image(url, folder, filename):
    if not os.path.exists(folder):
        os.makedirs(folder)
    
    filepath = os.path.join(folder, filename)
    if os.path.exists(filepath):
        print(f"Skipping {filename}, already exists.")
        return

    try:
        response = requests.get(url, stream=True, timeout=10)
        if response.status_code == 200:
            with open(filepath, 'wb') as f:
                for chunk in response.iter_content(1024):
                    f.write(chunk)
            print(f"Downloaded {filename}")
        else:
            print(f"Failed to download {url}: Status {response.status_code}")
    except Exception as e:
        print(f"Error downloading {url}: {e}")

def main():
    mapping_path = os.path.join(os.path.dirname(__file__), 'league_mapping.json')
    with open(mapping_path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    base_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../public/assets/images'))
    
    league_url_template = "https://images.fotmob.com/image_resources/logo/leaguelogo/{id}.png"
    country_url_template = "https://images.fotmob.com/image_resources/logo/teamlogo/{code}.png"

    for league in data['leagues']:
        # Download League Logo
        league_url = league_url_template.format(id=league['fotmob_id'])
        league_filename = f"{league['id']}.png"
        download_image(league_url, os.path.join(base_path, 'leagues'), league_filename)
        
        # Download Country Flag
        country_url = country_url_template.format(code=league['country_code'])
        country_filename = f"{league['country_code']}.png"
        download_image(country_url, os.path.join(base_path, 'countries'), country_filename)
        
        time.sleep(0.5) # Be nice to the CDN

if __name__ == "__main__":
    main()
