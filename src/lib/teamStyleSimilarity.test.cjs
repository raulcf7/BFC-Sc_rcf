/* eslint-disable @typescript-eslint/no-require-imports */

require("../features/position-kpis/test-utils/register-ts.cjs");

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
    TEAM_STYLE_VECTOR_KEYS,
    TEAM_STYLE_LANE_KEYS,
    calculateTeamStyleSimilarities,
    normalizeTeamStyleVectors,
    teamStyleEntryToVector,
} = require("./teamStyleSimilarity.ts");

function buildEntry(overrides = {}) {
    return {
        direct_speed: 10,
        passes_per_sequence: 10,
        long_ball_pct: 10,
        progressive_pass_pct: 10,
        lateral_back_pct: 10,
        ppda: 10,
        defensive_height: 10,
        high_recoveries: 10,
        high_recoveries_to_shot: 10,
        field_tilt: 10,
        xg_per_shot: 10,
        xt_total: 10,
        deep_completions_cross_pct: 10,
        deep_completions_open_play_pct: 10,
        deep_completions_set_piece_pct: 10,
        attack_lanes: {
            far_left: 10,
            left: 10,
            center: 10,
            right: 10,
            far_right: 10,
        },
        ...overrides,
    };
}

test("team style vector preserves the 15 scalar KPIs plus 5 attack lane KPIs", () => {
    const entry = buildEntry({
        direct_speed: 1,
        passes_per_sequence: 2,
        long_ball_pct: 3,
        progressive_pass_pct: 4,
        lateral_back_pct: 5,
        ppda: 6,
        defensive_height: 7,
        high_recoveries: 8,
        high_recoveries_to_shot: 9,
        field_tilt: 10,
        xg_per_shot: 11,
        xt_total: 12,
        deep_completions_cross_pct: 13,
        deep_completions_open_play_pct: 14,
        deep_completions_set_piece_pct: 15,
        attack_lanes: {
            far_left: 16,
            left: 17,
            center: 18,
            right: 19,
            far_right: 20,
        },
    });

    assert.equal(TEAM_STYLE_VECTOR_KEYS.length, 15);
    assert.equal(TEAM_STYLE_LANE_KEYS.length, 5);
    assert.deepEqual(teamStyleEntryToVector(entry), [
        1, 2, 3, 4, 5,
        6, 7, 8, 9, 10,
        11, 12, 13, 14, 15,
        16, 17, 18, 19, 20,
    ]);
});

test("normalization inverts ppda and long ball percentage", () => {
    const vectors = new Map([
        ["low", teamStyleEntryToVector(buildEntry({ long_ball_pct: 5, ppda: 5 }))],
        ["high", teamStyleEntryToVector(buildEntry({ long_ball_pct: 25, ppda: 25 }))],
    ]);

    const normalized = normalizeTeamStyleVectors(vectors);

    assert.equal(normalized.get("low")[2], 95);
    assert.equal(normalized.get("high")[2], 5);
    assert.equal(normalized.get("low")[5], 95);
    assert.equal(normalized.get("high")[5], 5);
});

test("calculateTeamStyleSimilarities returns 100 for the reference team and lower values for distant teams", () => {
    const reference = buildEntry({ direct_speed: 10, field_tilt: 40 });
    const similar = buildEntry({ direct_speed: 11, field_tilt: 42 });
    const distant = buildEntry({ direct_speed: 40, field_tilt: 80 });

    const result = calculateTeamStyleSimilarities(
        new Map([
            ["brentford", reference],
            ["similar", similar],
            ["distant", distant],
        ]),
        "brentford"
    );

    assert.equal(result.get("brentford"), 100);
    assert.ok(result.get("similar") > result.get("distant"));
    assert.ok(result.get("distant") >= 0);
});

test("TeamPlayingStyle imports shared team style similarity helpers", () => {
    const source = fs.readFileSync(path.join(__dirname, "../components/team/TeamPlayingStyle.tsx"), "utf8");

    assert.match(source, /teamStyleEntryToVector/);
    assert.match(source, /normalizeTeamStyleVectors/);
    assert.match(source, /euclideanTeamStyleDistance/);
    assert.equal(source.includes("const ALL_KPI_KEYS ="), false);
    assert.equal(source.includes("function normalizeVectors"), false);
});
