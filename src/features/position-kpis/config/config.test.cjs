/* eslint-disable @typescript-eslint/no-require-imports */

require("../test-utils/register-ts.cjs");

const assert = require("node:assert/strict");
const test = require("node:test");

const { NORMALIZATION_METHODS } = require("./normalizations.ts");
const { POSITION_KPI_METRICS, POSITION_KPI_METRICS_BY_ID } = require("./metrics.ts");
const { POSITION_KPI_POSITIONS } = require("./positions.ts");
const { POSITION_KPI_PLAY_STYLES } = require("./styles.ts");

test("position KPI configuration exposes the six initial positions", () => {
    assert.deepEqual(
        POSITION_KPI_POSITIONS.map((position) => position.id),
        ["goalkeeper", "centre-back", "full-back", "midfielder", "winger", "forward"]
    );
});

test("every style belongs to a configured position and references configured metrics", () => {
    const positionIds = new Set(POSITION_KPI_POSITIONS.map((position) => position.id));

    for (const style of POSITION_KPI_PLAY_STYLES) {
        assert.equal(positionIds.has(style.positionId), true, `${style.id} references unknown position ${style.positionId}`);
        assert.ok(style.metrics.length > 0, `${style.id} should configure at least one metric`);

        for (const styleMetric of style.metrics) {
            assert.ok(POSITION_KPI_METRICS_BY_ID[styleMetric.metricId], `${style.id} references unknown metric ${styleMetric.metricId}`);
            assert.ok(styleMetric.weight >= 1 && styleMetric.weight <= 5, `${style.id}.${styleMetric.metricId} weight is out of range`);
            assert.match(styleMetric.direction, /^(positive|negative)$/);
        }
    }
});

test("every configured metric is internally traceable and normalization-aware", () => {
    const normalizationIds = new Set(NORMALIZATION_METHODS.map((method) => method.id));

    for (const metric of POSITION_KPI_METRICS) {
        assert.ok(metric.key, `${metric.id} should expose a stable key`);
        assert.ok(metric.extractorId, `${metric.id} should declare an extractor id`);
        assert.match(metric.sourceKind, /^(eventing_base|derived|unresolved)$/);
        assert.match(metric.valueType, /^(count|percentage|rate|derived)$/);
        assert.match(metric.defaultDirection, /^(positive|negative)$/);
        assert.ok(metric.supportedNormalizations.length > 0, `${metric.id} must support at least one normalization`);

        for (const methodId of metric.supportedNormalizations) {
            assert.equal(normalizationIds.has(methodId), true, `${metric.id} references unknown normalization ${methodId}`);
        }
    }
});

test("negative business metrics are configured as negative by default", () => {
    for (const metricId of ["goals_conceded", "fouls_committed", "losses_own_half", "ball_losses", "shots_per_goal"]) {
        assert.equal(POSITION_KPI_METRICS_BY_ID[metricId].defaultDirection, "negative", `${metricId} should invert scoring`);
    }
});
