import requests
import json

headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
}

# Real Madrid ID: 8633 with tab=squad
url = "https://www.fotmob.com/api/teams?id=8633&tab=squad"

print(f"Fetching {url}...")
try:
    response = requests.get(url, headers=headers)
    print(f"Status: {response.status_code}")
    data = response.json()
    
    # Save for inspection
    with open('scripts/scraping/debug_squad_api.json', 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=4)
        
    print("Top level keys:", data.keys())
    
    if 'squad' in data:
        print("Found 'squad' key with content!")
        # It's usually a list of groups (Goalkeepers, Defenders, etc.)
        for group in data['squad']:
            if isinstance(group, list): # specific format check
                print("Squad matches list format")
            elif isinstance(group, dict):
                 print(f"Group: {group.get('title', 'Unknown')}")
                 if 'members' in group:
                     print(f"  First member: {group['members'][0]['name']} (ID: {group['members'][0]['id']})")
    else:
        print("'squad' key NOT found in response.")
        
except Exception as e:
    print(f"Error: {e}")
