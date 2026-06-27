/* eslint-disable @typescript-eslint/no-require-imports */

const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");

const originalResolveFilename = Module._resolveFilename;

require.extensions[".ts"] = function loadTypeScript(module, filename) {
    const source = fs.readFileSync(filename, "utf8");
    const output = ts.transpileModule(source, {
        compilerOptions: {
            esModuleInterop: true,
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2022,
        },
    }).outputText;

    module._compile(output, filename);
};

Module._resolveFilename = function resolveTypeScript(request, parent, isMain, options) {
    try {
        return originalResolveFilename.call(this, request, parent, isMain, options);
    } catch (error) {
        const isRelativeImport = request.startsWith(".") || request.startsWith("/");
        const hasExtension = path.extname(request) !== "";

        if (!isRelativeImport || hasExtension) {
            throw error;
        }

        return originalResolveFilename.call(this, `${request}.ts`, parent, isMain, options);
    }
};

const { normalizeMetricValue, normalizeValue } = require("./engine.ts");

const baseMetric = {
    id: "metric_a",
    key: "metric_a",
    label: "Metric A",
    labelKey: "metric.a",
    defaultLabel: "Metric A",
    sourceKind: "eventing_base",
    extractorId: "metric_a",
    supportedNormalizations: ["per90", "per90_real", "effective_play_time", "own_possession_effective", "per100_actions"],
    requiresNormalization: true,
    defaultDirection: "positive",
    valueType: "count",
    isDerived: false,
    format: "number",
};

const baseRow = {
    player_uid: "player-1",
    player_id: "1",
    player_name: "Player One",
    player_display_name: "Player One",
    team_uid: "team-1",
    team_id: "1",
    team_name: "Team One",
    league_uid: "league-1",
    league_id: "1",
    league_name: "League One",
    season: "2025-2026",
    provider_league: "Provider League",
    primary_position_raw: "Midfielder",
    position_bucket: "midfielder",
    context: {
        matches: 1,
        starts: 1,
        minutes_played: 45,
        minutes_played_real: 50,
        actions_total: 20,
        effective_play_time: 30,
        own_possession_effective_time: 25,
        clean_sheets: 0,
        goals_conceded: 0,
        shots_against: 0,
    },
    metrics: {
        metric_a: 10,
    },
    unresolved: {},
};

function buildContext(overrides = {}) {
    return {
        metricId: "metric_a",
        metricLabel: "Metric A",
        valueType: "count",
        requiresNormalization: true,
        rawValue: 10,
        context: baseRow.context,
        ...overrides,
    };
}

test("normalizes count metrics with the per-90 strategy", () => {
    const result = normalizeMetricValue(baseRow, baseMetric, "per90");

    assert.equal(result.available, true);
    assert.equal(result.rawValue, 10);
    assert.equal(result.normalizedValue, 20);
    assert.equal(result.value, 20);
    assert.equal(result.denominator, 45);
    assert.equal(result.formula, "rawValue / minutes_played * 90");
    assert.deepEqual(result.warnings, []);
});

test("normalizes count metrics with every configured denominator", () => {
    assert.equal(normalizeMetricValue(baseRow, baseMetric, "per90_real").normalizedValue, 18);
    assert.equal(normalizeMetricValue(baseRow, baseMetric, "effective_play_time").normalizedValue, 30);
    assert.equal(normalizeMetricValue(baseRow, baseMetric, "own_possession_effective").normalizedValue, 36);
    assert.equal(normalizeMetricValue(baseRow, baseMetric, "per100_actions").normalizedValue, 50);
});

test("returns an explainable unavailable result when the denominator is missing", () => {
    const result = normalizeValue(
        buildContext({
            context: {
                ...baseRow.context,
                effective_play_time: null,
            },
        }),
        "effective_play_time"
    );

    assert.equal(result.available, false);
    assert.equal(result.normalizedValue, null);
    assert.equal(result.denominator, null);
    assert.match(result.unavailableReason || "", /effective play time is missing/);
    assert.equal(result.reason, result.unavailableReason);
});

test("passes through metrics that do not require normalization", () => {
    const result = normalizeValue(
        buildContext({
            valueType: "percentage",
            requiresNormalization: false,
            rawValue: 0.64,
        }),
        "per90"
    );

    assert.equal(result.available, true);
    assert.equal(result.rawValue, 0.64);
    assert.equal(result.normalizedValue, 0.64);
    assert.equal(result.denominator, null);
    assert.equal(result.formula, "rawValue");
    assert.match(result.warnings[0], /bypassed/);
});

test("rejects unsupported normalization methods before applying strategy", () => {
    const result = normalizeMetricValue(
        baseRow,
        {
            ...baseMetric,
            supportedNormalizations: ["per90"],
        },
        "per100_actions"
    );

    assert.equal(result.available, false);
    assert.equal(result.normalizedValue, null);
    assert.match(result.unavailableReason || "", /does not support per100_actions/);
});
