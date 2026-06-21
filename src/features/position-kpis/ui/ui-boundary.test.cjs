/* eslint-disable @typescript-eslint/no-require-imports */

require("../test-utils/register-ts.cjs");

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const { buildMetricColumns } = require("./tableConfig.ts");
const { getScoreTone, getStyleFitTone } = require("./scoreColors.ts");
const { POSITION_KPI_STYLES_BY_ID } = require("../config/profiles.ts");

const root = path.resolve(__dirname, "../../../..");

test("table metric columns are derived from style configuration", () => {
    const columns = buildMetricColumns(POSITION_KPI_STYLES_BY_ID["forward.striker"].metrics);
    const nonPenaltyGoals = columns.find((column) => column.metricId === "non_penalty_goals");

    assert.equal(nonPenaltyGoals.label, "Non-Penalty Goals");
    assert.equal(nonPenaltyGoals.weight, 5);
    assert.equal(nonPenaltyGoals.direction, "positive");
    assert.equal(nonPenaltyGoals.sortable, true);
});

test("position detail UI does not hardcode business metric ids or KPI weights", () => {
    const source = fs.readFileSync(path.join(root, "src/features/position-kpis/ui/PositionDetail.tsx"), "utf8");

    assert.equal(source.includes("non_penalty_goals"), false);
    assert.equal(source.includes("passes_ending_in_shot"), false);
    assert.equal(source.includes("weight: 5"), false);
    assert.equal(source.includes("POSITION_KPI_STYLES_BY_ID"), false);
    assert.match(source, /buildMetricColumns\(style\.metrics\)/);
});

test("position detail UI surfaces mapping traces without hardcoded KPI mappings", () => {
    const source = fs.readFileSync(path.join(root, "src/features/position-kpis/ui/PositionDetail.tsx"), "utf8");

    assert.match(source, /mappingTrace/);
    assert.match(source, /Opta mapping/);
    assert.match(source, /Source fields/);
    assert.match(source, /Source events/);
    assert.match(source, /Formula/);
    assert.match(source, /TODO/);
});

test("position detail table exposes an always reachable horizontal scrollbar", () => {
    const detailSource = fs.readFileSync(path.join(root, "src/features/position-kpis/ui/PositionDetail.tsx"), "utf8");
    const frameSource = fs.readFileSync(
        path.join(root, "src/features/position-kpis/ui/HorizontalScrollFrame.tsx"),
        "utf8"
    );

    assert.match(detailSource, /HorizontalScrollFrame/);
    assert.match(frameSource, /fixed bottom-4/);
    assert.match(frameSource, /Floating horizontal table scroll/);
    assert.match(frameSource, /overflow-x-hidden/);
    assert.match(frameSource, /scrollLeft/);
});

test("position detail UI does not render internal data source paths", () => {
    const source = fs.readFileSync(path.join(root, "src/features/position-kpis/ui/PositionDetail.tsx"), "utf8");

    assert.equal(source.includes("Position index source"), false);
    assert.equal(source.includes("detail.sourceRoot"), false);
});

test("score color scale uses distinct intensity bands", () => {
    assert.equal(getScoreTone(null).label, "no-score");
    assert.equal(getScoreTone(39.9).label, "poor");
    assert.equal(getScoreTone(40).label, "low");
    assert.equal(getScoreTone(50).label, "average");
    assert.equal(getScoreTone(60).label, "good");
    assert.equal(getScoreTone(75).label, "elite");

    assert.match(getScoreTone(30).badgeClass, /bg-red-700/);
    assert.match(getScoreTone(45).badgeClass, /bg-orange-500/);
    assert.match(getScoreTone(55).badgeClass, /bg-slate-100/);
    assert.match(getScoreTone(65).badgeClass, /bg-emerald-200/);
    assert.match(getScoreTone(90).badgeClass, /bg-emerald-700/);
    assert.match(getScoreTone(30).textClass, /text-red-700/);
    assert.match(getScoreTone(45).textClass, /text-orange-600/);
    assert.match(getScoreTone(55).textClass, /text-slate-800/);
    assert.match(getScoreTone(65).textClass, /text-emerald-700/);
    assert.match(getScoreTone(90).textClass, /text-emerald-800/);
});

test("BFC style fit color scale uses contextual fit bands", () => {
    assert.equal(getStyleFitTone(null).label, "no-fit");
    assert.equal(getStyleFitTone(59.9).label, "low-fit");
    assert.equal(getStyleFitTone(60).label, "medium-fit");
    assert.equal(getStyleFitTone(75).label, "high-fit");
    assert.equal(getStyleFitTone(85).label, "excellent-fit");

    assert.match(getStyleFitTone(45).subtleClass, /bg-red-50/);
    assert.match(getStyleFitTone(65).subtleClass, /bg-amber-50/);
    assert.match(getStyleFitTone(80).subtleClass, /bg-emerald-50/);
    assert.match(getStyleFitTone(90).subtleClass, /bg-indigo-50/);
});

test("metric score cells use colored text instead of badge backgrounds", () => {
    const source = fs.readFileSync(path.join(root, "src/features/position-kpis/ui/PositionDetail.tsx"), "utf8");

    assert.match(source, /tone\.textClass/);
    assert.match(source, /align-middle text-center/);
    assert.equal(source.includes("min-w-14 justify-center rounded-full"), false);
});

test("position detail table renders player team and league images with fallbacks", () => {
    const source = fs.readFileSync(path.join(root, "src/features/position-kpis/ui/PositionDetail.tsx"), "utf8");

    assert.match(source, /SafeImage/);
    assert.match(source, /getPlayerPhoto/);
    assert.match(source, /getRemotePlayerPhoto/);
    assert.match(source, /getTeamCrest/);
    assert.match(source, /getRemoteTeamCrest/);
    assert.match(source, /getLeagueLogo/);
    assert.equal(source.includes("getRemoteLeagueLogo"), false);
    assert.match(source, /EntityAvatarFallback/);
});

test("BFC Style Fit is a contextual base column, not a metric column", () => {
    const { POSITION_BASE_COLUMNS, buildMetricColumns } = require("./tableConfig.ts");
    const baseColumn = POSITION_BASE_COLUMNS.find((column) => column.id === "teamStyleSimilarityToBrentford");
    const metricColumns = buildMetricColumns(POSITION_KPI_STYLES_BY_ID["forward.striker"].metrics);

    assert.equal(baseColumn.label, "BFC Style Fit");
    assert.equal(baseColumn.sortable, true);
    assert.equal("metricId" in baseColumn, false);
    assert.equal(metricColumns.some((column) => column.id === "teamStyleSimilarityToBrentford"), false);
});

test("position detail renders BFC Style Fit as simple contextual percentage text", () => {
    const source = fs.readFileSync(path.join(root, "src/features/position-kpis/ui/PositionDetail.tsx"), "utf8");

    assert.match(source, /Min BFC Style Fit/);
    assert.match(source, /teamStyleSimilarityToBrentford/);
    assert.match(source, /formatStyleFit/);
    assert.match(source, /getStyleFitTone/);
    assert.match(source, /styleFitTone\.subtleClass/);
    assert.equal(source.includes("Position score band: ${row.teamStyleSimilarityToBrentford}"), false);
});
