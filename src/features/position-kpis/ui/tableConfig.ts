import { POSITION_KPI_METRICS_BY_ID } from "../config/metrics";
import type { KpiWeight } from "../domain/types";

export type PositionKpiViewMode = "score" | "raw" | "normalized" | "all";
export type PositionKpiDensity = "compact" | "detailed";

export interface PositionTableColumn {
    id: string;
    label: string;
    sortable: boolean;
    description?: string;
    minWidthClass?: string;
}

export interface PositionMetricColumn extends PositionTableColumn {
    metricId: string;
    weight: number;
    direction: string;
}

export const POSITION_BASE_COLUMNS: PositionTableColumn[] = [
    {
        id: "playerName",
        label: "Player",
        sortable: true,
        minWidthClass: "min-w-[220px]",
    },
    {
        id: "teamName",
        label: "Team",
        sortable: true,
        minWidthClass: "min-w-[160px]",
    },
    {
        id: "leagueName",
        label: "Competition",
        sortable: true,
        minWidthClass: "min-w-[160px]",
    },
    {
        id: "minutes",
        label: "Minutes",
        sortable: true,
        description: "Standard minutes played from the derived KPI snapshot.",
        minWidthClass: "min-w-[100px]",
    },
    {
        id: "aggregateScore",
        label: "Position Score",
        sortable: true,
        description: "Final score from weighted z-score aggregation, transformed with linear_clamped.",
        minWidthClass: "min-w-[140px]",
    },
    {
        id: "teamStyleSimilarityToBrentford",
        label: "BFC Style Fit",
        sortable: true,
        description: "Similarity between the player's current team playing style and Brentford FC's playing style. Informational only; not included in Position Score.",
        minWidthClass: "min-w-[130px]",
    },
];

export function buildMetricColumns(metrics: KpiWeight[]): PositionMetricColumn[] {
    return metrics.map((styleMetric) => {
        const metric = POSITION_KPI_METRICS_BY_ID[styleMetric.metricId];

        return {
            id: styleMetric.metricId,
            metricId: styleMetric.metricId,
            label: metric?.defaultLabel || styleMetric.metricId,
            sortable: true,
            description: metric?.defaultDescription,
            weight: styleMetric.weight,
            direction: styleMetric.direction,
            minWidthClass: "min-w-[170px]",
        };
    });
}
