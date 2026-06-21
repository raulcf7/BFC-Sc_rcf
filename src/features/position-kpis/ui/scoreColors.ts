export type ScoreToneLabel = "no-score" | "poor" | "low" | "average" | "good" | "elite";
export type StyleFitToneLabel = "no-fit" | "low-fit" | "medium-fit" | "high-fit" | "excellent-fit";

interface ScoreTone {
    label: ScoreToneLabel;
    badgeClass: string;
    textClass: string;
    subtleClass: string;
}

interface StyleFitTone {
    label: StyleFitToneLabel;
    subtleClass: string;
}

const SCORE_TONES: Record<ScoreToneLabel, ScoreTone> = {
    "no-score": {
        label: "no-score",
        badgeClass: "bg-slate-100 text-slate-400 ring-slate-200",
        textClass: "text-slate-400",
        subtleClass: "bg-slate-50 text-slate-400",
    },
    poor: {
        label: "poor",
        badgeClass: "bg-red-700 text-white ring-red-900/15 shadow-red-200",
        textClass: "text-red-700",
        subtleClass: "bg-red-50 text-red-800",
    },
    low: {
        label: "low",
        badgeClass: "bg-orange-500 text-white ring-orange-700/20 shadow-orange-200",
        textClass: "text-orange-600",
        subtleClass: "bg-orange-50 text-orange-800",
    },
    average: {
        label: "average",
        badgeClass: "bg-slate-100 text-slate-900 ring-slate-300",
        textClass: "text-slate-800",
        subtleClass: "bg-slate-50 text-slate-700",
    },
    good: {
        label: "good",
        badgeClass: "bg-emerald-200 text-emerald-950 ring-emerald-400/50",
        textClass: "text-emerald-700",
        subtleClass: "bg-emerald-50 text-emerald-800",
    },
    elite: {
        label: "elite",
        badgeClass: "bg-emerald-700 text-white ring-emerald-900/20 shadow-emerald-200",
        textClass: "text-emerald-800",
        subtleClass: "bg-emerald-50 text-emerald-900",
    },
};

const STYLE_FIT_TONES: Record<StyleFitToneLabel, StyleFitTone> = {
    "no-fit": {
        label: "no-fit",
        subtleClass: "bg-slate-50 text-slate-400 ring-slate-200",
    },
    "low-fit": {
        label: "low-fit",
        subtleClass: "bg-red-50 text-red-700 ring-red-200",
    },
    "medium-fit": {
        label: "medium-fit",
        subtleClass: "bg-amber-50 text-amber-700 ring-amber-200",
    },
    "high-fit": {
        label: "high-fit",
        subtleClass: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    },
    "excellent-fit": {
        label: "excellent-fit",
        subtleClass: "bg-indigo-50 text-indigo-700 ring-indigo-200",
    },
};

export function getScoreTone(score: number | null): ScoreTone {
    if (score === null || Number.isNaN(score)) {
        return SCORE_TONES["no-score"];
    }

    if (score < 40) {
        return SCORE_TONES.poor;
    }

    if (score < 50) {
        return SCORE_TONES.low;
    }

    if (score < 60) {
        return SCORE_TONES.average;
    }

    if (score < 75) {
        return SCORE_TONES.good;
    }

    return SCORE_TONES.elite;
}

export function getStyleFitTone(styleFit: number | null): StyleFitTone {
    if (styleFit === null || Number.isNaN(styleFit)) {
        return STYLE_FIT_TONES["no-fit"];
    }

    if (styleFit < 60) {
        return STYLE_FIT_TONES["low-fit"];
    }

    if (styleFit < 75) {
        return STYLE_FIT_TONES["medium-fit"];
    }

    if (styleFit < 85) {
        return STYLE_FIT_TONES["high-fit"];
    }

    return STYLE_FIT_TONES["excellent-fit"];
}
