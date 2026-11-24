/* eslint-disable @typescript-eslint/no-require-imports */

require("../test-utils/register-ts.cjs");

const assert = require("node:assert/strict");
const test = require("node:test");

const { buildMetricColumns } = require("../ui/tableConfig.ts");
const { POSITION_KPI_STYLES_BY_ID } = require("../config/profiles.ts");
const { buildPositionDetailFromRows } = require("./service.ts");
const {
    buildBfcStyleFitLookup,
    enrichRowsWithBfcStyleFit,
} = require("./teamStyleFit.ts");

function buildRow(playerName, metrics, overrides = {}) {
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
        primary_position_raw: "Forward",
        position_bucket: "forward",
        context: {
            matches: 3,
            starts: 3,
            minutes_played: 90,
            minutes_played_real: 90,
            actions_total: 100,
            effective_play_time: 60,
            own_possession_effective_time: 50,
            clean_sheets: 0,
            goals_conceded: 0,
            shots_against: 0,
        },
        metrics,
        unresolved: {},
        ...overrides,
    };
}

const forwardRows = [
    buildRow("Alpha", {
        non_penalty_goals: 5,
        xA: 1,
        passes_ending_in_shot: 2,
        accelerations: 10,
        offensive_duels_won_pct: 0.4,
    }),
    buildRow("Bravo", {
        non_penalty_goals: 3,
        xA: 3,
        passes_ending_in_shot: 6,
        accelerations: 20,
        offensive_duels_won_pct: 0.5,
    }),
    buildRow("Charlie", {
        non_penalty_goals: 1,
        xA: 5,
        passes_ending_in_shot: 10,
        accelerations: 30,
        offensive_duels_won_pct: 0.6,
    }),
];

test("current seasons combines the latest snapshot from each league", () => {
    const rows = [
        buildRow("English current", { non_penalty_goals: 2 }, {
            league_id: "eng-1",
            league_name: "Premier League",
            provider_league: "Premier_League",
            season: "2026-2027",
        }),
        buildRow("English previous", { non_penalty_goals: 1 }, {
            league_id: "eng-1",
            league_name: "Premier League",
            provider_league: "Premier_League",
            season: "2025-2026",
        }),
        buildRow("Brazil current", { non_penalty_goals: 3 }, {
            league_id: "bra-1",
            league_name: "Brasileirão Série A",
            provider_league: "Brasileirao_Serie_A",
            season: "2025-2026",
        }),
        buildRow("Brazil previous", { non_penalty_goals: 1 }, {
            league_id: "bra-1",
            league_name: "Brasileirão Série A",
            provider_league: "Brasileirao_Serie_A",
            season: "2024-2025",
        }),
    ];

    const detail = buildPositionDetailFromRows(rows, {
        positionId: "forward",
        season: "current",
        limit: 10,
    });

    assert.equal(detail.selectedSeason, "current");
    assert.deepEqual(detail.rows.map((row) => row.playerName).sort(), ["Brazil current", "English current"]);
    assert.equal(detail.totalRows, 2);
    assert.equal(detail.availableSeasons[0], "current");
});

test("previous seasons combines the second newest snapshot from each league", () => {
    const rows = [
        buildRow("English current", { non_penalty_goals: 3 }, { league_id: "eng-1", provider_league: "Premier_League", season: "2026-2027" }),
        buildRow("English previous", { non_penalty_goals: 2 }, { league_id: "eng-1", provider_league: "Premier_League", season: "2025-2026" }),
        buildRow("MLS current", { non_penalty_goals: 3 }, { league_id: "usa-1", provider_league: "MLS", season: "2025-2026" }),
        buildRow("MLS previous", { non_penalty_goals: 2 }, { league_id: "usa-1", provider_league: "MLS", season: "2024-2025" }),
    ];

    const detail = buildPositionDetailFromRows(rows, { positionId: "forward", season: "previous", limit: 10 });
    assert.equal(detail.selectedSeason, "previous");
    assert.deepEqual(detail.rows.map((row) => row.playerName).sort(), ["English previous", "MLS previous"]);
});

test("position detail changes metric weights and columns when style changes", () => {
    const striker = buildPositionDetailFromRows(forwardRows, {
        positionId: "forward",
        styleId: "forward.striker",
        normalizationMethod: "per90",
        limit: 10,
    });
    const secondStriker = buildPositionDetailFromRows(forwardRows, {
        positionId: "forward",
        styleId: "forward.second-striker",
        normalizationMethod: "per90",
        limit: 10,
    });

    assert.equal(striker.styleId, "forward.striker");
    assert.equal(secondStriker.styleId, "forward.second-striker");

    const strikerColumns = buildMetricColumns(POSITION_KPI_STYLES_BY_ID[striker.styleId].metrics);
    const secondStrikerColumns = buildMetricColumns(POSITION_KPI_STYLES_BY_ID[secondStriker.styleId].metrics);

    assert.equal(strikerColumns.find((column) => column.metricId === "passes_ending_in_shot").weight, 2);
    assert.equal(secondStrikerColumns.find((column) => column.metricId === "passes_ending_in_shot").weight, 5);
    assert.deepEqual(
        strikerColumns.map((column) => column.metricId),
        secondStrikerColumns.map((column) => column.metricId),
        "Forward styles should share columns today while changing weights"
    );
});

