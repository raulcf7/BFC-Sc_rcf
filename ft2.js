const fs = require('fs');

async function run() {
    const res = await fetch(`https://pub.fotmob.com/searchapi/suggest?term=Gimnasia%20LP&lang=en`);
    const data = await res.json();
    const id = data?.teamSuggest?.[0]?.options?.[0]?.payload?.id;

    if (!id) {
        console.log("Gimnasia ID not found");
        return;
    }
    
    const allTeams = JSON.parse(fs.readFileSync('./scripts/scraping/all_teams.json', 'utf8'));

    // Inject St. Truiden
    allTeams['bel-1'].push({ id: 9997, name: "Sint-Truiden" });

    // Inject Volos NFC
    allTeams['gre-1'].push({ id: 885256, name: "Volos NFC" });

    // Inject Gimnasia
    allTeams['arg-1'].push({ id: parseInt(id), name: "Gimnasia La Plata" });

    fs.writeFileSync('./scripts/scraping/all_teams.json', JSON.stringify(allTeams, null, 4));
    console.log("Injected final 3 teams with IDs: 9997, 885256, " + id);
}

run();
