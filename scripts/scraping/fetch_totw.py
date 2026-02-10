import requests
import json

headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
}

def get_totw(league_id, season="2025/2026"):
    # 1. Get rounds
    rounds_url = f"https://www.fotmob.com/api/data/team-of-the-week/rounds?leagueId={league_id}&season={season}"
    print(f"Fetching rounds from: {rounds_url}")
    rounds_resp = requests.get(rounds_url, headers=headers)
    if rounds_resp.status_code != 200:
        print(f"Failed to fetch rounds: {rounds_resp.status_code}")
        return None
    
    rounds_data = rounds_resp.json()
    print(f"Rounds data: {json.dumps(rounds_data, indent=2)}")
    
    if isinstance(rounds_data, list):
        rounds = rounds_data
    elif isinstance(rounds_data, dict):
        rounds = rounds_data.get('rounds', [])
    else:
        rounds = []

    if not rounds:
        print("No rounds found")
        return None
    
    latest_round = rounds[-1]
    round_id = latest_round.get('roundId') if isinstance(latest_round, dict) else latest_round
    print(f"Latest round ID: {round_id}")
    
    # 2. Get team data
    team_url = f"https://www.fotmob.com/api/data/team-of-the-week/team?leagueId={league_id}&roundId={round_id}&season={season}"
    print(f"Fetching TOTW from: {team_url}")
    team_resp = requests.get(team_url, headers=headers)
    if team_resp.status_code != 200:
        print(f"Failed to fetch team: {team_resp.status_code}")
        return None
    
    totw_data = team_resp.json()
    return totw_data

# Test for LaLiga
laliga_id = 87
totw = get_totw(laliga_id)
if totw:
    with open('scripts/scraping/data/totw_laliga.json', 'w', encoding='utf-8') as f:
        json.dump(totw, f, indent=4)
    print("Saved TOTW data to scripts/scraping/data/totw_laliga.json")
    # Print first player to verify
    if isinstance(totw, list) and len(totw) > 0:
        print("Sample player:")
        print(json.dumps(totw[0], indent=2))
    elif isinstance(totw, dict):
        print("Data is a dict, keys:", totw.keys())
