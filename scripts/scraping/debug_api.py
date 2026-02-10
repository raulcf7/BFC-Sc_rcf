import requests

headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
}

url = "https://www.fotmob.com/api/tltable?leagueId=87"
response = requests.get(url, headers=headers)
print(f"Status: {response.status_code}")
print(f"Content Type: {response.headers.get('Content-Type')}")
print("First 500 chars of text:")
print(response.text[:500])
