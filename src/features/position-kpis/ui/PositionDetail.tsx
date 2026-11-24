import Link from "next/link";
import { AlertTriangle, ArrowDownUp, Info, Search } from "lucide-react";
import { SafeImage } from "@/components/common/SafeImage";
import {
    getLeagueLogo,
    getPlayerPhoto,
    getRemotePlayerPhoto,
    getRemoteTeamCrest,
    getTeamCrest,
} from "@/utils/assets";
import { NORMALIZATION_METHODS } from "../config/normalizations";
import { POSITION_KPI_METRICS_BY_ID } from "../config/metrics";
import { POSITION_KPI_PROFILES_BY_POSITION } from "../config/profiles";
import type { KpiOptaMappingTrace, MetricScoreTrace, PositionScoreRow } from "../domain/types";
import type { PositionDetailResult } from "../application/service";
import { formatMetricValue, formatNumber, formatScore } from "./format";
import { HorizontalScrollFrame } from "./HorizontalScrollFrame";
import { getScoreTone, getStyleFitTone } from "./scoreColors";
import {
    buildMetricColumns,
    POSITION_BASE_COLUMNS,
    type PositionKpiDensity,
    type PositionKpiViewMode,
    type PositionMetricColumn,
    type PositionTableColumn,
} from "./tableConfig";

interface PositionDetailProps {
    detail: PositionDetailResult;
    currentQuery: Record<string, string | undefined>;
    viewMode: PositionKpiViewMode;
    density: PositionKpiDensity;
}

function buildHref(
    positionId: string,
    currentQuery: Record<string, string | undefined>,
    updates: Record<string, string | undefined>
) {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries({ ...currentQuery, ...updates })) {
        if (value) {
            params.set(key, value);
        }
    }

    const queryString = params.toString();
    return queryString ? `/kpis/${positionId}?${queryString}` : `/kpis/${positionId}`;
}

function sortDirectionFor(sortBy: string, currentSort: string, currentDirection: "asc" | "desc") {
    return sortBy === currentSort && currentDirection === "desc" ? "asc" : "desc";
}

function formatMappingList(values: string[]): string {
    return values.length > 0 ? values.join(", ") : "-";
}

function mappingStatusClass(status: KpiOptaMappingTrace["status"]): string {
    if (status === "mapped") {
        return "bg-green-50 text-green-700";
    }

    if (status === "partial") {
        return "bg-amber-50 text-amber-700";
    }

    return "bg-gray-100 text-gray-500";
}

function buildColumnTitle(column: PositionTableColumn, mappingTrace?: KpiOptaMappingTrace | null): string | undefined {
    const parts = [];

    if (column.description) {
        parts.push(column.description);
    }

    if (mappingTrace) {
        parts.push(`Opta mapping: ${mappingTrace.status} (${mappingTrace.kind})`);
        parts.push(`Source fields: ${formatMappingList(mappingTrace.source_fields)}`);
        parts.push(`Source events: ${formatMappingList(mappingTrace.source_events)}`);
        if (mappingTrace.formula) {
            parts.push(`Formula: ${mappingTrace.formula}`);
        }
        if (mappingTrace.todo) {
            parts.push(`TODO: ${mappingTrace.todo}`);
        }
    }

    return parts.length > 0 ? parts.join("\n") : undefined;
}

function isPositionMetricColumn(column: PositionTableColumn): column is PositionMetricColumn {
    return "metricId" in column && typeof column.metricId === "string";
}

function getMappingTraceForColumn(
    column: PositionTableColumn,
    mappingTracesByMetric: Map<string, KpiOptaMappingTrace>
): KpiOptaMappingTrace | null {
    return isPositionMetricColumn(column) ? mappingTracesByMetric.get(column.metricId) ?? null : null;
}

