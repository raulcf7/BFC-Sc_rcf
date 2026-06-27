import { NORMALIZATION_METHODS, NORMALIZATION_METHODS_BY_ID } from "../config/normalizations";
import type {
    DerivedPlayerMetricContext,
    DerivedPlayerMetricRow,
    KpiDefinition,
    NormalizationContext,
    NormalizationDenominator,
    NormalizationMethod,
    NormalizationMethodId,
    NormalizationStrategy,
    NormalizationStrategyResult,
    NormalizedMetricResult,
} from "../domain/types";

type DenominatorAccessor = (
    context: DerivedPlayerMetricContext,
    method: NormalizationMethod
) => NormalizationDenominator;

const DEFAULT_UNNORMALIZED_FORMULA = "rawValue";

function createResult(result: NormalizationStrategyResult): NormalizedMetricResult {
    return {
        ...result,
        value: result.normalizedValue,
        reason: result.unavailableReason,
    };
}

function unavailableResult(
    rawValue: number | null,
    unavailableReason: string,
    options: {
        denominator?: number | null;
        denominatorLabel?: string;
        formula?: string | null;
        warnings?: string[];
    } = {}
): NormalizationStrategyResult {
    return {
        available: false,
        rawValue,
        normalizedValue: null,
        denominator: options.denominator ?? null,
        denominatorLabel: options.denominatorLabel,
        formula: options.formula ?? null,
        unavailableReason,
        warnings: options.warnings ?? [],
    };
}

function passthroughResult(input: NormalizationContext, warnings: string[] = []): NormalizationStrategyResult {
    return {
        available: true,
        rawValue: input.rawValue,
        normalizedValue: input.rawValue,
        denominator: null,
        formula: DEFAULT_UNNORMALIZED_FORMULA,
        unavailableReason: null,
        warnings,
    };
}

function defaultDenominatorAccessor(
    context: DerivedPlayerMetricContext,
    method: NormalizationMethod
): NormalizationDenominator {
    const denominator = context[method.denominatorField];

    return {
        value: denominator ?? null,
        label: method.denominatorLabel,
        source: method.denominatorField,
    };
}

function validateRawValue(input: NormalizationContext): NormalizationStrategyResult | null {
    if (input.rawValue !== null && input.rawValue !== undefined) {
        return null;
    }

    return unavailableResult(
        null,
        input.unresolvedReason || `No ${input.metricLabel.toLowerCase()} value is present in the derived snapshot.`
    );
}

function validateDenominator(
    input: NormalizationContext,
    denominator: NormalizationDenominator,
    method: NormalizationMethod
): NormalizationStrategyResult | null {
    if (denominator.value !== null && denominator.value !== undefined && denominator.value > 0) {
        return null;
    }

    const playerSuffix = input.playerLabel ? ` for ${input.playerLabel}` : "";
    return unavailableResult(
        input.rawValue,
        `${method.defaultLabel} is unavailable because ${denominator.label} is missing${playerSuffix}.`,
        {
            denominator: denominator.value ?? null,
            denominatorLabel: denominator.label,
            formula: method.formula,
        }
    );
}

function createScaledStrategy(
    method: NormalizationMethod,
    getDenominator: DenominatorAccessor = defaultDenominatorAccessor
): NormalizationStrategy {
    return {
        methodId: method.id,
        normalize(input) {
            const rawValueError = validateRawValue(input);
            if (rawValueError) return rawValueError;

            if (!input.requiresNormalization || input.valueType !== "count") {
                return passthroughResult(input, [
                    `${input.metricLabel} is already ${input.valueType}; normalization ${method.code} was bypassed.`,
                ]);
            }

            const denominator = getDenominator(input.context, method);
            const denominatorError = validateDenominator(input, denominator, method);
            if (denominatorError) return denominatorError;

            return {
                available: true,
                rawValue: input.rawValue,
                normalizedValue: ((input.rawValue as number) * method.scale) / (denominator.value as number),
                denominator: denominator.value,
                denominatorLabel: denominator.label,
                formula: method.formula,
                unavailableReason: null,
                warnings: [],
            };
        },
    };
}

export function createNormalizationStrategyRegistry(
    methods: NormalizationMethod[] = NORMALIZATION_METHODS,
    getDenominator: DenominatorAccessor = defaultDenominatorAccessor
): Record<NormalizationMethodId, NormalizationStrategy> {
    return Object.fromEntries(
        methods.map((method) => [method.id, createScaledStrategy(method, getDenominator)])
    ) as Record<NormalizationMethodId, NormalizationStrategy>;
}

export const NORMALIZATION_STRATEGIES = createNormalizationStrategyRegistry();

export function buildNormalizationContext(
    row: DerivedPlayerMetricRow,
    metric: KpiDefinition
): NormalizationContext {
    return {
        metricId: metric.id,
        metricLabel: metric.defaultLabel,
        valueType: metric.valueType,
        requiresNormalization: metric.requiresNormalization,
        rawValue: row.metrics[metric.id] ?? null,
        unresolvedReason: row.unresolved[metric.id] ?? null,
        playerLabel: row.player_display_name,
        context: row.context,
    };
}

export function normalizeValue(
    input: NormalizationContext,
    normalizationMethod: NormalizationMethodId,
    registry: Record<NormalizationMethodId, NormalizationStrategy> = NORMALIZATION_STRATEGIES
): NormalizedMetricResult {
    const strategy = registry[normalizationMethod];

    if (!strategy) {
        return createResult(
            unavailableResult(input.rawValue, `Normalization method ${normalizationMethod} is not registered.`)
        );
    }

    return createResult(strategy.normalize(input));
}

export function normalizeMetricValue(
    row: DerivedPlayerMetricRow,
    metric: KpiDefinition,
    normalizationMethod: NormalizationMethodId
): NormalizedMetricResult {
    if (!metric.supportedNormalizations.includes(normalizationMethod)) {
        return createResult(
            unavailableResult(
                row.metrics[metric.id] ?? null,
                `${metric.defaultLabel} does not support ${normalizationMethod}.`
            )
        );
    }

    const method = NORMALIZATION_METHODS_BY_ID[normalizationMethod];
    if (!method) {
        return createResult(
            unavailableResult(row.metrics[metric.id] ?? null, `Normalization method ${normalizationMethod} is not configured.`)
        );
    }

    return normalizeValue(buildNormalizationContext(row, metric), normalizationMethod);
}
