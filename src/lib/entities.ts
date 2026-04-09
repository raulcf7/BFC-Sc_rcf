/* eslint-disable @typescript-eslint/no-explicit-any */

import fs from 'fs';
import path from 'path';

export type EntityType = 'league' | 'team' | 'player';

export interface BaseEntity {
    entity_uid: string;
    type: EntityType;
    canonical_name: string;
    display_name: string;
    source_ids?: Record<string, string | number | null | undefined>;
    source_names?: Record<string, string[]>;
    aliases?: string[];
    resolution_status?: string;
    provider_metadata?: Record<string, any>;
    league_uid?: string;
    team_uid?: string;
    country_code?: string;
}

export interface EntityDictionary {
    meta?: Record<string, any>;
    entities: {
        leagues: Record<string, BaseEntity>;
        teams: Record<string, BaseEntity>;
        players: Record<string, BaseEntity>;
    };
    lookups: {
        by_entity_uid: Record<string, { type: EntityType; canonical_name: string }>;
        by_source: {
            league: Record<string, string>;
            team: Record<string, string>;
            player: Record<string, string>;
        };
        by_legacy_id: {
            league: Record<string, string>;
            team: Record<string, string>;
            player: Record<string, string>;
        };
    };
}

const ENTITY_DICTIONARY_PATH = path.join(
    process.cwd(),
    'scripts',
    'scraping',
    'data',
    'entities',
    'master_entities.json'
);

let cachedEntityDictionary: EntityDictionary | null | undefined;

function normalizeInput(value: string | number | null | undefined): string | null {
    if (value === null || value === undefined) return null;
    const normalized = String(value).trim();
    return normalized ? normalized : null;
}

function isEntityUid(value: string | null, prefix: EntityType): boolean {
    return !!value && value.startsWith(`${prefix}:`);
}

function getEntitiesForType(dictionary: EntityDictionary, type: EntityType): Record<string, BaseEntity> {
    if (type === 'league') return dictionary.entities.leagues;
    if (type === 'team') return dictionary.entities.teams;
    return dictionary.entities.players;
}

export function getEntityDictionary(forceReload = false): EntityDictionary | null {
    if (forceReload) {
        cachedEntityDictionary = undefined;
    }

    if (cachedEntityDictionary !== undefined) {
        return cachedEntityDictionary ?? null;
    }

    if (!fs.existsSync(ENTITY_DICTIONARY_PATH)) {
        cachedEntityDictionary = null;
        return cachedEntityDictionary ?? null;
    }

    try {
        cachedEntityDictionary = JSON.parse(fs.readFileSync(ENTITY_DICTIONARY_PATH, 'utf-8'));
        return cachedEntityDictionary ?? null;
    } catch (error) {
        console.error('Error loading entity dictionary:', error);
        cachedEntityDictionary = null;
        return cachedEntityDictionary ?? null;
    }
}

export function resolveLeagueUid(
    idOrUid: string | number | null | undefined,
    dictionary: EntityDictionary | null = getEntityDictionary()
): string | null {
    const value = normalizeInput(idOrUid);
    if (!value || !dictionary) return null;

    if (isEntityUid(value, 'league')) {
        return dictionary.entities.leagues[value] ? value : null;
    }

    return dictionary.lookups.by_legacy_id.league[value] || null;
}

export function resolveTeamUid(
    idOrUid: string | number | null | undefined,
    _leagueHint?: string | number | null,
    dictionary: EntityDictionary | null = getEntityDictionary()
): string | null {
    const value = normalizeInput(idOrUid);
    if (!value || !dictionary) return null;

    if (isEntityUid(value, 'team')) {
        return dictionary.entities.teams[value] ? value : null;
    }

    return dictionary.lookups.by_legacy_id.team[value] || null;
}

export function resolvePlayerUid(
    idOrUid: string | number | null | undefined,
    _teamHint?: string | number | null,
    dictionary: EntityDictionary | null = getEntityDictionary()
): string | null {
    const value = normalizeInput(idOrUid);
    if (!value || !dictionary) return null;

    if (isEntityUid(value, 'player')) {
        return dictionary.entities.players[value] ? value : null;
    }

    return dictionary.lookups.by_legacy_id.player[value] || null;
}

export function getLeagueEntity(
    idOrUid: string | number | null | undefined,
    dictionary: EntityDictionary | null = getEntityDictionary()
): BaseEntity | null {
    const uid = resolveLeagueUid(idOrUid, dictionary);
    return uid && dictionary ? dictionary.entities.leagues[uid] || null : null;
}

export function getTeamEntity(
    idOrUid: string | number | null | undefined,
    leagueHint?: string | number | null,
    dictionary: EntityDictionary | null = getEntityDictionary()
): BaseEntity | null {
    const uid = resolveTeamUid(idOrUid, leagueHint, dictionary);
    return uid && dictionary ? dictionary.entities.teams[uid] || null : null;
}