function SortableHeader({
    column,
    detail,
    currentQuery,
    sortBy,
    sortDirection,
    mappingTrace,
}: {
    column: PositionTableColumn;
    detail: PositionDetailResult;
    currentQuery: Record<string, string | undefined>;
    sortBy: string;
    sortDirection: "asc" | "desc";
    mappingTrace?: KpiOptaMappingTrace | null;
}) {
    const content = (
        <span className="inline-flex items-center gap-2">
            {column.label}
            {column.description ? (
                <Info size={13} className="text-gray-300" aria-hidden="true" />
            ) : null}
            {mappingTrace ? (
                <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${mappingStatusClass(mappingTrace.status)}`}
                >
                    {mappingTrace.status}
                </span>
            ) : null}
            {column.sortable ? <ArrowDownUp size={13} className="text-gray-300" aria-hidden="true" /> : null}
        </span>
    );
    const title = buildColumnTitle(column, mappingTrace);

    return (
        <th
            className={`${column.minWidthClass || ""} px-4 py-4 text-left text-[11px] font-black uppercase tracking-widest text-gray-400`}
            title={title}
        >
            {column.sortable ? (
                <Link
                    href={buildHref(detail.positionId, currentQuery, {
                        sort: column.id,
                        dir: sortDirectionFor(column.id, sortBy, sortDirection),
                    })}
                    className={column.id === sortBy ? "text-brentford-red" : "hover:text-gray-700"}
                >
                    {content}
                </Link>
            ) : (
                content
            )}
        </th>
    );
}

function getMetricCell(row: PositionScoreRow, column: PositionMetricColumn, viewMode: PositionKpiViewMode) {
    const trace = row.traces.find((candidate) => candidate.metricId === column.metricId);
    const metric = POSITION_KPI_METRICS_BY_ID[column.metricId];

    if (!trace || !metric) {
        return <span className="text-gray-300">-</span>;
    }

    if (trace.status !== "ok") {
        return (
            <span
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[11px] font-black uppercase tracking-wider text-amber-700"
                title={trace.unavailableReason || "Metric unavailable"}
            >
                <AlertTriangle size={12} />
                {trace.status.replace(/_/g, " ")}
            </span>
        );
    }

    if (viewMode === "raw") {
        return <span className="font-bold text-gray-900">{formatMetricValue(trace.rawValue, metric.format)}</span>;
    }

    if (viewMode === "normalized") {
        return (
            <span className="font-bold text-gray-900">
                {formatMetricValue(trace.normalizedValue, metric.format)}
            </span>
        );
    }

    if (viewMode === "score") {
        const tone = getScoreTone(trace.metricScore0To100);
        return (
            <span
                className={`text-sm font-black ${tone.textClass}`}
                title={`Metric score band: ${tone.label}`}
            >
                {formatScore(trace.metricScore0To100)}
            </span>
        );
    }

    const tone = getScoreTone(trace.metricScore0To100);
    return (
        <div className="space-y-1 text-center">
            <div
                className={`text-sm font-black ${tone.textClass}`}
                title={`Metric score band: ${tone.label}`}
            >
                {formatScore(trace.metricScore0To100)}
            </div>
            <div className="text-[11px] font-semibold text-gray-500">
                Raw {formatMetricValue(trace.rawValue, metric.format)}
            </div>
            <div className="text-[11px] font-semibold text-gray-500">
                Norm {formatMetricValue(trace.normalizedValue, metric.format)}
            </div>
        </div>
    );
}

function StatPill({ label, value }: { label: string; value: string | number }) {
    return (
        <div className="rounded-2xl bg-gray-50 px-4 py-3">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">{label}</div>
            <div className="mt-1 text-lg font-black text-gray-900">{value}</div>
        </div>
    );
}

function getEntityInitials(label: string): string {
    const initials = label
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("");

    return initials || "?";
}

function EntityAvatarFallback({ label, className }: { label: string; className: string }) {
    return (
        <span
            className={`inline-flex shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-100 font-black text-gray-400 ${className}`}
            aria-hidden="true"
        >
            {getEntityInitials(label)}
        </span>
    );
}

function entityFallbackDataUri(label: string, background = "#f3f4f6", foreground = "#9ca3af"): string {
    const initials = getEntityInitials(label);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="${background}"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-family="Arial, sans-serif" font-size="22" font-weight="800" fill="${foreground}">${initials}</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function EntityImage({
    src,
    fallbackSrc,
    label,
    className,
    fallbackClassName,
}: {
    src: string | null;
    fallbackSrc?: string | string[];
    label: string;
    className: string;
    fallbackClassName: string;
}) {
    if (!src) {
        return <EntityAvatarFallback label={label} className={fallbackClassName} />;
    }

    return (
        <SafeImage
            src={src}
            fallbackSrc={[
                ...(Array.isArray(fallbackSrc) ? fallbackSrc : fallbackSrc ? [fallbackSrc] : []),
                entityFallbackDataUri(label),
            ]}
            alt=""
            className={`shrink-0 rounded-full border border-gray-200 bg-white object-contain ${className}`}
            loading="lazy"
            decoding="async"
            aria-hidden="true"
        />
    );
}

export function PositionDetail({ detail, currentQuery, viewMode, density }: PositionDetailProps) {
    const profile = POSITION_KPI_PROFILES_BY_POSITION[detail.positionId];
    const style = profile.styles.find((candidate) => candidate.id === detail.styleId) || profile.styles[0];
    const metricColumns = buildMetricColumns(style.metrics);
    const visibleColumns = [...POSITION_BASE_COLUMNS, ...metricColumns];
    const sortBy = currentQuery.sort || "aggregateScore";
    const sortDirection = currentQuery.dir === "asc" ? "asc" : "desc";
    const selectedNormalization = NORMALIZATION_METHODS.find((method) => method.id === detail.normalizationMethod);
    const topScore = detail.rows.find((row) => row.finalScore0To100 !== null)?.finalScore0To100 ?? null;
    const mappingTracesByMetric = new Map<string, KpiOptaMappingTrace>();

    for (const row of detail.rows) {
        for (const trace of row.traces) {
            if (trace.mappingTrace && !mappingTracesByMetric.has(trace.metricId)) {
                mappingTracesByMetric.set(trace.metricId, trace.mappingTrace);
            }
        }
    }

    return (
        <div className="space-y-8 pb-12">
            <section className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
                <div>
                    <Link href="/kpis" className="text-sm font-black text-brentford-red hover:text-brentford-black">
                        Back to positions
                    </Link>
                    <h1 className="mt-3 text-4xl font-black tracking-tight text-gray-900">
                        {detail.positionLabel} <span className="text-brentford-red">KPIs</span>
                    </h1>
                    <p className="mt-2 max-w-3xl text-base font-semibold leading-7 text-gray-500">
                        {profile.position.defaultDescription}
                    </p>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                    <StatPill label="Season" value={detail.selectedSeason || "-"} />
                    <StatPill label="Visible" value={detail.rows.length} />
                    <StatPill label="Filtered" value={detail.filteredRows} />
                    <StatPill label="Cohort" value={detail.totalRows} />
                    <StatPill label="KPIs" value={metricColumns.length} />
                    <StatPill label="Top score" value={formatScore(topScore)} />
                </div>
            </section>

            <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-xl">
                <div className="flex flex-col gap-5">
                    <div>
                        <div className="text-[11px] font-black uppercase tracking-widest text-gray-400">
                            Style profile
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {profile.styles.map((candidate) => (
                                <Link
                                    key={candidate.id}
                                    href={buildHref(detail.positionId, currentQuery, { style: candidate.id })}
                                    className={
                                        candidate.id === detail.styleId
                                            ? "rounded-full bg-brentford-red px-5 py-2.5 text-xs font-black uppercase tracking-widest text-white shadow-lg shadow-red-100"
                                            : "rounded-full border border-gray-100 bg-white px-5 py-2.5 text-xs font-black uppercase tracking-widest text-gray-400 transition hover:border-brentford-yellow hover:text-brentford-red"
                                    }
                                >
                                    {candidate.defaultLabel}
                                </Link>
                            ))}
                        </div>
                    </div>

                    <div>
                        <div className="text-[11px] font-black uppercase tracking-widest text-gray-400">
                            Normalization
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {NORMALIZATION_METHODS.map((method) => (
                                <Link
                                    key={method.id}
                                    href={buildHref(detail.positionId, currentQuery, { norm: method.id })}
                                    className={
                                        method.id === detail.normalizationMethod
                                            ? "rounded-full bg-gray-900 px-5 py-2.5 text-xs font-black uppercase tracking-widest text-white shadow-lg shadow-gray-200"
                                            : "rounded-full border border-gray-100 bg-white px-5 py-2.5 text-xs font-black uppercase tracking-widest text-gray-400 transition hover:border-gray-300 hover:text-gray-700"
                                    }
                                    title={`${method.defaultDescription} Formula: ${method.formula}`}
                                >
                                    {method.defaultLabel}
                                </Link>
                            ))}
                        </div>
                    </div>

                    <form method="get" className="grid gap-4 rounded-3xl bg-gray-50 p-5 lg:grid-cols-10">
                        <input type="hidden" name="style" value={detail.styleId} />
                        <input type="hidden" name="norm" value={detail.normalizationMethod} />
                        <div className="relative lg:col-span-2">
                            <label className="mb-2 block text-[11px] font-black uppercase tracking-widest text-gray-400">
                                Search
                            </label>
                            <Search
                                className="absolute bottom-3.5 left-4 text-gray-300"
                                size={18}
                                aria-hidden="true"
                            />
                            <input
                                type="text"
                                name="q"
                                defaultValue={currentQuery.q || ""}
                                placeholder="Player, team or competition"
                                className="w-full rounded-2xl border border-gray-100 bg-white py-3 pl-11 pr-4 text-sm font-bold text-gray-900 outline-none transition focus:border-brentford-red focus:ring-4 focus:ring-brentford-red/5"
                            />
                        </div>
                        <div>
                            <label className="mb-2 block text-[11px] font-black uppercase tracking-widest text-gray-400">
                                Season
                            </label>
                            <select
                                name="season"
                                defaultValue={detail.selectedSeason || ""}
                                className="w-full rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm font-bold text-gray-900 outline-none transition focus:border-brentford-red focus:ring-4 focus:ring-brentford-red/5"
                            >
                                {detail.availableSeasons.length === 0 ? (
                                    <option value="">No data</option>
                                ) : (
                                    detail.availableSeasons.map((season) => (
                                        <option key={season} value={season}>
                                            {season === "current" ? "Current seasons" : season === "previous" ? "Previous seasons" : season}
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>
                        <div>
                            <label className="mb-2 block text-[11px] font-black uppercase tracking-widest text-gray-400">
                                Min matches
                            </label>
                            <input
                                type="number"
                                name="minMatches"
                                min={0}
                                defaultValue={currentQuery.minMatches || "0"}
                                className="w-full rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm font-bold text-gray-900 outline-none transition focus:border-brentford-red focus:ring-4 focus:ring-brentford-red/5"
                            />
                        </div>
                        <div>
                            <label className="mb-2 block text-[11px] font-black uppercase tracking-widest text-gray-400">
                                Min minutes
                            </label>
                            <input
                                type="number"
                                name="minMinutes"
                                min={0}
                                defaultValue={currentQuery.minMinutes || "0"}
                                className="w-full rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm font-bold text-gray-900 outline-none transition focus:border-brentford-red focus:ring-4 focus:ring-brentford-red/5"
                            />
                        </div>
                        <div>
                            <label className="mb-2 block text-[11px] font-black uppercase tracking-widest text-gray-400">
                                Min BFC Style Fit
                            </label>
                            <input
                                type="number"
                                name="minStyleFit"
                                min={0}
                                max={100}
                                defaultValue={currentQuery.minStyleFit || ""}
                                className="w-full rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm font-bold text-gray-900 outline-none transition focus:border-brentford-red focus:ring-4 focus:ring-brentford-red/5"
                            />
                        </div>
                        <div>
                            <label className="mb-2 block text-[11px] font-black uppercase tracking-widest text-gray-400">
                                Rows
                            </label>
                            <input
                                type="number"
                                name="limit"
                                min={10}
                                max={250}
                                defaultValue={currentQuery.limit || String(detail.rowLimit)}
                                className="w-full rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm font-bold text-gray-900 outline-none transition focus:border-brentford-red focus:ring-4 focus:ring-brentford-red/5"
                            />
                        </div>
                        <div>
                            <label className="mb-2 block text-[11px] font-black uppercase tracking-widest text-gray-400">
                                Values
                            </label>
                            <select
                                name="view"
                                defaultValue={viewMode}
                                className="w-full rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm font-bold text-gray-900 outline-none transition focus:border-brentford-red focus:ring-4 focus:ring-brentford-red/5"
                            >
                                <option value="score">Metric score</option>
                                <option value="raw">Raw value</option>
                                <option value="normalized">Normalized value</option>
                                <option value="all">All values</option>
                            </select>
                        </div>
                        <div>
                            <label className="mb-2 block text-[11px] font-black uppercase tracking-widest text-gray-400">
                                View
                            </label>
                            <select
                                name="density"
                                defaultValue={density}
                                className="w-full rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm font-bold text-gray-900 outline-none transition focus:border-brentford-red focus:ring-4 focus:ring-brentford-red/5"
                            >
                                <option value="compact">Compact</option>
                                <option value="detailed">Detailed</option>
                            </select>
                        </div>
                        <div className="flex items-end">
                            <button className="w-full rounded-2xl bg-brentford-red px-4 py-3 text-sm font-black uppercase tracking-widest text-white shadow-lg shadow-red-100 transition hover:bg-brentford-black">
                                Apply
                            </button>
                        </div>
                    </form>

                    {selectedNormalization ? (
                        <div className="rounded-2xl border border-brentford-yellow/40 bg-brentford-yellow/10 p-4 text-sm font-semibold text-gray-700">
                            <span className="font-black text-gray-900">{selectedNormalization.defaultLabel}</span>:{" "}
                            {selectedNormalization.formula}
                        </div>
                    ) : null}

                    {detail.isLimited ? (
                        <div className="rounded-2xl border border-gray-100 bg-white p-4 text-sm font-semibold text-gray-600">
                            Showing {detail.rows.length} of {detail.filteredRows} filtered players. Cohort statistics still use{" "}
                            {detail.totalRows} players matching the selected position, season, minimum matches and minimum minutes.
                        </div>
                    ) : null}
                </div>
            </section>

            <section className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-xl">
                <HorizontalScrollFrame>
                    <table className="min-w-full border-collapse text-left">
                        <thead className="border-b border-gray-100 bg-gray-50/70">
                            <tr>
                                {visibleColumns.map((column) => (
                                    <SortableHeader
                                        key={column.id}
                                        column={column}
                                        detail={detail}
                                        currentQuery={currentQuery}
                                        sortBy={sortBy}
                                        sortDirection={sortDirection}
                                        mappingTrace={getMappingTraceForColumn(column, mappingTracesByMetric)}
                                    />
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {detail.rows.length === 0 ? (
                                <tr>
                                    <td colSpan={visibleColumns.length} className="px-6 py-14 text-center">
                                        {detail.dataStatus === "missing_position_index" ? (
                                            <>
                                                <div className="text-xl font-black text-gray-900">
                                                    Position index not generated yet
                                                </div>
                                                <div className="mt-2 text-sm font-bold text-gray-500">
                                                    Run the Position KPIs snapshot builder with all leagues/seasons so the detail page can read the lightweight position shard.
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <div className="text-xl font-black text-gray-900">
                                                    No players match the current filters
                                                </div>
                                                <div className="mt-2 text-sm font-bold text-gray-500">
                                                    Try a broader search or lower the minimum match/minutes requirements.
                                                </div>
                                            </>
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                detail.rows.map((row) => (
                                    <RowBlock
                                        key={`${row.playerUid || row.playerName}-${row.teamName}-${row.season}`}
                                        row={row}
                                        metricColumns={metricColumns}
                                        viewMode={viewMode}
                                        density={density}
                                        columnCount={visibleColumns.length}
                                    />
                                ))
                            )}
                        </tbody>
                    </table>
                </HorizontalScrollFrame>
            </section>
        </div>
    );
}

function TraceLine({ label, value }: { label: string; value: string }) {
    return (
        <div>
            {label}: <span className="font-black text-gray-800">{value}</span>
        </div>
    );
}

function MappingTraceDetails({ mappingTrace }: { mappingTrace: KpiOptaMappingTrace | null }) {
    if (!mappingTrace) {
        return (
            <div className="mt-4 rounded-2xl bg-gray-50 p-3 text-xs font-semibold text-gray-500">
                <TraceLine label="Opta mapping" value="No mapping trace in snapshot" />
            </div>
        );
    }

    return (
        <div className="mt-4 rounded-2xl bg-gray-50 p-3 text-xs font-semibold text-gray-500">
            <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="font-black text-gray-800">Opta mapping</span>
                <span
                    className={`rounded-full px-2 py-1 text-[10px] font-black uppercase tracking-wider ${mappingStatusClass(mappingTrace.status)}`}
                >
                    {mappingTrace.status}
                </span>
                <span className="rounded-full bg-white px-2 py-1 text-[10px] font-black uppercase tracking-wider text-gray-500">
                    {mappingTrace.kind}
                </span>
            </div>
            <div className="space-y-1">
                <TraceLine label="Source fields" value={formatMappingList(mappingTrace.source_fields)} />
                <TraceLine label="Source events" value={formatMappingList(mappingTrace.source_events)} />
                <TraceLine label="Formula" value={mappingTrace.formula || "-"} />
                <TraceLine label="Notes" value={formatMappingList(mappingTrace.notes)} />
                <TraceLine label="TODO" value={mappingTrace.todo || "-"} />
            </div>
        </div>
    );
}

function MetricTraceCard({ trace }: { trace: MetricScoreTrace }) {
    const metric = POSITION_KPI_METRICS_BY_ID[trace.metricId];

    return (
        <div className="rounded-2xl border border-gray-100 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <div className="text-sm font-black text-gray-900">{trace.metricLabel}</div>
                    <div className="mt-1 text-[11px] font-black uppercase tracking-widest text-gray-400">
                        Weight {trace.weight} - {trace.direction}
                    </div>
                </div>
                <span
                    className={
                        trace.status === "ok"
                            ? "rounded-full bg-green-50 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-green-700"
                            : "rounded-full bg-amber-50 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-amber-700"
                    }
                >
                    {trace.status.replace(/_/g, " ")}
                </span>
            </div>
            <div className="mt-4 space-y-1 text-xs font-semibold text-gray-500">
                <TraceLine label="Raw" value={formatMetricValue(trace.rawValue, metric?.format || "decimal")} />
                <TraceLine label="Normalized" value={formatMetricValue(trace.normalizedValue, metric?.format || "decimal")} />
                <TraceLine label="Cohort mean" value={formatNumber(trace.cohortMean, 2)} />
                <TraceLine label="Std dev" value={formatNumber(trace.cohortStdDev, 2)} />
                <TraceLine label="Sample" value={String(trace.sampleSize)} />
                <TraceLine label="Z raw" value={formatNumber(trace.zScoreRaw, 2)} />
                <TraceLine label="Z adjusted" value={formatNumber(trace.zScoreAdjusted, 2)} />
                <TraceLine label="Weighted z" value={formatNumber(trace.weightedContribution, 2)} />
                <TraceLine label="Metric score" value={formatScore(trace.metricScore0To100)} />
                {trace.unavailableReason ? (
                    <div className="pt-1 font-bold text-amber-700">{trace.unavailableReason}</div>
                ) : null}
            </div>
            <MappingTraceDetails mappingTrace={trace.mappingTrace} />
        </div>
    );
}

function formatStyleFit(value: number | null): string {
    return value === null ? "-" : `${formatNumber(value, 0)}%`;
}

function RowBlock({
    row,
    metricColumns,
    viewMode,
    density,
    columnCount,
}: {
    row: PositionScoreRow;
    metricColumns: PositionMetricColumn[];
    viewMode: PositionKpiViewMode;
    density: PositionKpiDensity;
    columnCount: number;
}) {
    const finalScoreTone = getScoreTone(row.finalScore0To100);
    const styleFitTone = getStyleFitTone(row.teamStyleSimilarityToBrentford);

    return (
        <>
            <tr className="align-top transition hover:bg-red-50/30">
                <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                        <EntityImage
                            src={
                                row.playerImageId && row.leagueId && row.teamId
                                    ? getPlayerPhoto(row.leagueId, row.teamName, row.teamId, row.playerName, row.playerImageId)
                                    : null
                            }
                            fallbackSrc={row.playerImageId ? getRemotePlayerPhoto(row.playerImageId) : undefined}
                            label={row.playerName}
                            className="h-9 w-9"
                            fallbackClassName="h-9 w-9 text-xs"
                        />
                        <div className="min-w-0">
                            <div className="font-black text-gray-900">{row.playerName}</div>
                            <div className="text-xs font-bold text-gray-400">{row.season}</div>
                        </div>
                    </div>
                </td>
                <td className="px-4 py-4 text-sm font-bold text-gray-700">
                    <div className="flex items-center gap-3">
                        <EntityImage
                            src={row.teamId && row.leagueId ? getTeamCrest(row.leagueId, row.teamName, row.teamId) : null}
                            fallbackSrc={row.teamId ? getRemoteTeamCrest(row.teamId) : undefined}
                            label={row.teamName}
                            className="h-7 w-7"
                            fallbackClassName="h-7 w-7 text-[10px]"
                        />
                        <span>{row.teamName}</span>
                    </div>
                </td>
                <td className="px-4 py-4 text-sm font-bold text-gray-500">
                    <div className="flex items-center gap-3">
                        <EntityImage
                            src={row.leagueId ? getLeagueLogo(row.leagueId) : null}
                            label={row.leagueName}
                            className="h-7 w-7"
                            fallbackClassName="h-7 w-7 text-[10px]"
                        />
                        <span>{row.leagueName}</span>
                    </div>
                </td>
                <td className="px-4 py-4 text-sm font-black text-gray-900">
                    {formatNumber(row.context.minutes_played, 0)}
                </td>
                <td className="px-4 py-4">
                    <div
                        className={`inline-flex min-w-20 justify-center rounded-2xl px-3 py-2 text-lg font-black ring-1 shadow-sm ${finalScoreTone.badgeClass}`}
                        title={`Position score band: ${finalScoreTone.label}`}
                    >
                        {formatScore(row.finalScore0To100)}
                    </div>
                    <div className="text-[11px] font-bold text-gray-400" title="Composite z-score before final 0-100 transform">
                        z {formatNumber(row.compositeZScore, 2)} - {row.totalMetricsUsed}/{row.totalMetricsConfigured} KPIs
                    </div>
                </td>
                <td className="px-4 py-4 align-middle text-center text-sm">
                    {row.teamStyleSimilarityToBrentford === null ? (
                        <span className="font-bold text-gray-300">-</span>
                    ) : (
                        <span
                            className={`inline-flex min-w-16 justify-center rounded-full px-3 py-1.5 text-xs font-black ring-1 ${styleFitTone.subtleClass}`}
                            title={`BFC Style Fit band: ${styleFitTone.label}. Informational only.`}
                        >
                            {formatStyleFit(row.teamStyleSimilarityToBrentford)}
                        </span>
                    )}
                </td>
                {metricColumns.map((column) => (
                    <td key={column.metricId} className="px-4 py-4 align-middle text-center text-sm text-gray-700">
                        {getMetricCell(row, column, viewMode)}
                    </td>
                ))}
            </tr>
            {density === "detailed" ? (
                <tr className="bg-gray-50/60">
                    <td colSpan={columnCount} className="px-4 pb-5 pt-0">
                        <details className="rounded-2xl border border-gray-100 bg-white p-4">
                            <summary className="cursor-pointer text-sm font-black text-gray-900">
                                Explain score trace
                            </summary>
                            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                                {row.traces.map((trace) => (
                                    <MetricTraceCard key={trace.metricId} trace={trace} />
                                ))}
                            </div>
                        </details>
                    </td>
                </tr>
            ) : null}
        </>
    );
}
