export type PositionId =
    | "goalkeeper"
    | "centre-back"
    | "full-back"
    | "midfielder"
    | "winger"
    | "forward";

export type KpiDirection = "positive" | "negative";
export type MetricDirection = KpiDirection;

export type NormalizationMethodId =
    | "per90"
    | "per90_real"
    | "effective_play_time"
    | "own_possession_effective"
    | "per100_actions";

export type NormalizationMethodCode =
    | "PER_90"
    | "PER_90_REAL"
    | "PER_EFFECTIVE_PLAY"
    | "PER_EFFECTIVE_POSSESSION"
    | "PER_100_ACTIONS";

export type MetricSourceKind = "eventing_base" | "derived" | "unresolved";
export type KpiOptaMappingStatus = "mapped" | "partial" | "unavailable";
export type KpiOptaMappingKind = "direct" | "derived" | "percentage" | "ratio";

export type KpiValueType = "count" | "percentage" | "rate" | "derived";
export type MetricValueType = KpiValueType;

export type MetricId = string;
export type PlayStyleId = string;

export interface Position {
    id: PositionId;
    labelKey: string;
    defaultLabel: string;
    descriptionKey: string;
    defaultDescription: string;
    defaultStyleId: PlayStyleId;
}

export interface KpiDefinition {
    id: MetricId;
    key: string;
    label: string;
    labelKey: string;
    defaultLabel: string;
    descriptionKey?: string;
    defaultDescription?: string;
    sourceKind: MetricSourceKind;
    extractorId: string;
    supportedNormalizations: NormalizationMethodId[];
    requiresNormalization: boolean;
    defaultDirection: KpiDirection;
    valueType: KpiValueType;
    isDerived: boolean;
    format: "number" | "percent" | "decimal";
}

export interface KpiWeight {
    metricId: MetricId;
    weight: 1 | 2 | 3 | 4 | 5;
    direction: KpiDirection;
}

export interface PlayStyle {
    id: PlayStyleId;
    positionId: PositionId;
    labelKey: string;
    defaultLabel: string;
    metrics: KpiWeight[];
}

export interface NormalizationMethod {
    id: NormalizationMethodId;
    code: NormalizationMethodCode;
    labelKey: string;
    defaultLabel: string;
    descriptionKey: string;
    defaultDescription: string;
    scale: number;
    denominatorLabel: string;
    formula: string;
    denominatorField:
        | "minutes_played"
        | "minutes_played_real"
        | "effective_play_time"
        | "own_possession_effective_time"
        | "actions_total";
}

export interface PositionKpiProfile {
    position: Position;
    styles: PlayStyle[];
}

export interface DerivedPlayerMetricContext {
    matches: number;
    starts: number;
    minutes_played: number;
    minutes_played_real: number;
    actions_total: number;
    effective_play_time: number | null;
    own_possession_effective_time: number | null;
    clean_sheets: number;
    goals_conceded: number;
    shots_against: number;
}

export interface KpiOptaMappingTrace {
    kpi_id: MetricId;
    status: KpiOptaMappingStatus;
    kind: KpiOptaMappingKind;
    source_fields: string[];
    source_events: string[];
    formula: string | null;
    notes: string[];
    todo: string | null;
}

export interface DerivedPlayerMetricRow {
    player_uid: string | null;
    player_id: string | null;
    player_name: string;
    player_display_name: string;
    team_uid: string | null;
    team_id: string | null;
    team_name: string;
    league_uid: string | null;
    league_id: string | null;
    league_name: string;
    season: string;
    provider_league: string;
    primary_position_raw: string | null;
    position_bucket: PositionId | null;
    context: DerivedPlayerMetricContext;
    metrics: Record<string, number | null>;
    unresolved: Record<string, string>;
    mapping_traces?: Record<string, KpiOptaMappingTrace>;
}

export interface DerivedSnapshotFile {
    meta: {
        generated_at: string;
        league_id: string | null;
        league_uid: string | null;
        league_name: string;
        season: string;
        provider_league: string;
        rows: number;
        notes?: string[];
    };
    rows: DerivedPlayerMetricRow[];
}

export interface NormalizedMetricResult {
    available: boolean;
    rawValue: number | null;
    normalizedValue: number | null;
    formula: string | null;
    value: number | null;
    reason: string | null;
    unavailableReason: string | null;
    denominator: number | null;
    denominatorLabel?: string;
    warnings: string[];
}