export function getPlayerEntity(
    idOrUid: string | number | null | undefined,
    teamHint?: string | number | null,
    dictionary: EntityDictionary | null = getEntityDictionary()
): BaseEntity | null {
    const uid = resolvePlayerUid(idOrUid, teamHint, dictionary);
    return uid && dictionary ? dictionary.entities.players[uid] || null : null;
}

export function resolveLeagueId(
    idOrUid: string | number | null | undefined,
    dictionary: EntityDictionary | null = getEntityDictionary()
): string | null {
    const value = normalizeInput(idOrUid);
    if (!value) return null;

    const entity = getLeagueEntity(value, dictionary);
    const fotmobLeagueId = entity?.source_ids?.fotmob;
    if (fotmobLeagueId !== undefined && fotmobLeagueId !== null) {
        return String(fotmobLeagueId);
    }

    return isEntityUid(value, 'league') ? null : value;
}

export function resolveTeamId(
    idOrUid: string | number | null | undefined,
    leagueHint?: string | number | null,
    dictionary: EntityDictionary | null = getEntityDictionary()
): string | null {
    const value = normalizeInput(idOrUid);
    if (!value) return null;

    const entity = getTeamEntity(value, leagueHint, dictionary);
    const fotmobTeamId = entity?.source_ids?.fotmob;
    if (fotmobTeamId !== undefined && fotmobTeamId !== null) {
        return String(fotmobTeamId);
    }

    return isEntityUid(value, 'team') ? null : value;
}

export function resolvePlayerId(
    idOrUid: string | number | null | undefined,
    teamHint?: string | number | null,
    dictionary: EntityDictionary | null = getEntityDictionary()
): string | null {
    const value = normalizeInput(idOrUid);
    if (!value) return null;

    const entity = getPlayerEntity(value, teamHint, dictionary);
    const fotmobPlayerId = entity?.source_ids?.fotmob;
    if (fotmobPlayerId !== undefined && fotmobPlayerId !== null) {
        return String(fotmobPlayerId);
    }

    return isEntityUid(value, 'player') ? null : value;
}

export function resolveLeagueIdFromTeam(
    teamIdOrUid: string | number | null | undefined,
    dictionary: EntityDictionary | null = getEntityDictionary()
): string | null {
    const teamEntity = getTeamEntity(teamIdOrUid, null, dictionary);
    if (!teamEntity?.league_uid) return null;
    return resolveLeagueId(teamEntity.league_uid, dictionary);
}

export function resolveTeamIdFromPlayer(
    playerIdOrUid: string | number | null | undefined,
    dictionary: EntityDictionary | null = getEntityDictionary()
): string | null {
    const playerEntity = getPlayerEntity(playerIdOrUid, null, dictionary);
    if (!playerEntity?.team_uid) return null;
    return resolveTeamId(playerEntity.team_uid, null, dictionary);
}

export function getPrimaryLeagueFolder(
    leagueIdOrUid: string | number | null | undefined,
    providerName = 'opta_scoresway',
    dictionary: EntityDictionary | null = getEntityDictionary()
): string | null {
    const leagueEntity = getLeagueEntity(leagueIdOrUid, dictionary);
    const folder = leagueEntity?.provider_metadata?.[providerName]?.primary_league_folder;
    return folder ? String(folder) : null;
}

export function resolveSourceTeamUid(
    leagueIdOrUid: string | number | null | undefined,
    providerTeamName: string,
    providerName = 'opta_scoresway',
    dictionary: EntityDictionary | null = getEntityDictionary()
): string | null {
    const leagueId = resolveLeagueId(leagueIdOrUid, dictionary);
    if (!leagueId || !dictionary) return null;
    return dictionary.lookups.by_source.team[`${providerName}:${leagueId}:${providerTeamName}`] || null;
}

export function resolveSourcePlayerUid(
    leagueIdOrUid: string | number | null | undefined,
    teamIdOrUid: string | number | null | undefined,
    providerPlayerName: string,
    providerName = 'opta_scoresway',
    dictionary: EntityDictionary | null = getEntityDictionary()
): string | null {
    const leagueId = resolveLeagueId(leagueIdOrUid, dictionary);
    const teamId = resolveTeamId(teamIdOrUid, leagueId, dictionary);
    if (!leagueId || !teamId || !dictionary) return null;
    return dictionary.lookups.by_source.player[`${providerName}:${leagueId}:${teamId}:${providerPlayerName}`] || null;
}

export function hasEntityDictionary(): boolean {
    return !!getEntityDictionary();
}

export function getEntityByUid(
    entityUid: string | null | undefined,
    dictionary: EntityDictionary | null = getEntityDictionary()
): BaseEntity | null {
    const value = normalizeInput(entityUid);
    if (!value || !dictionary) return null;

    const type = dictionary.lookups.by_entity_uid[value]?.type;
    if (!type) return null;
    return getEntitiesForType(dictionary, type)[value] || null;
}
