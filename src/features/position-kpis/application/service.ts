import { NORMALIZATION_METHODS_BY_ID } from "../config/normalizations";
import { POSITION_KPI_METRICS_BY_ID } from "../config/metrics";
import { POSITION_KPI_PROFILES, POSITION_KPI_PROFILES_BY_POSITION, POSITION_KPI_STYLES_BY_ID } from "../config/profiles";
import {
    getDerivedPositionKpiPositionIndexRoot,
    getDerivedPositionKpiRowsForPosition,
    getDerivedPositionKpiSnapshotSummaries,
    hasDerivedPositionKpiPositionIndex,
} from "./repository";
import { resolvePlayerId } from "../../../lib/entities";
import { scoreRowsForPosition } from "../scoring/engine";
import { enrichRowsWithBfcStyleFit, loadBfcStyleFitLookup } from "./teamStyleFit";
import type { DerivedPlayerMetricRow, NormalizationMethodId, PositionCardSummary, PositionId, PositionScoreRow } from "../domain/types";

const DEFAULT_DETAIL_ROW_LIMIT = 25;
const MAX_DETAIL_ROW_LIMIT = 250;
const CURRENT_SEASON_ID = "current";
const PREVIOUS_SEASON_ID = "previous";

export interface PositionDetailFilters {
    positionId: PositionId;
    styleId?: string;
    normalizationMethod?: NormalizationMethodId;
    query?: string;
    sortBy?: string;
    sortDirection?: "asc" | "desc";
    minMatches?: number;
    minMinutes?: number;
    minStyleFit?: number;
    limit?: number;
    season?: string;
}

export interface PositionDetailResult {
    positionId: PositionId;
    positionLabel: string;
    styleId: string;
    styleLabel: string;
    normalizationMethod: NormalizationMethodId;
    selectedSeason: string | null;
    availableSeasons: string[];
    rows: PositionScoreRow[];
    totalRows: number;
    filteredRows: number;
    rowLimit: number;
    isLimited: boolean;
    sourceRoot: string;
    dataStatus: "ready" | "missing_position_index";
}

interface BuildPositionDetailOptions {
    sourceRoot?: string;
    dataStatus?: PositionDetailResult["dataStatus"];
    bfcStyleFitLookup?: Map<string, number>;
}

function compareNullableNumbers(a: number | null, b: number | null, direction: "asc" | "desc"): number {
    const left = a ?? Number.NEGATIVE_INFINITY;
    const right = b ?? Number.NEGATIVE_INFINITY;
    return direction === "asc" ? left - right : right - left;
}

function sortRows(rows: PositionScoreRow[], sortBy: string, sortDirection: "asc" | "desc"): PositionScoreRow[] {
    const nextRows = [...rows];
    nextRows.sort((left, right) => {
        if (sortBy === "playerName") {
            return sortDirection === "asc"
                ? left.playerName.localeCompare(right.playerName)
                : right.playerName.localeCompare(left.playerName);
        }

        if (sortBy === "teamName") {
            return sortDirection === "asc"
                ? left.teamName.localeCompare(right.teamName)
                : right.teamName.localeCompare(left.teamName);
        }

        if (sortBy === "leagueName") {
            return sortDirection === "asc"
                ? left.leagueName.localeCompare(right.leagueName)
                : right.leagueName.localeCompare(left.leagueName);
        }

        if (sortBy === "minutes") {
            return sortDirection === "asc"
                ? left.context.minutes_played - right.context.minutes_played
                : right.context.minutes_played - left.context.minutes_played;
        }

        if (sortBy === "matches") {
            return sortDirection === "asc"
                ? left.context.matches - right.context.matches
                : right.context.matches - left.context.matches;
        }

        if (sortBy === "teamStyleSimilarityToBrentford") {
            const leftValue = left.teamStyleSimilarityToBrentford;
            const rightValue = right.teamStyleSimilarityToBrentford;
            if (leftValue === null && rightValue === null) return 0;
            if (leftValue === null) return 1;
            if (rightValue === null) return -1;
            return sortDirection === "asc" ? leftValue - rightValue : rightValue - leftValue;
        }

        if (sortBy !== "aggregateScore") {
            const leftTrace = left.traces.find((trace) => trace.metricId === sortBy);
            const rightTrace = right.traces.find((trace) => trace.metricId === sortBy);
            return compareNullableNumbers(leftTrace?.score0To100 ?? null, rightTrace?.score0To100 ?? null, sortDirection);
        }

        return compareNullableNumbers(left.aggregateScore, right.aggregateScore, sortDirection);
    });

    return nextRows;
}

