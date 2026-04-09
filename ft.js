const fs = require('fs');
const allTeams = JSON.parse(fs.readFileSync('./scripts/scraping/all_teams.json', 'utf8'));
const allKeys = Object.values(allTeams).flat();

function normalizeTeamName(name) {
    if (!name) return '';
    return name
        .toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove accents FIRST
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

const normalizedApiKeys = allKeys.map(t => ({ key: t.id, norm: normalizeTeamName(t.name), og: t.name }));

function match(target) {
    const targetNorm = normalizeTeamName(target);
    let exact = normalizedApiKeys.find(k => k.norm === targetNorm);
    if (exact) return `${target} -> EXACT -> ${exact.og} (${exact.key})`;
    
    let starts = normalizedApiKeys.find(k => (k.norm.length >= 2 && targetNorm.startsWith(k.norm)) || (targetNorm.length >= 2 && k.norm.startsWith(targetNorm)));
    if (starts) return `${target} -> STARTS -> ${starts.og} (${starts.key})`;

    let includes = normalizedApiKeys.filter(k => (k.norm.length > 3 && targetNorm.includes(k.norm)) || (targetNorm.length > 3 && k.norm.includes(targetNorm)));
    if (includes.length === 1) return `${target} -> INCLUDES -> ${includes[0].og} (${includes[0].key})`;
    
    return `${target} -> NO MATCH! [${targetNorm}] vs ...`;
}

const targets = [
    "Preußen Münster", "Karlsruher SC", "Magdeburg", "Nürnberg", "Schalke 04",
    "Atlético Mineiro", "Athletico Paranaense", "RB Bragantino", "Borussia M'gladbach",
    "Eintracht Frankfurt", "Bodø / Glimt", "Brann", "Bryne", "Fredrikstad", "HamKam", "Haugesund",
    "Chapecoense"
];

console.log(targets.map(match).join('\n'));
