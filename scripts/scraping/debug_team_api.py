import requests
import json

headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
}

# Real Madrid ID: 8633
url = "https://www.fotmob.com/api/teams?id=8633"

print(f"Fetching {url}...")
try:
    response = requests.get(url, headers=headers)
    print(f"Status: {response.status_code}")
    data = response.json()
    
    # Save for inspection
    with open('scripts/scraping/debug_team_api.json', 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=4)
        
    # print keys
    print("Top level keys:", data.keys())
    
    if 'squad' in data:
        print("Found 'squad' key!")
        # Print first item in squad to see structure
        if len(data['squad']) > 0:
            print("Sample squad item:", json.dumps(data['squad'][0], indent=2))
    else:
        print("'squad' key NOT found.")
        
except Exception as e:
    print(f"Error: {e}")
