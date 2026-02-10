import json

# Try different encodings
encodings = ['utf-8', 'latin-1', 'utf-16']

data = None
for enc in encodings:
    try:
        with open('scripts/scraping/debug_league.json', 'r', encoding=enc) as f:
            data = json.load(f)
        print(f"Successfully loaded with {enc}")
        break
    except Exception as e:
        print(f"Failed with {enc}: {e}")

if data:
    def print_structure(d, indent=0, max_depth=3):
        if indent > max_depth:
            return
        if isinstance(d, dict):
            for k, v in d.items():
                print('  ' * indent + str(k))
                print_structure(v, indent + 1, max_depth)
        elif isinstance(d, list):
            print('  ' * indent + f"[List of {len(d)} items]")
            if len(d) > 0:
                print_structure(d[0], indent + 1, max_depth)

    print_structure(data)