function clampRowLimit(limit: number | undefined): number {
    if (!Number.isFinite(limit) || !limit) {
        return DEFAULT_DETAIL_ROW_LIMIT;
    }

    return Math.min(MAX_DETAIL_ROW_LIMIT, Math.max(10, Math.floor(limit)));
}

function clampNonNegativeFilter(value: number | undefined): number {
    return Number.isFinite(value) ? Math.max(0, Number(value)) : 0;
}

function clampStyleFitFilter(value: number | undefined): number | null {
    if (!Number.isFinite(value)) return null;
    return Math.min(100, Math.max(0, Number(value)));
}

function searchableRow(row: DerivedPlayerMetricRow, query: string): boolean {
    if (!query) {
        return true;
    }

    return (
        row.player_display_name.toLowerCase().includes(query) ||
        row.player_name.toLowerCase().includes(query) ||
        row.team_name.toLowerCase().includes(query) ||
        row.league_name.toLowerCase().includes(query)
    );
}

function getAvailableSeasons(rows: DerivedPlayerMetricRow[]): string[] {
    const seasons = [...new Set(rows.map((row) => row.season).filter(Boolean))].sort((left, right) =>
        right.localeCompare(left)
    );
    const hasPreviousSeason = new Set(rows.map((row) => row.provider_league || row.league_id || row.league_uid || row.league_name))
        .size > 0 && rows.some((row) => rows.some((other) =>
            (other.provider_league || other.league_id || other.league_uid || other.league_name) ===
                (row.provider_league || row.league_id || row.league_uid || row.league_name) &&
            other.season !== row.season
        ));
    return seasons.length ? [CURRENT_SEASON_ID, ...(hasPreviousSeason ? [PREVIOUS_SEASON_ID] : []), ...seasons] : seasons;
}

function resolveSelectedSeason(rows: DerivedPlayerMetricRow[], requestedSeason?: string): string | null {
    const seasons = getAvailableSeasons(rows);
    if (!seasons.length) {
        return null;
    }

    return requestedSeason && seasons.includes(requestedSeason) ? requestedSeason : CURRENT_SEASON_ID;
}

function rowsForSeasonRank(rows: DerivedPlayerMetricRow[], rank: number): DerivedPlayerMetricRow[] {
    const seasonsByLeague = new Map<string, string[]>();

    for (const row of rows) {
        // Provider folders identify the same competition across its season-specific
        // provider IDs; those IDs must not split one league into two "current" rows.
        const leagueKey = row.provider_league || row.league_id || row.league_uid || row.league_name;
        const seasons = seasonsByLeague.get(leagueKey) || [];
        if (!seasons.includes(row.season)) {
            seasons.push(row.season);
            seasons.sort((left, right) => right.localeCompare(left));
            seasonsByLeague.set(leagueKey, seasons);
        }
    }

    return rows.filter((row) => {
        const leagueKey = row.provider_league || row.league_id || row.league_uid || row.league_name;
        return row.season === seasonsByLeague.get(leagueKey)?.[rank];
    });
}

function addEntityImageIds(rows: PositionScoreRow[]): PositionScoreRow[] {
    return rows.map((row) => ({
        ...row,
        playerImageId: resolvePlayerId(row.playerUid),
    }));
}

export function getPositionCardSummaries(): PositionCardSummary[] {
    const snapshotRows = getDerivedPositionKpiSnapshotSummaries().reduce(
        (sum, summary) => sum + summary.rows,
        0
    );

    return POSITION_KPI_PROFILES.map((profile) => {
        const styleId = profile.position.defaultStyleId;
        const defaultStyle = POSITION_KPI_STYLES_BY_ID[styleId];

        return {
            positionId: profile.position.id,
            positionLabel: profile.position.defaultLabel,
            positionDescription: profile.position.defaultDescription,
            styleId,
            styleLabel: defaultStyle?.defaultLabel ?? styleId,
            styleCount: profile.styles.length,
            primaryKpiCount: defaultStyle?.metrics.length ?? 0,
            playerCount: snapshotRows,
        };
    });
}