test("position detail changes normalized values when normalization changes", () => {
    const per90 = buildPositionDetailFromRows(forwardRows, {
        positionId: "forward",
        styleId: "forward.striker",
        normalizationMethod: "per90",
        sortBy: "passes_ending_in_shot",
        limit: 10,
    });
    const per100Actions = buildPositionDetailFromRows(forwardRows, {
        positionId: "forward",
        styleId: "forward.striker",
        normalizationMethod: "per100_actions",
        sortBy: "passes_ending_in_shot",
        limit: 10,
    });

    const per90Trace = per90.rows[0].traces.find((trace) => trace.metricId === "passes_ending_in_shot");
    const per100Trace = per100Actions.rows[0].traces.find((trace) => trace.metricId === "passes_ending_in_shot");

    assert.equal(per90.normalizationMethod, "per90");
    assert.equal(per100Actions.normalizationMethod, "per100_actions");
    assert.equal(per90Trace.normalizedValue, 10);
    assert.equal(per100Trace.normalizedValue, 10);

    const lowActionRows = forwardRows.map((row) => ({
        ...row,
        context: { ...row.context, actions_total: 50 },
    }));
    const per100LowActions = buildPositionDetailFromRows(lowActionRows, {
        positionId: "forward",
        styleId: "forward.striker",
        normalizationMethod: "per100_actions",
        sortBy: "passes_ending_in_shot",
        limit: 10,
    });
    const lowActionTrace = per100LowActions.rows[0].traces.find((trace) => trace.metricId === "passes_ending_in_shot");

    assert.equal(lowActionTrace.normalizedValue, 20);
});

test("position detail applies minimum minutes before scoring cohort and visible rows", () => {
    const rows = [
        buildRow("Tiny Sample Outlier", { non_penalty_goals: 100 }, {
            context: {
                ...forwardRows[0].context,
                minutes_played: 100,
                minutes_played_real: 100,
            },
        }),
        buildRow("Eligible Low", { non_penalty_goals: 1 }, {
            context: {
                ...forwardRows[0].context,
                minutes_played: 1000,
                minutes_played_real: 1000,
            },
        }),
        buildRow("Eligible Mid", { non_penalty_goals: 2 }, {
            context: {
                ...forwardRows[0].context,
                minutes_played: 1000,
                minutes_played_real: 1000,
            },
        }),
        buildRow("Eligible High", { non_penalty_goals: 3 }, {
            context: {
                ...forwardRows[0].context,
                minutes_played: 1000,
                minutes_played_real: 1000,
            },
        }),
    ];

    const unrestricted = buildPositionDetailFromRows(rows, {
        positionId: "forward",
        styleId: "forward.striker",
        normalizationMethod: "per90",
        sortBy: "non_penalty_goals",
        limit: 10,
    });
    const restricted = buildPositionDetailFromRows(rows, {
        positionId: "forward",
        styleId: "forward.striker",
        normalizationMethod: "per90",
        minMinutes: 900,
        sortBy: "non_penalty_goals",
        limit: 10,
    });

    assert.equal(restricted.totalRows, 3);
    assert.equal(restricted.filteredRows, 3);
    assert.deepEqual(
        restricted.rows.map((row) => row.playerName).sort(),
        ["Eligible High", "Eligible Low", "Eligible Mid"]
    );

    const unrestrictedTrace = unrestricted.rows
        .find((row) => row.playerName === "Eligible High")
        .traces.find((trace) => trace.metricId === "non_penalty_goals");
    const restrictedTrace = restricted.rows
        .find((row) => row.playerName === "Eligible High")
        .traces.find((trace) => trace.metricId === "non_penalty_goals");

    assert.equal(unrestrictedTrace.sampleSize, 4);
    assert.equal(restrictedTrace.sampleSize, 3);
    assert.notEqual(unrestrictedTrace.cohortMean, restrictedTrace.cohortMean);
});

test("position detail falls back to defaults for invalid style and normalization", () => {
    const detail = buildPositionDetailFromRows(forwardRows, {
        positionId: "forward",
        styleId: "not-a-style",
        normalizationMethod: "not-a-normalization",
        limit: 10,
    });

    assert.equal(detail.styleId, "forward.striker");
    assert.equal(detail.normalizationMethod, "per90");
});

