export function formatNumber(value: number | null, digits = 1): string {
    if (value === null || Number.isNaN(value)) return "—";
    return new Intl.NumberFormat("en-US", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    }).format(value);
}

export function formatPercent(value: number | null, digits = 1): string {
    if (value === null || Number.isNaN(value)) return "—";
    return `${formatNumber(value * 100, digits)}%`;
}

export function formatMetricValue(
    value: number | null,
    format: "number" | "percent" | "decimal",
    digits = 1
): string {
    if (format === "percent") {
        return formatPercent(value, digits);
    }

    if (format === "decimal") {
        return formatNumber(value, 2);
    }

    return formatNumber(value, digits);
}

export function formatScore(value: number | null): string {
    return formatNumber(value, 1);
}
