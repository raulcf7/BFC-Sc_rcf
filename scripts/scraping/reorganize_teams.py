import os
import json
import shutil
import re

def sanitize_filename(name):
    # Remove characters that aren't alphanumeric, spaces, or underscores
    # Replacement for filesystem safety
    name = re.sub(r'[^\w\s-]', '', name)
    # Replace spaces with underscores
    name = re.sub(r'[\s]+', '_', name).strip('_')
    return name

def reorganize_teams():
    teams_path = 'scripts/scraping/all_teams.json'
    base_path = 'public/assets/images/teams'
    
    if not os.path.exists(teams_path):
        print(f"Error: {teams_path} not found.")
        return

    with open(teams_path, 'r', encoding='utf-8') as f:
        teams_data = json.load(f)

    # First, list all files in the base directory to know what we have before we start moving
    existing_files = [f for f in os.listdir(base_path) if os.path.isfile(os.path.join(base_path, f))]
    
    # Create a mapping of team_id -> team_name and league_id
    team_info = {}
    for league_id, teams in teams_data.items():
        for team in teams:
            team_info[str(team['id'])] = {
                'name': team['name'],
                'league_id': league_id
            }

    print(f"Starting reorganization of teams...")
    
    count_moved = 0
    count_skipped = 0

    for filename in existing_files:
        # Check if filename is like {id}.png
        match = re.match(r'^(\d+)\.png$', filename)
        if match:
            team_id = match.group(1)
            if team_id in team_info:
                info = team_info[team_id]
                league_dir = os.path.join(base_path, info['league_id'])
                
                if not os.path.exists(league_dir):
                    os.makedirs(league_dir)
                
                sanitized_name = sanitize_filename(info['name'])
                new_filename = f"{sanitized_name}_{team_id}.png"
                
                old_path = os.path.join(base_path, filename)
                new_path = os.path.join(league_dir, new_filename)
                
                try:
                    shutil.move(old_path, new_path)
                    count_moved += 1
                except Exception as e:
                    print(f"  Error moving {filename}: {e}")
            else:
                # print(f"  Warning: Team ID {team_id} not found in all_teams.json. Skipping.")
                count_skipped += 1
        else:
            # Not a standard team_id.png file or already moved/different
            pass

    print(f"\nReorganization complete.")
    print(f"  Moved: {count_moved} files.")
    print(f"  Skipped (no mapping or already moved): {count_skipped} files.")

if __name__ == "__main__":
    reorganize_teams()
