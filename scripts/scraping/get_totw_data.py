import requests
import json

headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
}

# LaLiga ID is 87
url = "https://www.fotmob.com/api/leagues?id=87"
response = requests.get(url, headers=headers)

if response.status_code == 200:
    data = response.json()
    with open('scripts/scraping/debug_league_clean.json', 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=4)
    print("Saved clean JSON to scripts/scraping/debug_league_clean.json")
    
    # Check for TOTW
    overview = data.get('overview', {})
    totw = overview.get('totw')
    if totw:
        print("TOTW found in overview!")
        print(json.dumps(totw, indent=2)[:500])
    else:
        # Check other places
        for tab in data.get('tabs', []):
            print(f"Tab: {tab}")
else:
    print(f"Failed to fetch: {response.status_code}")