function buildStyleEntry(name, teamId, leagueId, overrides = {}) {
    return {
        team_uid: `team:${leagueId}:${teamId}`,
        entity_uid: `team:${leagueId}:${teamId}`,
        team_id: teamId,
        team_name: name,
        display_name: name,
        league_id: leagueId,
        league_name: leagueId === "eng-1" ? "Premier League" : "Other League",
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

test("BFC style fit lookup resolves teams by entity uid and team id", () => {
    const brentford = buildStyleEntry("Brentford", 9937, "eng-1", { direct_speed: 20 });
    const closeTeam = buildStyleEntry("Close Team", 100, "eng-2", { direct_speed: 21 });
    const farTeam = buildStyleEntry("Far Team", 200, "eng-2", { direct_speed: 60 });

    const lookup = buildBfcStyleFitLookup({
        teams: new Map([
            ["brentford", brentford],
            ["close", closeTeam],
            ["far", farTeam],
        ]),
        brentfordKey: "brentford",
    });

    assert.equal(lookup.get("team:eng-1:9937"), 100);
    assert.ok(lookup.get("team:eng-2:100") > lookup.get("team:eng-2:200"));
    assert.equal(lookup.get("team-id:100"), lookup.get("team:eng-2:100"));
});

test("enrichRowsWithBfcStyleFit adds contextual fit without changing aggregate scores", () => {
    const rows = [
        {
            playerName: "Alpha",
            teamUid: "team:eng-2:100",
            teamId: "100",
            teamName: "Close Team",
            leagueId: "eng-2",
            leagueName: "Championship",
            aggregateScore: 77,
        },
        {
            playerName: "Bravo",
            teamUid: "missing",
            teamId: "999",
            teamName: "Missing Team",
            leagueId: "eng-2",
            leagueName: "Championship",
            aggregateScore: 66,
        },
    ];
    const lookup = new Map([
        ["team:eng-2:100", 88],
        ["team-id:100", 88],
    ]);

    const enriched = enrichRowsWithBfcStyleFit(rows, lookup);

    assert.equal(enriched[0].teamStyleSimilarityToBrentford, 88);
    assert.equal(enriched[0].aggregateScore, 77);
    assert.equal(enriched[1].teamStyleSimilarityToBrentford, null);
    assert.equal(enriched[1].aggregateScore, 66);
});

test("position detail sorts by BFC style fit with unavailable values last", () => {
    const rows = [
        buildRow("Alpha", { non_penalty_goals: 1 }, { team_uid: "team:a", team_id: "1", team_name: "A" }),
        buildRow("Bravo", { non_penalty_goals: 2 }, { team_uid: "team:b", team_id: "2", team_name: "B" }),
        buildRow("Charlie", { non_penalty_goals: 3 }, { team_uid: "team:c", team_id: "3", team_name: "C" }),
    ];

    const detail = buildPositionDetailFromRows(rows, {
        positionId: "forward",
        styleId: "forward.striker",
        normalizationMethod: "per90",
        sortBy: "teamStyleSimilarityToBrentford",
        limit: 10,
    }, {
        bfcStyleFitLookup: new Map([
            ["team:a", 72],
            ["team:b", 91],
        ]),
    });

    assert.deepEqual(detail.rows.map((row) => row.playerName), ["Bravo", "Alpha", "Charlie"]);
    assert.equal(detail.rows[0].teamStyleSimilarityToBrentford, 91);
    assert.equal(detail.rows[2].teamStyleSimilarityToBrentford, null);
});

test("position detail filters by minimum BFC style fit before limiting", () => {
    const rows = [
        buildRow("Alpha", { non_penalty_goals: 1 }, { team_uid: "team:a", team_id: "1", team_name: "A" }),
        buildRow("Bravo", { non_penalty_goals: 2 }, { team_uid: "team:b", team_id: "2", team_name: "B" }),
        buildRow("Charlie", { non_penalty_goals: 3 }, { team_uid: "team:c", team_id: "3", team_name: "C" }),
    ];

    const detail = buildPositionDetailFromRows(rows, {
        positionId: "forward",
        styleId: "forward.striker",
        normalizationMethod: "per90",
        minStyleFit: 80,
        limit: 10,
    }, {
        bfcStyleFitLookup: new Map([
            ["team:a", 72],
            ["team:b", 91],
        ]),
    });

    assert.equal(detail.filteredRows, 1);
    assert.deepEqual(detail.rows.map((row) => row.playerName), ["Bravo"]);
});

test("BFC style fit enrichment does not change aggregate score", () => {
    const baseDetail = buildPositionDetailFromRows(forwardRows, {
        positionId: "forward",
        styleId: "forward.striker",
        normalizationMethod: "per90",
        limit: 10,
    });
    const enrichedDetail = buildPositionDetailFromRows(forwardRows, {
        positionId: "forward",
        styleId: "forward.striker",
        normalizationMethod: "per90",
        limit: 10,
    }, {
        bfcStyleFitLookup: new Map([["team", 88]]),
    });

    assert.deepEqual(
        enrichedDetail.rows.map((row) => row.aggregateScore),
        baseDetail.rows.map((row) => row.aggregateScore)
    );
    assert.ok(enrichedDetail.rows.every((row) => row.teamStyleSimilarityToBrentford === 88));
});
