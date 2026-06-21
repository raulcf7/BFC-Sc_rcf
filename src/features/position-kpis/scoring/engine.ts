import { POSITION_KPI_METRICS_BY_ID } from "../config/metrics";
import { POSITION_KPI_PROFILES_BY_POSITION, POSITION_KPI_STYLES_BY_ID } from "../config/profiles";
import { normalizeMetricValue } from "../normalization/engine";
import type {
    DerivedPlayerMetricRow,
    ExcludedMetricTrace,
    KpiDefinition,
    KpiDirection,
    KpiOptaMappingTrace,
    LinearClampedScoreTransformationParams,
    MetricScoreStatus,
    MetricScoreTrace,
    NormalizationMethodId,
    PlayStyle,
    PositionId,
    PositionScoreRow,
    ScoreExplainability,
    ScoreTransformationStrategyId,
    ScoreTransformationTrace,
    ZScoreAdjustment,
} from "../domain/types";

const DEFAULT_TRANSFORMATION_PARAMS: LinearClampedScoreTransformationParams = {
    zClampMin: -3,
    zClampMax: 3,
    minOutputScore: 0,
    maxOutputScore: 100,
};

export interface ScoringValidityPolicy {
    minSampleSize: number;
    zeroVariance: "exclude" | "neutral";
    insufficientSample: "exclude" | "neutral";
}

export interface ScoreRowsOptions {
    cohortRows?: DerivedPlayerMetricRow[];
    transformationStrategy?: ScoreTransformationStrategyId;
    transformationParams?: Partial<LinearClampedScoreTransformationParams>;
    validityPolicy?: Partial<ScoringValidityPolicy>;
}

interface MetricSeriesStats {
    mean: number | null;
    stdDev: number | null;
    sampleSize: number;
}

interface TransformationStrategy {
    id: ScoreTransformationStrategyId;
    transform(zScore: number, params?: Partial<LinearClampedScoreTransformationParams>): number;
    resolveParams(params?: Partial<LinearClampedScoreTransformationParams>): LinearClampedScoreTransformationParams;
}

const DEFAULT_VALIDITY_POLICY: ScoringValidityPolicy = {
    minSampleSize: 2,
    zeroVariance: "exclude",
    insufficientSample: "exclude",
};

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

