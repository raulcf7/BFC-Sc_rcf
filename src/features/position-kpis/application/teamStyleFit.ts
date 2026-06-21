import fs from "fs";
import path from "path";
import { calculateTeamStyleSimilarities, type TeamStyleEntryLike } from "../../../lib/teamStyleSimilarity";
import { normalizeTeamName } from "../../../lib/utils";
import type { PositionScoreRow } from "../domain/types";

const DATA_ROOT = path.join(process.cwd(), "scripts", "scraping", "data");
const TEAM_STYLE_ROOT = path.join(DATA_ROOT, "team_style_kpis");
const BRENTFORD_TEAM_ID = "9937";
const BRENTFORD_LEAGUE_ID = "eng-1";

type TeamStyleFitEntry = TeamStyleEntryLike & {
    entity_uid?: string | null;
    team_uid?: string | null;
    league_uid?: string | null;
    league_id?: string | null;
    league_name?: string | null;
    team_id?: string | number | null;
    team_name?: string | null;
    display_name?: string | null;
    provider_team_name?: string | null;
};

type TeamStylePayload = {
    league?: string;
    season?: string;
    teams?: Record<string, TeamStyleFitEntry>;
};

export type BfcStyleFitLookupOptions = {
    teams: Map<string, TeamStyleFitEntry>;
    brentfordKey: string | null;
};

function readJsonFile<T>(filePath: string): T | null {
    if (!fs.existsSync(filePath)) return null;
    try {
        return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
    } catch (error) {
        console.warn(`[position-kpis] Failed to read team style file ${filePath}:`, error);
        return null;
    }
}

function parseTeamStyleFileName(fileName: string): { leagueFolder: string; season: string } | null {
    const match = fileName.match(/^(.+)_(20\d{2}-20\d{2})\.json$/);
    return match ? { leagueFolder: match[1], season: match[2] } : null;
}

function entryName(entry: TeamStyleFitEntry, fallback: string): string {
    return entry.display_name || entry.team_name || entry.provider_team_name || fallback;
}

function teamIdKey(teamId: string | number | null | undefined): string | null {
    return teamId !== null && teamId !== undefined && String(teamId) ? `team-id:${String(teamId)}` : null;
}

function leagueTeamIdKey(leagueId: string | null | undefined, teamId: string | number | null | undefined): string | null {
    return leagueId && teamId !== null && teamId !== undefined && String(teamId)
        ? `league-team-id:${leagueId}:${String(teamId)}`
        : null;
}

function leagueTeamNameKey(leagueId: string | null | undefined, teamName: string | null | undefined): string | null {
    const normalized = normalizeTeamName(teamName || "");
    return leagueId && normalized ? `league-team-name:${leagueId}:${normalized}` : null;
}

function globalTeamNameKey(teamName: string | null | undefined): string | null {
    const normalized = normalizeTeamName(teamName || "");
    return normalized ? `team-name:${normalized}` : null;
}

function addLookupKey(lookup: Map<string, number>, key: string | null, value: number): void {
    if (key && !lookup.has(key)) {
        lookup.set(key, value);
    }
}

function isBrentfordEntry(entry: TeamStyleFitEntry, key: string): boolean {
    const entryTeamId = entry.team_id !== null && entry.team_id !== undefined ? String(entry.team_id) : null;
    const normalizedName = normalizeTeamName(entryName(entry, key));

    return (
        (entry.league_id === BRENTFORD_LEAGUE_ID && entryTeamId === BRENTFORD_TEAM_ID) ||
        entryTeamId === BRENTFORD_TEAM_ID ||
        normalizedName === "brentford"
    );
}

export function buildBfcStyleFitLookup(options: BfcStyleFitLookupOptions): Map<string, number> {
    if (!options.brentfordKey || !options.teams.has(options.brentfordKey)) {
        return new Map();
    }

    const similarities = calculateTeamStyleSimilarities(options.teams, options.brentfordKey);
    const lookup = new Map<string, number>();

    for (const [key, entry] of options.teams.entries()) {
        const similarity = similarities.get(key);
        if (similarity === undefined) continue;

        const name = entryName(entry, key);
        addLookupKey(lookup, key, similarity);
        addLookupKey(lookup, entry.team_uid || null, similarity);
        addLookupKey(lookup, entry.entity_uid || null, similarity);
        addLookupKey(lookup, teamIdKey(entry.team_id), similarity);
        addLookupKey(lookup, leagueTeamIdKey(entry.league_id, entry.team_id), similarity);
        addLookupKey(lookup, leagueTeamNameKey(entry.league_id, name), similarity);
        addLookupKey(lookup, globalTeamNameKey(name), similarity);
    }

    return lookup;
}

export function loadBfcStyleFitLookup(selectedSeason: string | null): Map<string, number> {
    if (!fs.existsSync(TEAM_STYLE_ROOT)) {
        return new Map();
    }

    const latestByLeague = new Map<string, { fileName: string; season: string }>();

    for (const fileName of fs.readdirSync(TEAM_STYLE_ROOT)) {
        if (!fileName.endsWith(".json")) continue;
        const parsed = parseTeamStyleFileName(fileName);
        if (!parsed) continue;
        if (selectedSeason && parsed.season !== selectedSeason) continue;

        const existing = latestByLeague.get(parsed.leagueFolder);
        if (!existing || parsed.season > existing.season) {
            latestByLeague.set(parsed.leagueFolder, { fileName, season: parsed.season });
        }
    }

    const teams = new Map<string, TeamStyleFitEntry>();
    let brentfordKey: string | null = null;

    for (const { fileName } of latestByLeague.values()) {
        const payload = readJsonFile<TeamStylePayload>(path.join(TEAM_STYLE_ROOT, fileName));
        if (!payload?.teams) continue;

        for (const [providerTeamName, entry] of Object.entries(payload.teams)) {
            const key = entry.team_uid || entry.entity_uid || `${payload.league || "unknown"}|||${providerTeamName}`;
            const hydratedEntry: TeamStyleFitEntry = {
                ...entry,
                provider_team_name: entry.provider_team_name || providerTeamName,
            };
            teams.set(key, hydratedEntry);

            if (!brentfordKey && isBrentfordEntry(hydratedEntry, key)) {
                brentfordKey = key;
            }
        }
    }

    if (!brentfordKey && selectedSeason) {
        return loadBfcStyleFitLookup(null);
    }

    return buildBfcStyleFitLookup({ teams, brentfordKey });
}

function lookupBfcStyleFit(
    row: Pick<PositionScoreRow, "teamUid" | "teamId" | "teamName" | "leagueId">,
    lookup: Map<string, number>
): number | null {
    const keys = [
        row.teamUid,
        teamIdKey(row.teamId),
        leagueTeamIdKey(row.leagueId, row.teamId),
        leagueTeamNameKey(row.leagueId, row.teamName),
        globalTeamNameKey(row.teamName),
    ];

    for (const key of keys) {
        if (key && lookup.has(key)) {
            return lookup.get(key) ?? null;
        }
    }

    return null;
}

export function enrichRowsWithBfcStyleFit<
    T extends Pick<PositionScoreRow, "teamUid" | "teamId" | "teamName" | "leagueId">,
>(rows: T[], lookup: Map<string, number>): Array<T & { teamStyleSimilarityToBrentford: number | null }> {
    return rows.map((row) => ({
        ...row,
        teamStyleSimilarityToBrentford: lookupBfcStyleFit(row, lookup),
    }));
}
