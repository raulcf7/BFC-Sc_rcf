import fs from 'fs';
import path from 'path';
import { normalizeTeamName } from './utils';

const DATA_ROOT = path.join(process.cwd(), 'scripts', 'scraping', 'data');

export async function getLeagueStandings(leagueId: string) {
    try {
        const filePath = path.join(DATA_ROOT, 'all_standings.json');
        if (!fs.existsSync(filePath)) return null;
        const data = fs.readFileSync(filePath, 'utf-8');
        const allStandings = JSON.parse(data);
        return allStandings[leagueId] || null;
    } catch (error) {
        console.error(`Error loading standings for ${leagueId}:`, error);
        return null;
    }
}

export async function getTeamDetails(teamId: string, leagueId: string) {
    try {
        const filePath = path.join(DATA_ROOT, 'teams', leagueId, `${teamId}.json`);
        if (!fs.existsSync(filePath)) return null;
        const data = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(data);

        // Attach colors from league stats if missing in the team JSON
        if (!parsed.teamColors || parsed.teamColors.lightMode === '#000000') {
            const stats = await getLeagueStats(leagueId);
            const idKey = parseInt(teamId);
            if (stats?.teamColorMapping?.[idKey]) {
                parsed.teamColors = stats.teamColorMapping[idKey];
            }
        }

        // Debug logging
        console.log('Server: Team ID:', teamId);
        console.log('Server: teamColors found:', !!parsed.teamColors);

        return parsed;
    } catch (error) {
        console.error(`Error loading team details for ${teamId}:`, error);
        return null;
    }
}