function mean(values: number[]): number | null {
    if (!values.length) return null;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function stdDev(values: number[], average: number | null): number | null {
    if (!values.length || average === null) return null;
    const variance =
        values.reduce((sum, value) => sum + (value - average) ** 2, 0) / values.length;
    return Math.sqrt(variance);
}

export function linearMapAndClamp(
    value: number,
    params: LinearClampedScoreTransformationParams = DEFAULT_TRANSFORMATION_PARAMS
): number {
    if (params.zClampMax === params.zClampMin) {
        return (params.minOutputScore + params.maxOutputScore) / 2;
    }

    const clampedZ = clamp(value, params.zClampMin, params.zClampMax);
    const inputRange = params.zClampMax - params.zClampMin;
    const outputRange = params.maxOutputScore - params.minOutputScore;
    return params.minOutputScore + ((clampedZ - params.zClampMin) / inputRange) * outputRange;
}

export const LINEAR_CLAMPED_TRANSFORMATION: TransformationStrategy = {
    id: "linear_clamped",
    resolveParams(params = {}) {
        return {
            ...DEFAULT_TRANSFORMATION_PARAMS,
            ...params,
        };
    },
    transform(zScore, params = {}) {
        return linearMapAndClamp(zScore, this.resolveParams(params));
    },
};

const SCORE_TRANSFORMATIONS: Record<ScoreTransformationStrategyId, TransformationStrategy> = {
    linear_clamped: LINEAR_CLAMPED_TRANSFORMATION,
};

function resolveValidityPolicy(policy: Partial<ScoringValidityPolicy> = {}): ScoringValidityPolicy {
    return {
        ...DEFAULT_VALIDITY_POLICY,
        ...policy,
    };
}

function resolveTransformation(options: ScoreRowsOptions = {}): ScoreTransformationTrace {
    const strategy = options.transformationStrategy ?? "linear_clamped";
    const transformer = SCORE_TRANSFORMATIONS[strategy];

    return {
        strategy,
        params: transformer.resolveParams(options.transformationParams),
    };
}

function transformZScoreTo100(zScore: number, transformation: ScoreTransformationTrace): number {
    return SCORE_TRANSFORMATIONS[transformation.strategy].transform(zScore, transformation.params);
}

function buildMetricSeriesStats(
    rows: DerivedPlayerMetricRow[],
    metric: KpiDefinition,
    normalizationMethod: NormalizationMethodId
): MetricSeriesStats {
    const values = rows
        .map((row) => normalizeMetricValue(row, metric, normalizationMethod))
        .filter((result) => result.available && result.normalizedValue !== null)
        .map((result) => result.normalizedValue as number);

    const average = mean(values);

    return {
        mean: average,
        stdDev: stdDev(values, average),
        sampleSize: values.length,
    };
}

function adjustDirection(zScore: number, direction: KpiDirection): {
    zScoreAdjusted: number;
    adjustmentApplied: ZScoreAdjustment;
} {
    if (direction === "negative") {
        return {
            zScoreAdjusted: -zScore,
            adjustmentApplied: "inverted_negative_metric",
        };
    }

    return {
        zScoreAdjusted: zScore,
        adjustmentApplied: "none",
    };
}

function shouldUseNeutralContribution(
    status: MetricScoreStatus,
    policy: ScoringValidityPolicy
): boolean {
    return (
        (status === "zero_variance" && policy.zeroVariance === "neutral") ||
        (status === "insufficient_sample" && policy.insufficientSample === "neutral")
    );
}

function buildUnavailableTrace(
    metric: KpiDefinition,
    styleMetric: PlayStyle["metrics"][number],
    status: MetricScoreStatus,
    reason: string,
    stats: MetricSeriesStats,
    options: {
        rawValue?: number | null;
        normalizedValue?: number | null;
        denominator?: number | null;
        denominatorLabel?: string;
        normalizationFormula?: string | null;
        mappingTrace?: KpiOptaMappingTrace | null;
        transformation: ScoreTransformationTrace;
        warnings?: string[];
    }
): MetricScoreTrace {
    return {
        metricId: metric.id,
        metricLabel: metric.defaultLabel,
        mappingTrace: options.mappingTrace ?? null,
        rawValue: options.rawValue ?? null,
        normalizedValue: options.normalizedValue ?? null,
        denominator: options.denominator ?? null,
        denominatorLabel: options.denominatorLabel,
        normalizationFormula: options.normalizationFormula ?? null,
        mean: stats.mean,
        stdDev: stats.stdDev,
        cohortMean: stats.mean,
        cohortStdDev: stats.stdDev,
        sampleSize: stats.sampleSize,
        zScore: null,
        adjustedZScore: null,
        zScoreRaw: null,
        zScoreAdjusted: null,
        adjustmentApplied: "none",
        score0To100: null,
        metricScore0To100: null,
        weight: styleMetric.weight,
        contribution: null,
        weightedContribution: null,
        direction: styleMetric.direction,
        available: false,
        status,
        unavailableReason: reason,
        warnings: options.warnings ?? [],
    };
}

function buildMetricTrace(
    row: DerivedPlayerMetricRow,
    metric: KpiDefinition,
    styleMetric: PlayStyle["metrics"][number],
    normalizationMethod: NormalizationMethodId,
    stats: MetricSeriesStats,
    transformation: ScoreTransformationTrace,
    policy: ScoringValidityPolicy
): MetricScoreTrace {
    const normalized = normalizeMetricValue(row, metric, normalizationMethod);
    const mappingTrace = row.mapping_traces?.[metric.id] ?? null;

    if (!normalized.available || normalized.normalizedValue === null) {
        return buildUnavailableTrace(
            metric,
            styleMetric,
            "unavailable",
            normalized.unavailableReason || `No usable normalized value is available for ${metric.defaultLabel}.`,
            stats,
            {
                rawValue: normalized.rawValue,
                normalizedValue: normalized.normalizedValue,
                denominator: normalized.denominator,
                denominatorLabel: normalized.denominatorLabel,
                normalizationFormula: normalized.formula,
                mappingTrace,
                transformation,
                warnings: normalized.warnings,
            }
        );
    }

    if (stats.sampleSize < policy.minSampleSize) {
        const status: MetricScoreStatus = "insufficient_sample";
        const reason = `${metric.defaultLabel} was excluded because cohort sample size ${stats.sampleSize} is below the minimum ${policy.minSampleSize}.`;
        if (!shouldUseNeutralContribution(status, policy)) {
            return buildUnavailableTrace(metric, styleMetric, status, reason, stats, {
                rawValue: normalized.rawValue,
                normalizedValue: normalized.normalizedValue,
                denominator: normalized.denominator,
                denominatorLabel: normalized.denominatorLabel,
                normalizationFormula: normalized.formula,
                mappingTrace,
                transformation,
                warnings: [...normalized.warnings, reason],
            });
        }
    }

    if (stats.stdDev === null || stats.stdDev === 0 || stats.mean === null) {
        const status: MetricScoreStatus = "zero_variance";
        const reason = `${metric.defaultLabel} was excluded because the cohort has zero variance.`;
        if (!shouldUseNeutralContribution(status, policy)) {
            return buildUnavailableTrace(metric, styleMetric, status, reason, stats, {
                rawValue: normalized.rawValue,
                normalizedValue: normalized.normalizedValue,
                denominator: normalized.denominator,
                denominatorLabel: normalized.denominatorLabel,
                normalizationFormula: normalized.formula,
                mappingTrace,
                transformation,
                warnings: [...normalized.warnings, reason],
            });
        }
    }

    const zScoreRaw =
        stats.mean === null || stats.stdDev === null || stats.stdDev === 0
            ? 0
            : (normalized.normalizedValue - stats.mean) / stats.stdDev;
    const { zScoreAdjusted, adjustmentApplied } = adjustDirection(zScoreRaw, styleMetric.direction);
    const weightedContribution = zScoreAdjusted * styleMetric.weight;
    const metricScore0To100 = transformZScoreTo100(zScoreAdjusted, transformation);

    return {
        metricId: metric.id,
        metricLabel: metric.defaultLabel,
        mappingTrace,
        rawValue: normalized.rawValue,
        normalizedValue: normalized.normalizedValue,
        denominator: normalized.denominator,
        denominatorLabel: normalized.denominatorLabel,
        normalizationFormula: normalized.formula,
        mean: stats.mean,
        stdDev: stats.stdDev,
        cohortMean: stats.mean,
        cohortStdDev: stats.stdDev,
        sampleSize: stats.sampleSize,
        zScore: zScoreRaw,
        adjustedZScore: zScoreAdjusted,
        zScoreRaw,
        zScoreAdjusted,
        adjustmentApplied,
        score0To100: metricScore0To100,
        metricScore0To100,
        weight: styleMetric.weight,
        contribution: weightedContribution,
        weightedContribution,
        direction: styleMetric.direction,
        available: true,
        status: "ok",
        unavailableReason: null,
        warnings: normalized.warnings,
    };
}

function buildExcludedMetrics(traces: MetricScoreTrace[]): ExcludedMetricTrace[] {
    return traces
        .filter((trace) => trace.status !== "ok")
        .map((trace) => ({
            metricId: trace.metricId,
            metricLabel: trace.metricLabel,
            weight: trace.weight,
            status: trace.status,
            reason: trace.unavailableReason || "Metric was excluded from the weighted z-score aggregation.",
        }));
}

function buildExplainability(
    traces: MetricScoreTrace[],
    transformation: ScoreTransformationTrace,
    compositeZScore: number | null,
    finalScore0To100: number | null
): ScoreExplainability {
    const usedTraces = traces.filter((trace) => trace.status === "ok" && trace.weightedContribution !== null);
    const excludedMetrics = buildExcludedMetrics(traces);

    return {
        totalMetricsConfigured: traces.length,
        totalMetricsUsed: usedTraces.length,
        excludedMetrics,
        usedWeightsSum: usedTraces.reduce((sum, trace) => sum + trace.weight, 0),
        compositeZScore,
        finalScore0To100,
        transformation,
        metricTraces: traces,
    };
}

export function scoreRowsForStyle(
    rows: DerivedPlayerMetricRow[],
    style: PlayStyle,
    metricsById: Record<string, KpiDefinition>,
    normalizationMethod: NormalizationMethodId,
    options: ScoreRowsOptions = {}
): MetricScoreTrace[][] {
    const transformation = resolveTransformation(options);
    const policy = resolveValidityPolicy(options.validityPolicy);
    const metricStats = new Map<string, MetricSeriesStats>();
    const cohortRows = options.cohortRows ?? rows;

    for (const styleMetric of style.metrics) {
        const metric = metricsById[styleMetric.metricId];
        if (!metric) continue;
        metricStats.set(styleMetric.metricId, buildMetricSeriesStats(cohortRows, metric, normalizationMethod));
    }

    return rows.map((row) =>
        style.metrics
            .map((styleMetric) => {
                const metric = metricsById[styleMetric.metricId];
                if (!metric) return null;
                return buildMetricTrace(
                    row,
                    metric,
                    styleMetric,
                    normalizationMethod,
                    metricStats.get(styleMetric.metricId) ?? { mean: null, stdDev: null, sampleSize: 0 },
                    transformation,
                    policy
                );
            })
            .filter((trace): trace is MetricScoreTrace => trace !== null)
    );
}

export function scoreRowsForPosition(
    rows: DerivedPlayerMetricRow[],
    positionId: PositionId,
    styleId: string,
    normalizationMethod: NormalizationMethodId,
    options: ScoreRowsOptions = {}
): PositionScoreRow[] {
    const profile = POSITION_KPI_PROFILES_BY_POSITION[positionId];
    const style = POSITION_KPI_STYLES_BY_ID[styleId];

    if (!profile || !style) {
        return [];
    }

    const transformation = resolveTransformation(options);
    const tracesByRow = scoreRowsForStyle(
        rows,
        style,
        POSITION_KPI_METRICS_BY_ID,
        normalizationMethod,
        options
    );

    return rows.map((row, index) => {
        const traces = tracesByRow[index] ?? [];
        const usedTraces = traces.filter((trace) => trace.status === "ok" && trace.weightedContribution !== null);
        const usedWeightsSum = usedTraces.reduce((sum, trace) => sum + trace.weight, 0);
        const weightedZTotal = usedTraces.reduce(
            (sum, trace) => sum + (trace.weightedContribution ?? 0),
            0
        );
        const compositeZScore = usedWeightsSum > 0 ? weightedZTotal / usedWeightsSum : null;
        const finalScore0To100 =
            compositeZScore !== null ? transformZScoreTo100(compositeZScore, transformation) : null;
        const explainability = buildExplainability(
            traces,
            transformation,
            compositeZScore,
            finalScore0To100
        );

        return {
            playerUid: row.player_uid,
            playerId: row.player_id,
            playerImageId: null,
            playerName: row.player_display_name,
            teamName: row.team_name,
            teamId: row.team_id,
            teamUid: row.team_uid,
            teamStyleSimilarityToBrentford: null,
            leagueName: row.league_name,
            leagueId: row.league_id,
            season: row.season,
            positionId,
            positionLabel: profile.position.defaultLabel,
            styleId: style.id,
            styleLabel: style.defaultLabel,
            normalizationMethod,
            aggregateScore: finalScore0To100,
            aggregateWeight: usedWeightsSum,
            totalMetricsConfigured: traces.length,
            totalMetricsUsed: usedTraces.length,
            excludedMetrics: explainability.excludedMetrics,
            usedWeightsSum,
            compositeZScore,
            finalScore0To100,
            transformationStrategy: transformation.strategy,
            transformationParams: transformation.params,
            explainability,
            availableMetricCount: usedTraces.length,
            unavailableMetricCount: traces.length - usedTraces.length,
            context: row.context,
            traces,
        };
    });
}
