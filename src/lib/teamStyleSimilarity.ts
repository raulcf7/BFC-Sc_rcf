export type TeamStyleAttackLanes = {
    far_left?: number | null;
    left?: number | null;
    center?: number | null;
    right?: number | null;
    far_right?: number | null;
};

export type TeamStyleEntryLike = {
    direct_speed?: number | null;
    passes_per_sequence?: number | null;
    long_ball_pct?: number | null;
    progressive_pass_pct?: number | null;
    lateral_back_pct?: number | null;
    ppda?: number | null;
    defensive_height?: number | null;
    high_recoveries?: number | null;
    high_recoveries_to_shot?: number | null;
    field_tilt?: number | null;
    xg_per_shot?: number | null;
    xt_total?: number | null;
    deep_completions_cross_pct?: number | null;
    deep_completions_open_play_pct?: number | null;
    deep_completions_set_piece_pct?: number | null;
    attack_lanes?: TeamStyleAttackLanes | null;
};

export const TEAM_STYLE_VECTOR_KEYS = [
    "direct_speed",
    "passes_per_sequence",
    "long_ball_pct",
    "progressive_pass_pct",
    "lateral_back_pct",
    "ppda",
    "defensive_height",
    "high_recoveries",
    "high_recoveries_to_shot",
    "field_tilt",
    "xg_per_shot",
    "xt_total",
    "deep_completions_cross_pct",
    "deep_completions_open_play_pct",
    "deep_completions_set_piece_pct",
] as const;

export const TEAM_STYLE_LANE_KEYS = ["far_left", "left", "center", "right", "far_right"] as const;

const INVERSE_TEAM_STYLE_KEYS = new Set<string>(["ppda", "long_ball_pct"]);
const SIMILARITY_DISTANCE_SCALE = 0.55;

function numberOrZero(value: number | null | undefined): number {
    return Number.isFinite(value) ? Number(value) : 0;
}

export function teamStyleEntryToVector(entry: TeamStyleEntryLike): number[] {
    const scalarValues = TEAM_STYLE_VECTOR_KEYS.map((key) => numberOrZero(entry[key]));
    const laneValues = TEAM_STYLE_LANE_KEYS.map((key) => numberOrZero(entry.attack_lanes?.[key]));
    return [...scalarValues, ...laneValues];
}

export function normalizeTeamStyleVectors(vectors: Map<string, number[]>): Map<string, number[]> {
    const dimensionCount = TEAM_STYLE_VECTOR_KEYS.length + TEAM_STYLE_LANE_KEYS.length;
    const mins = new Array(dimensionCount).fill(Infinity);
    const maxs = new Array(dimensionCount).fill(-Infinity);

    for (const vector of vectors.values()) {
        for (let index = 0; index < dimensionCount; index += 1) {
            const value = numberOrZero(vector[index]);
            mins[index] = Math.min(mins[index], value);
            maxs[index] = Math.max(maxs[index], value);
        }
    }

    const normalized = new Map<string, number[]>();

    for (const [key, vector] of vectors.entries()) {
        normalized.set(
            key,
            vector.map((rawValue, index) => {
                const range = maxs[index] - mins[index];
                if (range === 0) return 50;

                let value = ((numberOrZero(rawValue) - mins[index]) / range) * 100;
                const scalarKey = TEAM_STYLE_VECTOR_KEYS[index];
                if (scalarKey && INVERSE_TEAM_STYLE_KEYS.has(scalarKey)) {
                    value = 100 - value;
                }

                return Math.max(5, Math.min(95, value));
            })
        );
    }

    return normalized;
}

export function euclideanTeamStyleDistance(left: number[], right: number[]): number {
    return Math.sqrt(left.reduce((sum, value, index) => sum + (value - numberOrZero(right[index])) ** 2, 0));
}

export function teamStyleDistanceToSimilarity(distance: number): number {
    return Math.max(0, Math.round(100 - distance * SIMILARITY_DISTANCE_SCALE));
}

export function calculateTeamStyleSimilarities(
    entries: Map<string, TeamStyleEntryLike>,
    referenceKey: string
): Map<string, number> {
    const vectors = new Map<string, number[]>();

    for (const [key, entry] of entries.entries()) {
        vectors.set(key, teamStyleEntryToVector(entry));
    }

    const normalized = normalizeTeamStyleVectors(vectors);
    const referenceVector = normalized.get(referenceKey);
    const similarities = new Map<string, number>();

    if (!referenceVector) {
        return similarities;
    }

    for (const [key, vector] of normalized.entries()) {
        similarities.set(key, teamStyleDistanceToSimilarity(euclideanTeamStyleDistance(referenceVector, vector)));
    }

    return similarities;
}