export async function getPlayerStats(playerId: string) {
    try {
        const folder = playerId.toString().substring(0, 2);
        const filePath = path.join(DATA_ROOT, 'players', folder, `${playerId}.json`);
        if (!fs.existsSync(filePath)) return null;
        const data = fs.readFileSync(filePath, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        console.error(`Error loading player stats for ${playerId}:`, error);
        return null;
    }
}

export async function getAllTeams() {
    const teamsPath = path.join(process.cwd(), 'scripts/scraping/all_teams.json');
    if (!fs.existsSync(teamsPath)) return {};
    const data = fs.readFileSync(teamsPath, 'utf8');
    return JSON.parse(data);
}

export async function getGlobalTeamColors() {
    const colorsPath = path.join(DATA_ROOT, 'team_colors.json');
    if (!fs.existsSync(colorsPath)) return {};
    const data = fs.readFileSync(colorsPath, 'utf8');
    return JSON.parse(data);
}

export async function getLeaguePlayers(leagueId: string) {
    const playersPath = path.join(process.cwd(), 'scripts/scraping/all_players.json');
    if (!fs.existsSync(playersPath)) return [];

    const data = JSON.parse(fs.readFileSync(playersPath, 'utf8'));
    const leagueTeams = data[leagueId] || {};

    const players: any[] = [];
    Object.values(leagueTeams).forEach((team: any) => {
        team.players.forEach((p: any) => {
            players.push({
                ...p,
                teamName: team.team_name,
                teamId: team.team_id
            });
        });
    });

    return players;
}

export async function getLeagueTOTWRounds(leagueId: string) {
    try {
        const filePath = path.join(DATA_ROOT, 'leagues', 'league_totw', `${leagueId}_totw`, 'rounds.json');
        if (!fs.existsSync(filePath)) return [];
        const data = fs.readFileSync(filePath, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        console.error(`Error loading TOTW rounds for ${leagueId}:`, error);
        return [];
    }
}

export async function getLeagueTOTW(leagueId: string, roundId?: string | number) {
    try {
        if (!roundId) {
            // Load the latest round from the directory
            const roundsFilePath = path.join(DATA_ROOT, 'leagues', 'league_totw', `${leagueId}_totw`, 'rounds.json');
            if (!fs.existsSync(roundsFilePath)) return null;

            const roundsData = fs.readFileSync(roundsFilePath, 'utf-8');
            const rounds = JSON.parse(roundsData);

            if (!rounds || rounds.length === 0) return null;

            // Rounds are ordered newest-first, so pick the first one
            const latestRound = rounds[0];
            const latestRoundId = latestRound.roundId || latestRound;

            const filePath = path.join(DATA_ROOT, 'leagues', 'league_totw', `${leagueId}_totw`, `round_${latestRoundId}.json`);
            if (!fs.existsSync(filePath)) return null;
            const data = fs.readFileSync(filePath, 'utf-8');
            return JSON.parse(data);
        } else {
            const filePath = path.join(DATA_ROOT, 'leagues', 'league_totw', `${leagueId}_totw`, `round_${roundId}.json`);
            if (!fs.existsSync(filePath)) return null;
            const data = fs.readFileSync(filePath, 'utf-8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error(`Error loading TOTW for ${leagueId} round ${roundId}:`, error);
        return null;
    }
}
export async function getLeagueStats(leagueId: string) {
    try {
        const statsFilePath = path.join(DATA_ROOT, 'leagues', 'league_stats', `${leagueId}.json`);
        if (!fs.existsSync(statsFilePath)) return null;
        const statsData = JSON.parse(fs.readFileSync(statsFilePath, 'utf-8'));

        // Load canonical mappings
        const teamsPath = path.join(process.cwd(), 'scripts/scraping/all_teams.json');
        const playersPath = path.join(process.cwd(), 'scripts/scraping/all_players.json');

        let teamMapping: Record<number, string> = {};
        let playerMapping: Record<number, { name: string, teamName: string, teamId: number }> = {};
        let teamColorMapping: Record<number, any> = {};

        if (fs.existsSync(teamsPath)) {
            const allTeams = JSON.parse(fs.readFileSync(teamsPath, 'utf8'));
            const leagueTeams = allTeams[leagueId] || [];
            leagueTeams.forEach((t: any) => {
                teamMapping[t.id] = t.name;
            });
        }

        if (fs.existsSync(playersPath)) {
            const allPlayers = JSON.parse(fs.readFileSync(playersPath, 'utf8'));
            const leaguePlayersByTeam = allPlayers[leagueId] || {};
            Object.keys(leaguePlayersByTeam).forEach(teamId => {
                const team = leaguePlayersByTeam[teamId];
                team.players.forEach((p: any) => {
                    playerMapping[p.id] = {
                        name: p.name,
                        teamName: team.team_name,
                        teamId: parseInt(teamId)
                    };
                });
            });
        }

        // Extract team colors from statsData (players or teams topThree/participant)
        const extractColors = (stats: any[]) => {
            if (!stats) return;
            stats.forEach((cat: any) => {
                if (cat.topThree) {
                    cat.topThree.forEach((p: any) => {
                        if (p.teamId && p.teamColors) {
                            teamColorMapping[p.teamId] = p.teamColors;
                        }
                    });
                }
                if (cat.participant && cat.participant.teamId && cat.participant.teamColors) {
                    teamColorMapping[cat.participant.teamId] = cat.participant.teamColors;
                }
            });
        };

        if (statsData.players) extractColors(statsData.players);
        if (statsData.teams) extractColors(statsData.teams);

        return {
            stats: statsData,
            teamMapping,
            playerMapping,
            teamColorMapping
        };
    } catch (error) {
        console.error(`Error loading league stats for ${leagueId}:`, error);
        return null;
    }
}

// League ID to EventingData folder name mapping
const LEAGUE_EVENTING_MAP: Record<string, string> = {
    'eng-1': 'Premier_League',
    'eng-2': 'EFL_Championship',
    'esp-1': 'LaLiga_EA_Sports',
    'ger-1': 'Bundesliga',
    'ger-2': '2__Bundesliga',
    'ita-1': 'Serie_A',
    'fra-1': 'Ligue_1',
    'fra-2': 'Ligue_2_BKT',
    'ned-1': 'Eredivisie',
    'por-1': 'Primeira_Liga',
    'sco-1': 'Scottish_Premiership',
    'tur-1': 'Süper_Lig',
    'bel-1': 'Jupiler_Pro_League',
    'rus-1': 'Russian_Premier_Liga',
    'den-1': '3F_Superliga',
    'sui-1': 'Suisse_Super_League',
    'gre-1': 'Super_League',
    'swe-1': 'Allsvenskan',
    'nor-1': 'Eliteserien',
    'bra-1': 'Brasileirão_Série_A',
    'arg-1': 'Liga_Profesional',
    'usa-1': 'MLS',
    'kor-1': 'K_League_1',
    'jpn-1': 'J1_League',
};

export async function getTeamStyleKpis(leagueId: string) {
    try {
        const leagueFolder = LEAGUE_EVENTING_MAP[leagueId];
        if (!leagueFolder) return null;

        const kpiDir = path.join(DATA_ROOT, 'team_style_kpis');
        if (!fs.existsSync(kpiDir)) return null;

        // Try current season first (2025-2026), then fallback
        const seasons = ['2025-2026', '2024-2025'];
        for (const season of seasons) {
            const filePath = path.join(kpiDir, `${leagueFolder}_${season}.json`);
            if (fs.existsSync(filePath)) {
                const data = fs.readFileSync(filePath, 'utf-8');
                return JSON.parse(data);
            }
        }
        return null;
    } catch (error) {
        console.error(`Error loading team style KPIs for ${leagueId}:`, error);
        return null;
    }
}

// Reverse mapping from folder name to league ID for display
const EVENTING_LEAGUE_DISPLAY: Record<string, string> = Object.fromEntries(
    Object.entries(LEAGUE_EVENTING_MAP).map(([id, folder]) => [folder, id])
);

export async function getAllTeamStyleKpis() {
    try {
        const kpiDir = path.join(DATA_ROOT, 'team_style_kpis');
        if (!fs.existsSync(kpiDir)) return null;

        const files = fs.readdirSync(kpiDir).filter(f => f.endsWith('.json'));

        // Group by league folder, prefer 2025-2026 over 2024-2025
        const leagueFiles: Record<string, string> = {};
        for (const file of files) {
            // Extract league name: everything before the last _YYYY-YYYY.json
            const match = file.match(/^(.+)_(20\d{2}-20\d{2})\.json$/);
            if (!match) continue;
            const [, leagueFolder, season] = match;
            if (!leagueFiles[leagueFolder] || season > (leagueFiles[leagueFolder].match(/(\d{4}-\d{4})/)?.[1] || '')) {
                leagueFiles[leagueFolder] = file;
            }
        }

        // Load all API teams to get IDs
        const allTeamsData = await getAllTeams();
        const REVERSE_LEAGUE_MAP = Object.fromEntries(Object.entries(LEAGUE_EVENTING_MAP).map(([k, v]) => [v, k]));

        // Merge all teams from all leagues
        const allTeams: Record<string, any> = {};
        for (const [leagueFolder, fileName] of Object.entries(leagueFiles)) {
            const filePath = path.join(kpiDir, fileName);
            const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            const leagueDisplayName = leagueFolder.replace(/_/g, ' ');

            const leagueId = REVERSE_LEAGUE_MAP[leagueFolder];
            const leagueTeamsApi = leagueId ? (allTeamsData[leagueId] || []) : [];
            const normalizedApiKeys = leagueTeamsApi.map((t: any) => ({ key: t.id, norm: normalizeTeamName(t.name) }));

            if (data.teams) {
                for (const [teamName, kpis] of Object.entries(data.teams)) {
                    // Try to map to the API ID
                    const targetNorm = normalizeTeamName(teamName);
                    let matchedId = null;
                    
                    const exactNorm = normalizedApiKeys.find((k: any) => k.norm === targetNorm);
                    if (exactNorm) {
                        matchedId = exactNorm.key;
                    } else {
                        const startsWithKey = normalizedApiKeys.find((k: any) => 
                            (k.norm.length >= 2 && targetNorm.startsWith(k.norm)) || 
                            (targetNorm.length >= 2 && k.norm.startsWith(targetNorm))
                        );
                        if (startsWithKey) {
                            matchedId = startsWithKey.key;
                        } else {
                            const containedKeys = normalizedApiKeys.filter((k: any) => 
                                (k.norm.length > 3 && targetNorm.includes(k.norm)) || 
                                (targetNorm.length > 3 && k.norm.includes(targetNorm))
                            );
                            if (containedKeys.length === 1) {
                                matchedId = containedKeys[0].key;
                            }
                        }
                    }

                    const key = `${teamName}|||${leagueDisplayName}`;
                    allTeams[key] = { ...(kpis as any), _league: leagueDisplayName, _id: matchedId };
                }
            }
        }

        return { teams: allTeams };
    } catch (error) {
        console.error('Error loading all team style KPIs:', error);
        return null;
    }
}
