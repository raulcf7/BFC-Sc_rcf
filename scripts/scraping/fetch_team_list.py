import json
import requests
import time
import os

from fotmob_api import build_api_url, write_json_mapping

def extract_teams_from_data(data):
    """Recursively search for the 'table' -> 'all' structure in the JSON response."""
    teams = []
    
    if isinstance(data, list):
        for item in data:
            teams.extend(extract_teams_from_data(item))
    elif isinstance(data, dict):
        # Case 1: 'table' -> 'all' directly
        if 'table' in data and isinstance(data['table'], dict) and 'all' in data['table']:
            for team in data['table']['all']:
                teams.append({
                    'id': team['id'],
                    'name': team['name']
                })
        # Case 2: 'data' -> 'table' -> 'all'
        elif 'data' in data:
            teams.extend(extract_teams_from_data(data['data']))
        # Case 3: 'tables' (plural)
        elif 'tables' in data:
            teams.extend(extract_teams_from_data(data['tables']))
        # Case 4: Dig deeper into any dictionary keys
        else:
            for key, value in data.items():
                if isinstance(value, (dict, list)):
                    teams.extend(extract_teams_from_data(value))
    
    return teams

def fetch_teams():
    with open('scripts/scraping/league_mapping.json', 'r') as f:
        mapping_data = json.load(f)
    
    leagues = mapping_data['leagues']
    all_teams = {}
    
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }

    for league in leagues:
        league_id = league['fotmob_id']
        league_name = league['name']
        internal_id = league['id']
        print(f"Fetching teams for {league_name} ({internal_id})...")
        
        url = build_api_url("tltable", leagueId=league_id)
        
        try:
            response = requests.get(url, headers=headers)
            response.raise_for_status()
            data = response.json()
            
            teams = extract_teams_from_data(data)
            
            # Deduplicate teams by ID
            unique_teams = []
            seen_ids = set()
            for team in teams:
                if team['id'] not in seen_ids:
                    unique_teams.append(team)
                    seen_ids.add(team['id'])
            
            if unique_teams:
                all_teams[internal_id] = unique_teams
                print(f"  Successfully found {len(unique_teams)} teams.")
            else:
                print(f"  Warning: No teams found for {league_name}.")
                
        except Exception as e:
            print(f"  Error fetching {league_name}: {e}")
        
        time.sleep(1)

    output_path = 'scripts/scraping/all_teams.json'
    if write_json_mapping(output_path, all_teams, require_non_empty=True):
        print(f"\nSaved {len(all_teams)} leagues to {output_path}")

if __name__ == "__main__":
    fetch_teams()
