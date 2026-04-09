/* eslint-disable @typescript-eslint/no-explicit-any */

import fs from 'fs';
import path from 'path';
import { normalizeTeamName } from './utils';
import {
    getEntityDictionary,
    getLeagueEntity,
    getPrimaryLeagueFolder,
    getTeamEntity,
    getPlayerEntity,
    resolveLeagueId,
    resolveLeagueUid,
    resolvePlayerId,
    resolvePlayerUid,
    resolveSourceTeamUid,
    resolveTeamId,
    resolveTeamUid,
} from './entities';

const DATA_ROOT = path.join(process.cwd(), 'scripts', 'scraping', 'data');
const TEAM_STYLE_ROOT = path.join(DATA_ROOT, 'team_style_kpis');
const FALLBACK_LEAGUE_PROVIDER_FOLDER: Record<string, string> = {
    'eng-1': 'Premier_League',
    'eng-2': 'EFL_Championship',
    'esp-1': 'LaLiga_EA_Sports',
    'ger-1': 'Bundesliga',
    'ger-2': '2__Bundesliga',
    'ita-1': 'Serie_A',
    'fra-1': 'Ligue_1',
    'fra-2': 'Ligue_2',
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

type TeamStyleKpiEntry = {
    matches_analyzed: number;
    direct_speed: number;
    passes_per_sequence: number;
    long_ball_pct: number;
    progressive_pass_pct: number;
    lateral_back_pct: number;
    ppda: number;
    defensive_height: number;
    high_recoveries: number;
    high_recoveries_to_shot: number;
    field_tilt: number;
    xg_per_shot: number;
    xt_total: number;
    attack_lanes: Record<string, number>;
    deep_completions_cross_pct: number;
    deep_completions_open_play_pct: number;
    deep_completions_set_piece_pct: number;
    entity_uid: string;
    team_uid: string;
    league_uid: string | null;
    league_id: string | null;
    league_name: string;
    team_id: number | null;
    team_name: string;
    display_name: string;
    canonical_name: string;
    provider_team_name: string;
    provider_name: string;
};

type TeamStylePayload = {
    league: string;
    season: string;
    generated_at?: string;
    league_uid: string | null;
    league_id: string | null;
    league_name: string;
    provider_name: string;
    entity_dictionary_ready: boolean;
    entity_resolution_mode: 'dictionary' | 'fallback';
    teams: Record<string, TeamStyleKpiEntry>;
};

function readJsonFile<T>(filePath: string, fallback: T): T {
    if (!fs.existsSync(filePath)) return fallback;
    try {
        return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch (error) {
        console.error(`Error reading JSON file ${filePath}:`, error);
        return fallback;
    }
}

function loadAllTeamsData(): Record<string, any[]> {
    const teamsPath = path.join(process.cwd(), 'scripts', 'scraping', 'all_teams.json');
    return readJsonFile<Record<string, any[]>>(teamsPath, {});
}

function loadAllPlayersData(): Record<string, Record<string, any>> {
    const playersPath = path.join(process.cwd(), 'scripts', 'scraping', 'all_players.json');
    return readJsonFile<Record<string, Record<string, any>>>(playersPath, {});
}

function resolveLeagueContext(leagueIdOrUid: string | number | null | undefined) {
    const dictionary = getEntityDictionary();
    const leagueUid = resolveLeagueUid(leagueIdOrUid, dictionary);
    const leagueId = resolveLeagueId(leagueIdOrUid, dictionary);
    const leagueEntity = getLeagueEntity(leagueUid || leagueIdOrUid, dictionary);
    return { dictionary, leagueUid, leagueId, leagueEntity };
}

function resolveTeamContext(teamIdOrUid: string | number | null | undefined, leagueIdOrUid?: string | number | null) {
    const dictionary = getEntityDictionary();
    const teamUid = resolveTeamUid(teamIdOrUid, leagueIdOrUid, dictionary);
    const teamId = resolveTeamId(teamIdOrUid, leagueIdOrUid, dictionary);
    const teamEntity = getTeamEntity(teamUid || teamIdOrUid, leagueIdOrUid, dictionary);
    const leagueUid = teamEntity?.league_uid || resolveLeagueUid(leagueIdOrUid, dictionary);
    const leagueId = (leagueUid && resolveLeagueId(leagueUid, dictionary)) || resolveLeagueId(leagueIdOrUid, dictionary);
    return { dictionary, teamUid, teamId, teamEntity, leagueUid, leagueId };
}

function resolveFallbackTeam(leagueId: string | null, providerTeamName: string) {
    if (!leagueId) return null;

    const leagueTeams = loadAllTeamsData()[leagueId] || [];
    const targetNorm = normalizeTeamName(providerTeamName);
    if (!targetNorm) return null;

    const normalizedCandidates = leagueTeams.map((team: any) => ({
        id: Number(team.id),
        name: String(team.name),
        norm: normalizeTeamName(String(team.name)),
    }));

    const exact = normalizedCandidates.filter((team) => team.norm === targetNorm);
    if (exact.length === 1) return exact[0];

    const startsWith = normalizedCandidates.filter(
        (team) =>
            (team.norm.length >= 2 && targetNorm.startsWith(team.norm)) ||
            (targetNorm.length >= 2 && team.norm.startsWith(targetNorm))
    );
    if (startsWith.length === 1) return startsWith[0];

    const contained = normalizedCandidates.filter(
        (team) =>
            (team.norm.length > 3 && targetNorm.includes(team.norm)) ||
            (targetNorm.length > 3 && team.norm.includes(targetNorm))
    );

    return contained.length === 1 ? contained[0] : null;
}

function getLatestStyleFileForFolder(leagueFolder: string): string | null {
    if (!fs.existsSync(TEAM_STYLE_ROOT)) return null;

    const normalizeFolderName = (value: string) => value.replace(/_/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    const normalizedRequestedFolder = normalizeFolderName(leagueFolder);
    const files = fs
        .readdirSync(TEAM_STYLE_ROOT)
        .filter((fileName) => {
            if (!fileName.endsWith('.json')) return false;
            const match = fileName.match(/^(.+)_(20\d{2}-20\d{2})\.json$/);
            if (!match) return false;
            const candidateFolder = match[1];
            const normalizedCandidateFolder = normalizeFolderName(candidateFolder);
            return candidateFolder === leagueFolder || normalizedCandidateFolder === normalizedRequestedFolder;
        })
        .sort((a, b) => {
            const seasonA = a.match(/(20\d{2}-20\d{2})/)?.[1] || '';
            const seasonB = b.match(/(20\d{2}-20\d{2})/)?.[1] || '';
            return seasonB.localeCompare(seasonA);
        });

    return files[0] ? path.join(TEAM_STYLE_ROOT, files[0]) : null;
}

function formatLeagueDisplayName(rawLeagueName: string, leagueId: string | null) {
    const dictionaryLeague = leagueId ? getLeagueEntity(leagueId, getEntityDictionary()) : null;
    return dictionaryLeague?.display_name || rawLeagueName.replace(/_/g, ' ').trim();
}

function resolveStylePayload(rawPayload: any, leagueFolder: string, leagueId: string | null, leagueUid: string | null): TeamStylePayload {
    const dictionary = getEntityDictionary();
    const leagueName = formatLeagueDisplayName(rawPayload?.league || leagueFolder, leagueId);
    const teams: Record<string, TeamStyleKpiEntry> = {};

    for (const [providerTeamName, metrics] of Object.entries(rawPayload?.teams || {})) {
        const resolvedTeamUid = (leagueId && resolveSourceTeamUid(leagueId, providerTeamName, 'opta_scoresway', dictionary)) || null;
        const resolvedTeamEntity = resolvedTeamUid ? getTeamEntity(resolvedTeamUid, leagueId, dictionary) : null;
        const fallbackTeam = resolvedTeamEntity ? null : resolveFallbackTeam(leagueId, providerTeamName);
        const fallbackEntityUid =
            fallbackTeam && leagueId ? resolveTeamUid(String(fallbackTeam.id), leagueId, dictionary) : null;

        const teamUid =
            resolvedTeamUid ||
            fallbackEntityUid ||
            (fallbackTeam && leagueId ? `team:${leagueId}:${fallbackTeam.id}` : `provider:${leagueFolder}:${providerTeamName}`);
        const teamId =
            resolvedTeamEntity?.source_ids?.fotmob !== undefined && resolvedTeamEntity?.source_ids?.fotmob !== null
                ? Number(resolvedTeamEntity.source_ids.fotmob)
                : fallbackTeam?.id || null;
        const teamName = resolvedTeamEntity?.display_name || fallbackTeam?.name || providerTeamName;

        teams[teamUid] = {
            ...(metrics as any),
            entity_uid: teamUid,
            team_uid: teamUid,
            league_uid: leagueUid,
            league_id: leagueId,
            league_name: leagueName,
            team_id: teamId,
            team_name: teamName,
            display_name: teamName,
            canonical_name: resolvedTeamEntity?.canonical_name || teamName,
            provider_team_name: providerTeamName,
            provider_name: 'opta_scoresway',
        };
    }

    return {
        league: rawPayload?.league || leagueFolder,
        season: rawPayload?.season || '',
        generated_at: rawPayload?.generated_at,
        league_uid: leagueUid,
        league_id: leagueId,
        league_name: leagueName,
        provider_name: 'opta_scoresway',
        entity_dictionary_ready: !!dictionary,
        entity_resolution_mode: dictionary ? 'dictionary' : 'fallback',
        teams,
    };
}

function loadStylePayloadByFolder(leagueFolder: string, leagueId: string | null, leagueUid: string | null): TeamStylePayload | null {
    const filePath = getLatestStyleFileForFolder(leagueFolder);
    if (!filePath) return null;

    const rawPayload = readJsonFile<any>(filePath, null);
    if (!rawPayload) return null;

    return resolveStylePayload(rawPayload, leagueFolder, leagueId, leagueUid);
}

export async function getLeagueStandings(leagueIdOrUid: string) {
    try {
        const leagueId = resolveLeagueId(leagueIdOrUid) || leagueIdOrUid;
        const filePath = path.join(DATA_ROOT, 'all_standings.json');
        if (!fs.existsSync(filePath)) return null;
        const allStandings = readJsonFile<Record<string, any>>(filePath, {});
        return allStandings[leagueId] || null;
    } catch (error) {
        console.error(`Error loading standings for ${leagueIdOrUid}:`, error);
        return null;
    }
}

export async function getTeamDetails(teamIdOrUid: string, leagueIdOrUid?: string) {
    try {
        const { teamUid, teamId, teamEntity, leagueUid, leagueId } = resolveTeamContext(teamIdOrUid, leagueIdOrUid);
        if (!teamId || !leagueId) return null;

        const filePath = path.join(DATA_ROOT, 'teams', leagueId, `${teamId}.json`);
        if (!fs.existsSync(filePath)) return null;

        const parsed = readJsonFile<any>(filePath, null);
        if (!parsed) return null;

        if (!parsed.teamColors || parsed.teamColors.lightMode === '#000000') {
            const stats = await getLeagueStats(leagueId);
            const idKey = parseInt(teamId, 10);
            if (stats?.teamColorMapping?.[idKey]) {
                parsed.teamColors = stats.teamColorMapping[idKey];
            }
        }

        parsed._entity_uid = teamUid;
        parsed._league_uid = leagueUid;
        parsed._league_id = leagueId;
        parsed.details = parsed.details || {};
        parsed.details.entity_uid = teamUid;
        parsed.details.league_uid = leagueUid;
        parsed.details.league_id = leagueId;
        parsed.details.canonical_name = teamEntity?.canonical_name || parsed.details.name;

        return parsed;
    } catch (error) {
        console.error(`Error loading team details for ${teamIdOrUid}:`, error);
        return null;
    }
}

export async function getPlayerStats(playerIdOrUid: string) {
    try {
        const dictionary = getEntityDictionary();
        const playerUid = resolvePlayerUid(playerIdOrUid, null, dictionary);
        const playerId = resolvePlayerId(playerIdOrUid, null, dictionary) || playerIdOrUid;
        const folder = playerId.toString().substring(0, 2);
        const filePath = path.join(DATA_ROOT, 'players', folder, `${playerId}.json`);
        if (!fs.existsSync(filePath)) return null;

        const parsed = readJsonFile<any>(filePath, null);
        if (!parsed) return null;

        const playerEntity = getPlayerEntity(playerUid || playerId, null, dictionary);
        const primaryTeamUid = parsed.primaryTeam?.teamId
            ? resolveTeamUid(String(parsed.primaryTeam.teamId), null, dictionary)
            : playerEntity?.team_uid || null;
        const mainLeagueUid = parsed.mainLeague?.leagueId
            ? resolveLeagueUid(String(parsed.mainLeague.leagueId), dictionary)
            : playerEntity?.league_uid || null;

        parsed._entity_uid = playerUid;
        if (parsed.primaryTeam) {
            parsed.primaryTeam.entity_uid = primaryTeamUid;
        }
        if (parsed.mainLeague) {
            parsed.mainLeague.entity_uid = mainLeagueUid;
            parsed.mainLeague.internalLeagueId =
                (mainLeagueUid && resolveLeagueId(mainLeagueUid, dictionary)) || parsed.mainLeague.internalLeagueId || null;
        }

        return parsed;
    } catch (error) {
        console.error(`Error loading player stats for ${playerIdOrUid}:`, error);
        return null;
    }
}

export async function getAllTeams() {
    const dictionary = getEntityDictionary();
    const allTeams = loadAllTeamsData();

    return Object.fromEntries(
        Object.entries(allTeams).map(([leagueId, teams]) => [
            leagueId,
            (teams || []).map((team: any) => ({
                ...team,
                _entity_uid: resolveTeamUid(String(team.id), leagueId, dictionary),
                _league_uid: resolveLeagueUid(leagueId, dictionary),
            })),
        ])
    );
}

export async function getGlobalTeamColors() {
    const colorsPath = path.join(DATA_ROOT, 'team_colors.json');
    if (!fs.existsSync(colorsPath)) return {};
    return readJsonFile<Record<string, any>>(colorsPath, {});
}

export async function getLeaguePlayers(leagueIdOrUid: string) {
    const dictionary = getEntityDictionary();
    const leagueId = resolveLeagueId(leagueIdOrUid, dictionary) || leagueIdOrUid;
    const leagueUid = resolveLeagueUid(leagueIdOrUid, dictionary);
    const allPlayers = loadAllPlayersData();
    const leagueTeams = allPlayers[leagueId] || {};

    const players: any[] = [];
    Object.values(leagueTeams).forEach((team: any) => {
        team.players.forEach((player: any) => {
            players.push({
                ...player,
                entity_uid: resolvePlayerUid(String(player.id), null, dictionary),
                teamEntityUid: resolveTeamUid(String(team.team_id), leagueId, dictionary),
                league_uid: leagueUid,
                teamName: team.team_name,
                teamId: team.team_id,
            });
        });
    });

    return players;
}

export async function getLeagueTOTWRounds(leagueIdOrUid: string) {
    try {
        const leagueId = resolveLeagueId(leagueIdOrUid) || leagueIdOrUid;
        const filePath = path.join(DATA_ROOT, 'leagues', 'league_totw', `${leagueId}_totw`, 'rounds.json');
        if (!fs.existsSync(filePath)) return [];
        return readJsonFile<any[]>(filePath, []);
    } catch (error) {
        console.error(`Error loading TOTW rounds for ${leagueIdOrUid}:`, error);
        return [];
    }
}

export async function getLeagueTOTW(leagueIdOrUid: string, roundId?: string | number) {
    try {
        const leagueId = resolveLeagueId(leagueIdOrUid) || leagueIdOrUid;
        const roundsFilePath = path.join(DATA_ROOT, 'leagues', 'league_totw', `${leagueId}_totw`, 'rounds.json');
        if (!fs.existsSync(roundsFilePath)) return null;

        if (!roundId) {
            const rounds = readJsonFile<any[]>(roundsFilePath, []);
            if (!rounds.length) return null;
            const latestRound = rounds[0];
            const latestRoundId = latestRound.roundId || latestRound;
            const latestFilePath = path.join(DATA_ROOT, 'leagues', 'league_totw', `${leagueId}_totw`, `round_${latestRoundId}.json`);
            return fs.existsSync(latestFilePath) ? readJsonFile<any>(latestFilePath, null) : null;
        }

        const filePath = path.join(DATA_ROOT, 'leagues', 'league_totw', `${leagueId}_totw`, `round_${roundId}.json`);
        return fs.existsSync(filePath) ? readJsonFile<any>(filePath, null) : null;
    } catch (error) {
        console.error(`Error loading TOTW for ${leagueIdOrUid} round ${roundId}:`, error);
        return null;
    }
}

export async function getLeagueStats(leagueIdOrUid: string) {
    try {
        const dictionary = getEntityDictionary();
        const leagueId = resolveLeagueId(leagueIdOrUid, dictionary) || leagueIdOrUid;
        const statsFilePath = path.join(DATA_ROOT, 'leagues', 'league_stats', `${leagueId}.json`);
        if (!fs.existsSync(statsFilePath)) return null;
        const statsData = readJsonFile<any>(statsFilePath, null);
        if (!statsData) return null;

        const allTeams = loadAllTeamsData();
        const allPlayers = loadAllPlayersData();

        const teamMapping: Record<number, string> = {};
        const playerMapping: Record<number, { name: string; teamName: string; teamId: number }> = {};
        const teamColorMapping: Record<number, any> = {};

        const leagueTeams = allTeams[leagueId] || [];
        leagueTeams.forEach((team: any) => {
            teamMapping[team.id] = team.name;
        });

        const leaguePlayersByTeam = allPlayers[leagueId] || {};
        Object.keys(leaguePlayersByTeam).forEach((teamId) => {
            const team = leaguePlayersByTeam[teamId];
            team.players.forEach((player: any) => {
                playerMapping[player.id] = {
                    name: player.name,
                    teamName: team.team_name,
                    teamId: parseInt(teamId, 10),
                };
            });
        });

        const extractColors = (stats: any[]) => {
            if (!stats) return;
            stats.forEach((category: any) => {
                if (category.topThree) {
                    category.topThree.forEach((participant: any) => {
                        if (participant.teamId && participant.teamColors) {
                            teamColorMapping[participant.teamId] = participant.teamColors;
                        }
                    });
                }

                if (category.participant?.teamId && category.participant?.teamColors) {
                    teamColorMapping[category.participant.teamId] = category.participant.teamColors;
                }
            });
        };

        if (statsData.players) extractColors(statsData.players);
        if (statsData.teams) extractColors(statsData.teams);

        return {
            stats: statsData,
            teamMapping,
            playerMapping,
            teamColorMapping,
        };
    } catch (error) {
        console.error(`Error loading league stats for ${leagueIdOrUid}:`, error);
        return null;
    }
}

export async function getTeamStyleKpis(leagueIdOrUid: string) {
    try {
        const { leagueUid, leagueId } = resolveLeagueContext(leagueIdOrUid);
        const resolvedLeagueId = leagueId || leagueIdOrUid;
        const leagueFolder =
            getPrimaryLeagueFolder(leagueUid || resolvedLeagueId) ||
            FALLBACK_LEAGUE_PROVIDER_FOLDER[resolvedLeagueId];

        if (!leagueFolder) return null;
        if (!getEntityDictionary()) {
            console.warn(`[EntityResolution] master_entities.json not found. Team style for ${leagueIdOrUid} is using fallback matching.`);
        }
        return loadStylePayloadByFolder(leagueFolder, leagueId || resolvedLeagueId, leagueUid);
    } catch (error) {
        console.error(`Error loading team style KPIs for ${leagueIdOrUid}:`, error);
        return null;
    }
}

export async function getAllTeamStyleKpis() {
    try {
        if (!fs.existsSync(TEAM_STYLE_ROOT)) return null;

        const dictionary = getEntityDictionary();
        const files = fs.readdirSync(TEAM_STYLE_ROOT).filter((fileName) => fileName.endsWith('.json'));
        const leagueFiles: Record<string, string> = {};

        for (const fileName of files) {
            const match = fileName.match(/^(.+)_(20\d{2}-20\d{2})\.json$/);
            if (!match) continue;

            const [, leagueFolder, season] = match;
            const currentSeason = leagueFiles[leagueFolder]?.match(/(20\d{2}-20\d{2})/)?.[1] || '';
            if (!leagueFiles[leagueFolder] || season > currentSeason) {
                leagueFiles[leagueFolder] = fileName;
            }
        }

        const reverseFallbackLeagueMap = Object.fromEntries(
            Object.entries(FALLBACK_LEAGUE_PROVIDER_FOLDER).map(([leagueId, folder]) => [folder, leagueId])
        );

        const allTeams: Record<string, TeamStyleKpiEntry> = {};

        for (const [leagueFolder, fileName] of Object.entries(leagueFiles)) {
            const filePath = path.join(TEAM_STYLE_ROOT, fileName);
            const rawPayload = readJsonFile<any>(filePath, null);
            if (!rawPayload) continue;

            const leagueUid =
                (dictionary && dictionary.lookups.by_source.league[`opta_scoresway:${leagueFolder}`]) ||
                resolveLeagueUid(reverseFallbackLeagueMap[leagueFolder], dictionary);
            const leagueId =
                (leagueUid && resolveLeagueId(leagueUid, dictionary)) ||
                reverseFallbackLeagueMap[leagueFolder] ||
                null;

            const resolvedPayload = resolveStylePayload(rawPayload, leagueFolder, leagueId, leagueUid);
            Object.assign(allTeams, resolvedPayload.teams);
        }

        if (!dictionary) {
            console.warn('[EntityResolution] master_entities.json not found. Global team style list is using fallback matching.');
        }

        return {
            entity_dictionary_ready: !!dictionary,
            entity_resolution_mode: dictionary ? 'dictionary' : 'fallback',
            teams: allTeams,
        };
    } catch (error) {
        console.error('Error loading all team style KPIs:', error);
        return null;
    }
}