export function buildPositionDetailFromRows(
    positionRows: DerivedPlayerMetricRow[],
    filters: PositionDetailFilters,
    options: BuildPositionDetailOptions = {}
): PositionDetailResult | null {
    const profile = POSITION_KPI_PROFILES_BY_POSITION[filters.positionId];
    if (!profile) return null;

    const styleId = filters.styleId && profile.styles.some((style) => style.id === filters.styleId)
        ? filters.styleId
        : profile.position.defaultStyleId;
    const normalizationMethod =
        filters.normalizationMethod && NORMALIZATION_METHODS_BY_ID[filters.normalizationMethod]
            ? filters.normalizationMethod
            : "per90";
    const query = (filters.query || "").trim().toLowerCase();
    const minMatches = clampNonNegativeFilter(filters.minMatches);
    const minMinutes = clampNonNegativeFilter(filters.minMinutes);
    const minStyleFit = clampStyleFitFilter(filters.minStyleFit);
    const sortBy = filters.sortBy || "aggregateScore";
    const sortDirection = filters.sortDirection === "asc" ? "asc" : "desc";
    const rowLimit = clampRowLimit(filters.limit);
    const availableSeasons = getAvailableSeasons(positionRows);
    const selectedSeason = resolveSelectedSeason(positionRows, filters.season);
    const bfcStyleFitLookup = options.bfcStyleFitLookup ?? loadBfcStyleFitLookup(
        selectedSeason === CURRENT_SEASON_ID ? null : selectedSeason
    );
    const seasonRows = selectedSeason
        ? selectedSeason === CURRENT_SEASON_ID || selectedSeason === PREVIOUS_SEASON_ID
            ? rowsForSeasonRank(positionRows, selectedSeason === CURRENT_SEASON_ID ? 0 : 1)
            : positionRows.filter((row) => row.season === selectedSeason)
        : [];
    const cohortRows = seasonRows.filter(
        (row) => row.context.matches >= minMatches && row.context.minutes_played >= minMinutes
    );
    const filteredCandidateRows = cohortRows.filter((row) => searchableRow(row, query));

    const scoredRows = scoreRowsForPosition(filteredCandidateRows, filters.positionId, styleId, normalizationMethod, {
        cohortRows,
    });
    const enrichedRows = enrichRowsWithBfcStyleFit(addEntityImageIds(scoredRows), bfcStyleFitLookup);
    const styleFitFilteredRows =
        minStyleFit === null
            ? enrichedRows
            : enrichedRows.filter(
                (row) =>
                    row.teamStyleSimilarityToBrentford !== null &&
                    row.teamStyleSimilarityToBrentford >= minStyleFit
            );
    const sortedRows = sortRows(styleFitFilteredRows, sortBy, sortDirection);

    return {
        positionId: filters.positionId,
        positionLabel: profile.position.defaultLabel,
        styleId,
        styleLabel: POSITION_KPI_STYLES_BY_ID[styleId]?.defaultLabel ?? styleId,
        normalizationMethod,
        selectedSeason,
        availableSeasons,
        rows: sortedRows.slice(0, rowLimit),
        totalRows: cohortRows.length,
        filteredRows: styleFitFilteredRows.length,
        rowLimit,
        isLimited: filteredCandidateRows.length > rowLimit,
        sourceRoot: options.sourceRoot ?? "memory",
        dataStatus: options.dataStatus ?? "ready",
    };
}

export function getPositionDetail(filters: PositionDetailFilters): PositionDetailResult | null {
    const hasPositionIndex = hasDerivedPositionKpiPositionIndex(filters.positionId);
    const positionRows = hasPositionIndex ? getDerivedPositionKpiRowsForPosition(filters.positionId) : [];

    return buildPositionDetailFromRows(positionRows, filters, {
        sourceRoot: getDerivedPositionKpiPositionIndexRoot(),
        dataStatus: hasPositionIndex ? "ready" : "missing_position_index",
    });
}

export function getMetricLabel(metricId: string): string {
    return POSITION_KPI_METRICS_BY_ID[metricId]?.defaultLabel ?? metricId;
}
