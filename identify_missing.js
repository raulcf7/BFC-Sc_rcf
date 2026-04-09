const fs = require('fs');
const path = require('path');

const LEAGUE_EVENTING_MAP = {
    'eng-1': 'Premier_League', 'eng-2': 'EFL_Championship', 'esp-1': 'LaLiga_EA_Sports',
    'ger-1': 'Bundesliga', 'ger-2': '2__Bundesliga', 'ita-1': 'Serie_A', 
    'fra-1': 'Ligue_1', 'fra-2': 'Ligue_2_BKT', 'ned-1': 'Eredivisie',
    'por-1': 'Primeira_Liga', 'sco-1': 'Scottish_Premiership', 'tur-1': 'Süper_Lig',
    'bel-1': 'Jupiler_Pro_League', 'rus-1': 'Russian_Premier_Liga', 'den-1': '3F_Superliga',
    'sui-1': 'Suisse_Super_League', 'gre-1': 'Super_League', 'swe-1': 'Allsvenskan',
    'nor-1': 'Eliteserien', 'bra-1': 'Brasileirão_Série_A', 'arg-1': 'Liga_Profesional',
    'usa-1': 'MLS', 'kor-1': 'K_League_1', 'jpn-1': 'J1_League'
};

function normalizeTeamName(name) {
    if (!name) return '';
    return name
        .toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove accents
        .replace(/ß/g, 'ss') 
        .replace(/\bm'?gladbach\b/g, 'monchengladbach')
        .replace(/\bpreu[ßs]+en\b/g, 'preussen')
        .replace(/\bhamkam\b/g, 'hamarkameratene')
        .replace(/\batletico mineiro\b/g, 'atletico mg')
        .replace(/\b(red bull|rb|atletico|real|sporting|racing|union|borussia|bayern|inter|ac|as|sc|us|sv|vfb|vfl|fsv|tsg|spvgg|ik|aif|ff|bk|if|ifk|bois|fk)\b/g, '')
        .replace(/\b(fc|cf|ud|cd|rc|afc|de|la|the|club|1|af)\b/g, '')
        .replace(/\bmoscow\b/g, 'moskva')
        .replace(/\bolympiakos\b/g, 'olympiacos')
        .replace(/\bdynamo\b/g, 'dinamo')
        .replace(/[^a-z0-9]/g, '');
}

const allTeams = JSON.parse(fs.readFileSync('./scripts/scraping/all_teams.json', 'utf8'));
const kpiDir = './scripts/scraping/data/team_style_kpis';

const missing = [];

for (const [leagueId, folder] of Object.entries(LEAGUE_EVENTING_MAP)) {
    let kpiFile = null;
    for (const season of ['2025-2026', '2024-2025']) {
        const p = path.join(kpiDir, `${folder}_${season}.json`);
        if (fs.existsSync(p)) {
            kpiFile = p;
            break;
        }
    }
    if (!kpiFile) continue;

    const kpiData = JSON.parse(fs.readFileSync(kpiFile, 'utf8'));
    if (!kpiData.teams) continue;

    const apiTeams = allTeams[leagueId] || [];
    const normalizedApiKeys = apiTeams.map(t => ({ key: t.id, norm: normalizeTeamName(t.name) }));

    for (const teamName of Object.keys(kpiData.teams)) {
        const targetNorm = normalizeTeamName(teamName);
        let matchedId = null;

        let exact = normalizedApiKeys.find(k => k.norm === targetNorm);
        if (exact) matchedId = exact.key;
        else {
            let starts = normalizedApiKeys.find(k => (k.norm.length >= 2 && targetNorm.startsWith(k.norm)) || (targetNorm.length >= 2 && k.norm.startsWith(targetNorm)));
            if (starts) matchedId = starts.key;
            else {
                let incl = normalizedApiKeys.filter(k => (k.norm.length > 3 && targetNorm.includes(k.norm)) || (targetNorm.length > 3 && k.norm.includes(targetNorm)));
                if (incl.length === 1) matchedId = incl[0].key;
            }
        }

        if (!matchedId) {
            missing.push({ leagueId, teamName });
        }
    }
}

fs.writeFileSync('missing_teams.json', JSON.stringify(missing, null, 2));
console.log(`Found ${missing.length} missing teams.`);