export interface NormalizationContext {
    metricId: MetricId;
    metricLabel: string;
    valueType: KpiValueType;
    requiresNormalization: boolean;
    rawValue: number | null;
    unresolvedReason?: string | null;
    playerLabel?: string;
    context: DerivedPlayerMetricContext;
}

export interface NormalizationDenominator {
    value: number | null;
    label: string;
    source: string;
}

export interface NormalizationStrategyResult {
    available: boolean;
    rawValue: number | null;
    normalizedValue: number | null;
    denominator: number | null;
    denominatorLabel?: string;
    formula: string | null;
    unavailableReason: string | null;
    warnings: string[];
}

export interface NormalizationStrategy {
    methodId: NormalizationMethodId;
    normalize(input: NormalizationContext): NormalizationStrategyResult;
}

export type MetricScoreStatus = "ok" | "insufficient_sample" | "zero_variance" | "unavailable";
export type ZScoreAdjustment = "none" | "inverted_negative_metric";
export type ScoreTransformationStrategyId = "linear_clamped";

export interface LinearClampedScoreTransformationParams {
    zClampMin: number;
    zClampMax: number;
    minOutputScore: number;
    maxOutputScore: number;
}

export interface ScoreTransformationTrace {
    strategy: ScoreTransformationStrategyId;
    params: LinearClampedScoreTransformationParams;
}

export interface ExcludedMetricTrace {
    metricId: MetricId;
    metricLabel: string;
    weight: number;
    status: MetricScoreStatus;
    reason: string;
}

export interface MetricScoreTrace {
    metricId: MetricId;
    metricLabel: string;
    mappingTrace: KpiOptaMappingTrace | null;
    rawValue: number | null;
    normalizedValue: number | null;
    denominator: number | null;
    denominatorLabel?: string;
    normalizationFormula: string | null;
    mean: number | null;
    stdDev: number | null;
    cohortMean: number | null;
    cohortStdDev: number | null;
    sampleSize: number;
    zScore: number | null;
    adjustedZScore: number | null;
    zScoreRaw: number | null;
    zScoreAdjusted: number | null;
    adjustmentApplied: ZScoreAdjustment;
    score0To100: number | null;
    metricScore0To100: number | null;
    weight: number;
    contribution: number | null;
    weightedContribution: number | null;
    direction: MetricDirection;
    available: boolean;
    status: MetricScoreStatus;
    unavailableReason: string | null;
    warnings: string[];
}

export interface ScoreExplainability {
    totalMetricsConfigured: number;
    totalMetricsUsed: number;
    excludedMetrics: ExcludedMetricTrace[];
    usedWeightsSum: number;
    compositeZScore: number | null;
    finalScore0To100: number | null;
    transformation: ScoreTransformationTrace;
    metricTraces: MetricScoreTrace[];
}

export interface PositionScoreRow {
    playerUid: string | null;
    playerId: string | null;
    playerImageId: string | null;
    playerName: string;
    teamName: string;
    teamId: string | null;
    teamUid: string | null;
    teamStyleSimilarityToBrentford: number | null;
    leagueName: string;
    leagueId: string | null;
    season: string;
    positionId: PositionId;
    positionLabel: string;
    styleId: PlayStyleId;
    styleLabel: string;
    normalizationMethod: NormalizationMethodId;
    aggregateScore: number | null;
    aggregateWeight: number;
    totalMetricsConfigured: number;
    totalMetricsUsed: number;
    excludedMetrics: ExcludedMetricTrace[];
    usedWeightsSum: number;
    compositeZScore: number | null;
    finalScore0To100: number | null;
    transformationStrategy: ScoreTransformationStrategyId;
    transformationParams: LinearClampedScoreTransformationParams;
    explainability: ScoreExplainability;
    availableMetricCount: number;
    unavailableMetricCount: number;
    context: DerivedPlayerMetricContext;
    traces: MetricScoreTrace[];
}

export interface PositionCardSummary {
    positionId: PositionId;
    positionLabel: string;
    positionDescription: string;
    styleId: PlayStyleId;
    styleLabel: string;
    styleCount: number;
    primaryKpiCount: number;
    playerCount: number;
}
