const fs = require('fs');

async function run() {
    const missing = JSON.parse(fs.readFileSync('missing_teams.json', 'utf8'));
    const allTeams = JSON.parse(fs.readFileSync('./scripts/scraping/all_teams.json', 'utf8'));

    const manualOverrides = {
        "Internazionale": "Inter",
        "Sint-Truiden": "Sint-Truidense",
        "Union Saint-Gilloise": "Union SG",
        "Panaitolikos": "Panetolikos",
        "Central Córdoba SdE": "Central Cordoba",
        "SJ Earthquakes": "San Jose Earthquakes",
        "Sporting KC": "Sporting Kansas",
        "Jeonbuk Motors": "Jeonbuk Hyundai",
        "Bucheon 1995": "Bucheon FC",
        "Urawa Reds": "Urawa Red Diamonds"
    };

    let patchedCount = 0;

    for (const { leagueId, teamName } of missing) {
        const searchTerm = manualOverrides[teamName] || teamName;
        try {
            const r = await fetch(`https://pub.fotmob.com/searchapi/suggest?term=${encodeURIComponent(searchTerm)}&lang=en`);
            const data = await r.json();
            const teamOpts = data?.teamSuggest?.[0]?.options;
            
            if (teamOpts && teamOpts.length > 0) {
                const id = teamOpts[0].payload?.id;
                console.log(`Matched ${teamName} -> ${teamOpts[0].text} (${id})`);
                
                allTeams[leagueId] = allTeams[leagueId] || [];
                // ONLY add if this exact teamName is missing from our DB
                const exists = allTeams[leagueId].find(t => t.name === teamName);
                if (!exists && id) {
                    allTeams[leagueId].push({ id: parseInt(id), name: teamName });
                    patchedCount++;
                }
            } else {
                console.log(`FAILED to fetch ID for ${teamName}`);
            }
        } catch (e) {
            console.log(`ERROR fetching ${teamName}:`, e.message);
        }
    }

    if (patchedCount > 0) {
        fs.writeFileSync('./scripts/scraping/all_teams.json', JSON.stringify(allTeams, null, 4));
        console.log(`Saved all_teams.json with ${patchedCount} new exact-match mappings!`);
    } else {
        console.log("No new patched teams added.");
    }
}

run();
