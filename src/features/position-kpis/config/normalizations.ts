import type { NormalizationMethod } from "../domain/types";

export const NORMALIZATION_METHODS: NormalizationMethod[] = [
    {
        id: "per90",
        code: "PER_90",
        labelKey: "positionKpis.normalization.per90",
        defaultLabel: "Per 90",
        descriptionKey: "positionKpis.normalization.per90.description",
        defaultDescription: "Default assumption: raw value divided by minutes played, multiplied by 90. The denominator can be adjusted as data contracts mature.",
        scale: 90,
        denominatorLabel: "minutes played",
        formula: "rawValue / minutes_played * 90",
        denominatorField: "minutes_played",
    },
    {
        id: "per90_real",
        code: "PER_90_REAL",
        labelKey: "positionKpis.normalization.per90Real",
        defaultLabel: "Per 90 Real",
        descriptionKey: "positionKpis.normalization.per90Real.description",
        defaultDescription: "Default assumption: raw value divided by real player or team match minutes, multiplied by 90. Exact real-time source remains configurable.",
        scale: 90,
        denominatorLabel: "real minutes played",
        formula: "rawValue / minutes_played_real * 90",
        denominatorField: "minutes_played_real",
    },
    {
        id: "effective_play_time",
        code: "PER_EFFECTIVE_PLAY",
        labelKey: "positionKpis.normalization.effectivePlayTime",
        defaultLabel: "Per Effective Play Time",
        descriptionKey: "positionKpis.normalization.effectivePlayTime.description",
        defaultDescription: "Default assumption: raw value divided by effective play time, multiplied by 90. The effective-play denominator is intentionally configurable.",
        scale: 90,
        denominatorLabel: "effective play time",
        formula: "rawValue / effective_play_time * 90",
        denominatorField: "effective_play_time",
    },
    {
        id: "own_possession_effective",
        code: "PER_EFFECTIVE_POSSESSION",
        labelKey: "positionKpis.normalization.ownPossessionEffective",
        defaultLabel: "Per Own Possession Effective Time",
        descriptionKey: "positionKpis.normalization.ownPossessionEffective.description",
        defaultDescription: "Default assumption: raw value divided by effective own-possession minutes, multiplied by 90. Possession rules can be replaced later.",
        scale: 90,
        denominatorLabel: "own-possession effective time",
        formula: "rawValue / own_possession_effective_time * 90",
        denominatorField: "own_possession_effective_time",
    },
    {
        id: "per100_actions",
        code: "PER_100_ACTIONS",
        labelKey: "positionKpis.normalization.per100Actions",
        defaultLabel: "Per 100 Actions",
        descriptionKey: "positionKpis.normalization.per100Actions.description",
        defaultDescription: "Default assumption: raw value divided by relevant actions, multiplied by 100. The action denominator remains configurable.",
        scale: 100,
        denominatorLabel: "total actions",
        formula: "rawValue / actions_total * 100",
        denominatorField: "actions_total",
    },
];

export const NORMALIZATION_METHODS_BY_ID = Object.fromEntries(
    NORMALIZATION_METHODS.map((method) => [method.id, method])
);
