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

const { linearMapAndClamp, scoreRowsForPosition } = require("./engine.ts");

function buildRow(playerName, metrics, contextOverrides = {}) {
    return {
        player_uid: playerName,
        player_id: playerName,
        player_name: playerName,
        player_display_name: playerName,
        team_uid: "team",
        team_id: "team",
        team_name: "Team",
        league_uid: "league",
        league_id: "league",
        league_name: "League",
        season: "2025-2026",
        provider_league: "Provider",
        primary_position_raw: "Midfielder",
        position_bucket: "midfielder",
        context: {
            matches: 1,
            starts: 1,
            minutes_played: 90,
            minutes_played_real: 90,
            actions_total: 100,
            effective_play_time: 90,
            own_possession_effective_time: 90,
            clean_sheets: 0,
            goals_conceded: 0,
            shots_against: 0,
            ...contextOverrides,
        },
        metrics,
        unresolved: {},
    };
}

function scoreMidfielder(rows, options = {}) {
    return scoreRowsForPosition(rows, "midfielder", "midfielder.deep-lying-playmaker", "per90", options);
}

test("linear_clamped transformation maps z-score distance to 0-100", () => {
    assert.equal(linearMapAndClamp(0), 50);
    assert.equal(Number(linearMapAndClamp(1).toFixed(1)), 66.7);
    assert.equal(Number(linearMapAndClamp(2).toFixed(1)), 83.3);
    assert.equal(linearMapAndClamp(3), 100);
    assert.equal(Number(linearMapAndClamp(-1).toFixed(1)), 33.3);
    assert.equal(Number(linearMapAndClamp(-2).toFixed(1)), 16.7);
    assert.equal(linearMapAndClamp(-3), 0);
});

test("linear_clamped transformation saturates at configured extremes", () => {
    assert.equal(linearMapAndClamp(9), 100);
    assert.equal(linearMapAndClamp(-9), 0);
});

test("positive KPI calculates raw z-score and visual metric score", () => {
    const rows = [
        buildRow("Low", { interceptions: 10, ball_losses: 5 }),
        buildRow("Middle", { interceptions: 20, ball_losses: 10 }),
        buildRow("High", { interceptions: 30, ball_losses: 15 }),
    ];

    const [low] = scoreMidfielder(rows);
    const trace = low.traces.find((candidate) => candidate.metricId === "interceptions");

    assert.equal(trace.status, "ok");
    assert.equal(trace.normalizedValue, 10);
    assert.equal(trace.cohortMean, 20);
    assert.equal(Number(trace.cohortStdDev.toFixed(3)), 8.165);
    assert.equal(Number(trace.zScoreRaw.toFixed(3)), -1.225);
    assert.equal(trace.adjustmentApplied, "none");
    assert.equal(Number(trace.metricScore0To100.toFixed(1)), 29.6);
});

test("negative KPI inverts z-score before weighted contribution", () => {
    const rows = [
        buildRow("LowLoss", { interceptions: 20, ball_losses: 5 }),
        buildRow("MidLoss", { interceptions: 20, ball_losses: 10 }),
        buildRow("HighLoss", { interceptions: 20, ball_losses: 15 }),
    ];

    const [lowLoss] = scoreMidfielder(rows);
    const trace = lowLoss.traces.find((candidate) => candidate.metricId === "ball_losses");

    assert.equal(trace.status, "ok");
    assert.equal(Number(trace.zScoreRaw.toFixed(3)), -1.225);
    assert.equal(Number(trace.zScoreAdjusted.toFixed(3)), 1.225);
    assert.equal(trace.adjustmentApplied, "inverted_negative_metric");
    assert.equal(Number(trace.weightedContribution.toFixed(3)), 3.674);
});

test("zero variance metrics are explicitly excluded by default", () => {
    const rows = [
        buildRow("A", { interceptions: 10 }),
        buildRow("B", { interceptions: 10 }),
        buildRow("C", { interceptions: 10 }),
    ];

    const [row] = scoreMidfielder(rows);
    const trace = row.traces.find((candidate) => candidate.metricId === "interceptions");

    assert.equal(trace.status, "zero_variance");
    assert.equal(trace.weightedContribution, null);
    assert.match(trace.unavailableReason, /zero variance/);
});

