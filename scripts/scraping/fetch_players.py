import json
import requests
import time
import os
import re

from fotmob_api import build_api_url, write_json_mapping

def sanitize_filename(name):
    name = re.sub(r'[^\w\s-]', '', name)
    name = re.sub(r'[\s]+', '_', name).strip('_')
    return name

def fetch_players():
    # Load all teams
    teams_path = 'scripts/scraping/all_teams.json'
    if not os.path.exists(teams_path):
        print(f"Error: {teams_path} not found.")
        return

    with open(teams_path, 'r', encoding='utf-8') as f:
        teams_data = json.load(f)

    all_players = {}
    
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }

    # Helper recursive function to find player objects in nested structures
    def extract_players_from_structure(data):
        players = []
        if isinstance(data, list):
            for item in data:
                players.extend(extract_players_from_data(item))
        elif isinstance(data, dict):
            players.extend(extract_players_from_data(data))
        return players

    def extract_players_from_data(data):
        if not isinstance(data, (dict, list)):
            return []
        
        found_players = []
        
        # Check if this dict looks like a player (has id and name, usually inside 'members' list)
        if isinstance(data, dict):
            # Known structure: 'members' list inside a group dict
            if 'members' in data and isinstance(data['members'], list):
                for member in data['members']:
                    if 'id' in member and 'name' in member:
                        found_players.append({
                            'id': member['id'],
                            'name': member['name']
                        })
            
            # Recurse into all values
            for key, value in data.items():
                if isinstance(value, (dict, list)):
                    found_players.extend(extract_players_from_structure(value))
        
        elif isinstance(data, list):
            for item in data:
                found_players.extend(extract_players_from_structure(item))
                
        return found_players

    total_leagues = len(teams_data)
    
    for i, (league_id, teams) in enumerate(teams_data.items()):
        print(f"Processing League {i+1}/{total_leagues}: {league_id}")
        
        all_players[league_id] = {}
        
        for team in teams:
            team_id = team['id']
            team_name = team['name']
            print(f"  Fetching players for {team_name} ({team_id})...")
            
            url = build_api_url("teams", id=team_id, tab="squad")
            
            try:
                response = requests.get(url, headers=headers)
                
                if response.status_code == 200:
                    data = response.json()
                    
                    # We specifically look into the 'squad' key
                    squad_data = data.get('squad', [])
                    
                    players = extract_players_from_structure(squad_data)
                    
                    # Deduplicate players by ID
                    unique_players = []
                    seen_ids = set()
                    for p in players:
                        if p['id'] not in seen_ids:
                            unique_players.append(p)
                            seen_ids.add(p['id'])
                    
                    if unique_players:
                        all_players[league_id][str(team_id)] = {
                            'team_name': team_name,
                            'players': unique_players
                        }
                        print(f"    Found {len(unique_players)} players.")
                    else:
                        print(f"    Warning: No players found for {team_name}.")
                        
                else:
                    print(f"    Failed to fetch {team_name}: Status {response.status_code}")
                    
            except Exception as e:
                print(f"    Error processing {team_name}: {e}")
            
            # Sleep to strictly respect rate limits
            time.sleep(0.8) 
            
    # Save the massive player list
    output_path = 'scripts/scraping/all_players.json'
    if write_json_mapping(output_path, all_players, require_non_empty=True):
        print(f"\nPlayer extraction complete. Saved to {output_path}")

if __name__ == "__main__":
    fetch_players()