test("insufficient sample metrics are explicitly excluded by default", () => {
    const [row] = scoreMidfielder([buildRow("Solo", { interceptions: 10 })]);
    const trace = row.traces.find((candidate) => candidate.metricId === "interceptions");

    assert.equal(trace.status, "insufficient_sample");
    assert.equal(row.totalMetricsUsed, 0);
    assert.equal(row.finalScore0To100, null);
});

test("invalid metrics are excluded and valid weights are renormalized", () => {
    const rows = [
        buildRow("Low", { interceptions: 10, ball_losses: 5 }),
        buildRow("Middle", { interceptions: 20, ball_losses: 10 }),
        buildRow("High", { interceptions: 30, ball_losses: 15 }),
    ];

    const [row] = scoreMidfielder(rows);

    assert.equal(row.totalMetricsConfigured, 8);
    assert.equal(row.totalMetricsUsed, 2);
    assert.equal(row.usedWeightsSum, 6);
    assert.equal(row.excludedMetrics.length, 6);
});

test("composite z-score is the weighted average of adjusted KPI z-scores", () => {
    const rows = [
        buildRow("Player", { interceptions: 10, ball_losses: 5 }),
        buildRow("Middle", { interceptions: 20, ball_losses: 10 }),
        buildRow("High", { interceptions: 30, ball_losses: 15 }),
    ];

    const [player] = scoreMidfielder(rows);

    assert.equal(Number(player.compositeZScore.toFixed(3)), 0);
    assert.equal(Number(player.finalScore0To100.toFixed(1)), 50);
    assert.equal(player.aggregateScore, player.finalScore0To100);
});

test("score final explainability is internally consistent", () => {
    const rows = [
        buildRow("Player", { interceptions: 30, ball_losses: 5 }),
        buildRow("Middle", { interceptions: 20, ball_losses: 10 }),
        buildRow("Low", { interceptions: 10, ball_losses: 15 }),
    ];

    const [player] = scoreMidfielder(rows);

    assert.equal(player.explainability.totalMetricsConfigured, player.totalMetricsConfigured);
    assert.equal(player.explainability.totalMetricsUsed, player.totalMetricsUsed);
    assert.equal(player.explainability.usedWeightsSum, player.usedWeightsSum);
    assert.equal(player.explainability.compositeZScore, player.compositeZScore);
    assert.equal(player.explainability.finalScore0To100, player.finalScore0To100);
    assert.equal(player.transformationStrategy, "linear_clamped");
    assert.deepEqual(player.transformationParams, {
        zClampMin: -3,
        zClampMax: 3,
        minOutputScore: 0,
        maxOutputScore: 100,
    });
});

test("metric traces preserve Opta mapping trace metadata from snapshots", () => {
    const rows = [
        {
            ...buildRow("Low", { interceptions: 10, ball_losses: 5 }),
            mapping_traces: {
                interceptions: {
                    kpi_id: "interceptions",
                    status: "mapped",
                    kind: "direct",
                    source_fields: ["interceptions"],
                    source_events: ["interception"],
                    formula: "sum(interceptions)",
                    notes: ["Fixture-level events aggregated per player."],
                    todo: null,
                },
            },
        },
        buildRow("Middle", { interceptions: 20, ball_losses: 10 }),
        buildRow("High", { interceptions: 30, ball_losses: 15 }),
    ];

    const [low] = scoreMidfielder(rows);
    const trace = low.traces.find((candidate) => candidate.metricId === "interceptions");

    assert.equal(trace.status, "ok");
    assert.equal(trace.mappingTrace.status, "mapped");
    assert.equal(trace.mappingTrace.kind, "direct");
    assert.deepEqual(trace.mappingTrace.source_fields, ["interceptions"]);
    assert.deepEqual(trace.mappingTrace.source_events, ["interception"]);
    assert.equal(trace.mappingTrace.formula, "sum(interceptions)");
});
