# BFC Team Style Fit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a sortable and filterable `BFC Style Fit` contextual column to Position KPIs without changing player Position Score.

**Architecture:** Extract the existing team style similarity math into a shared TypeScript module, then add a synchronous Position KPIs application helper that loads latest/global team style JSON data and enriches scored rows. The UI treats the value as a base contextual column, not as a metric trace or weighted KPI.

**Tech Stack:** Next.js App Router, React, TypeScript, Node `node:test`, existing Position KPIs service/UI modules, filesystem JSON data under `scripts/scraping/data/team_style_kpis`.

---

## File Structure

- Create `src/lib/teamStyleSimilarity.ts`
  - Owns vector keys, inverse dimensions, vector conversion, min/max normalization, Euclidean distance, and percentage conversion.
  - Does not read files and does not know about Brentford.
- Create `src/lib/teamStyleSimilarity.test.cjs`
  - Tests the shared math using small fake team payloads.
- Modify `src/components/team/TeamPlayingStyle.tsx`
  - Imports shared math helpers and removes local duplicate constants/functions.
  - Keeps UI-only helpers such as colors and league logo lookup local.
- Modify `src/features/position-kpis/domain/types.ts`
  - Adds `teamStyleSimilarityToBrentford: number | null` to `PositionScoreRow`.
- Create `src/features/position-kpis/application/teamStyleFit.ts`
  - Loads team style JSON files synchronously from `scripts/scraping/data/team_style_kpis`.
  - Builds lookup keys for team UID, team ID, league/team ID, league/team name, and normalized fallback names.
  - Resolves Brentford using Premier League team ID `9937` when available and falls back to normalized name.
  - Exposes pure helpers that accept injected payloads for unit tests.
- Modify `src/features/position-kpis/application/service.ts`
  - Adds `minStyleFit?: number` to filters.
  - Enriches rows with fit values before sort and limit.
  - Supports sorting by `teamStyleSimilarityToBrentford`.
  - Applies the minimum fit filter before row limiting.
- Modify `src/features/position-kpis/application/service.test.cjs`
  - Tests enrichment, sort order, filtering, and score invariance.
- Modify `src/features/position-kpis/ui/tableConfig.ts`
  - Adds the contextual base column after `aggregateScore`.
- Modify `src/features/position-kpis/ui/PositionDetail.tsx`
  - Adds the filter input and renders the contextual column value as simple percentage text.
- Modify `src/features/position-kpis/ui/ui-boundary.test.cjs`
  - Guards that the contextual column is exposed separately from metric columns and is not rendered like the Position Score badge.
- Modify `src/app/kpis/[position]/page.tsx`
  - Parses and forwards the `minStyleFit` query parameter.
- Modify `package.json`
  - Adds `src/lib/teamStyleSimilarity.test.cjs` to `test:position-kpis`.

---

### Task 1: Shared Team Style Similarity Math

**Files:**
- Create: `src/lib/teamStyleSimilarity.ts`
- Create: `src/lib/teamStyleSimilarity.test.cjs`
- Modify: `package.json`

- [ ] **Step 1: Write the failing shared math tests**

Create `src/lib/teamStyleSimilarity.test.cjs`:

```js
/* eslint-disable @typescript-eslint/no-require-imports */

require("../features/position-kpis/test-utils/register-ts.cjs");

const assert = require("node:assert/strict");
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
```

- [ ] **Step 2: Add the test file to the package script**

Modify `package.json` so `test:position-kpis` includes the new test immediately after `node --test`:

```json
"test:position-kpis": "node --test src/lib/teamStyleSimilarity.test.cjs src/features/position-kpis/config/config.test.cjs src/features/position-kpis/normalization/engine.test.cjs src/features/position-kpis/scoring/engine.test.cjs src/features/position-kpis/application/service.test.cjs src/features/position-kpis/ui/ui-boundary.test.cjs src/components/layout/Sidebar.layout.test.cjs"
```

- [ ] **Step 3: Run the failing test**

Run:

```powershell
npm.cmd run test:position-kpis
```

Expected: FAIL because `src/lib/teamStyleSimilarity.ts` does not exist or does not export the requested helpers.

- [ ] **Step 4: Implement the shared math module**

Create `src/lib/teamStyleSimilarity.ts`:

```ts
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
```

- [ ] **Step 5: Run the shared math tests**

Run:

```powershell
npm.cmd run test:position-kpis
```

Expected: PASS for `src/lib/teamStyleSimilarity.test.cjs`; other existing tests should remain in their previous state.

- [ ] **Step 6: Commit the shared math module**

Run:

```powershell
git add package.json src/lib/teamStyleSimilarity.ts src/lib/teamStyleSimilarity.test.cjs
git commit -m "feat: share team style similarity math"
```

---

### Task 2: Reuse Shared Similarity In Team Playing Style

**Files:**
- Modify: `src/components/team/TeamPlayingStyle.tsx`

- [ ] **Step 1: Write the failing boundary test**

Append this test to `src/lib/teamStyleSimilarity.test.cjs`:

```js
const fs = require("node:fs");
const path = require("node:path");

test("TeamPlayingStyle imports shared team style similarity helpers", () => {
    const source = fs.readFileSync(path.join(__dirname, "../components/team/TeamPlayingStyle.tsx"), "utf8");

    assert.match(source, /teamStyleEntryToVector/);
    assert.match(source, /normalizeTeamStyleVectors/);
    assert.match(source, /euclideanTeamStyleDistance/);
    assert.equal(source.includes("const ALL_KPI_KEYS ="), false);
    assert.equal(source.includes("function normalizeVectors"), false);
});
```

- [ ] **Step 2: Run the failing boundary test**

Run:

```powershell
npm.cmd run test:position-kpis
```

Expected: FAIL because `TeamPlayingStyle.tsx` still defines local vector constants and helper functions.

- [ ] **Step 3: Replace local similarity helpers with shared imports**

In `src/components/team/TeamPlayingStyle.tsx`, add this import near the existing imports:

```ts
import {
    euclideanTeamStyleDistance,
    normalizeTeamStyleVectors,
    teamStyleEntryToVector,
} from "@/lib/teamStyleSimilarity";
```

Remove the local definitions for:

```ts
const ALL_KPI_KEYS = [...]
const LANE_KEYS = [...]
const INVERSE_KPIS = new Set(...)
function teamToVector(kpis: any): number[] { ... }
function normalizeVectors(vectors: Map<string, number[]>): Map<string, number[]> { ... }
function euclideanDistance(a: number[], b: number[]): number { ... }
```

Replace the vector build and distance calls:

```ts
vectors.set(gk, teamStyleEntryToVector(globalEntry));
```

```ts
vectors.set(currentGlobalKey, teamStyleEntryToVector(td));
```

```ts
const normVectors = normalizeTeamStyleVectors(vectors);
```

```ts
const dist = euclideanTeamStyleDistance(myVec, vec);
```

- [ ] **Step 4: Run tests after the refactor**

Run:

```powershell
npm.cmd run test:position-kpis
```

Expected: PASS.

- [ ] **Step 5: Commit the refactor**

Run:

```powershell
git add src/components/team/TeamPlayingStyle.tsx src/lib/teamStyleSimilarity.test.cjs
git commit -m "refactor: reuse shared team style similarity"
```

---

### Task 3: Add BFC Style Fit Application Helper

**Files:**
- Create: `src/features/position-kpis/application/teamStyleFit.ts`
- Modify: `src/features/position-kpis/application/service.test.cjs`

- [ ] **Step 1: Write failing application helper tests**

Add these imports to `src/features/position-kpis/application/service.test.cjs`:

```js
const {
    buildBfcStyleFitLookup,
    enrichRowsWithBfcStyleFit,
} = require("./teamStyleFit.ts");
```

Append these tests:

```js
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
```

- [ ] **Step 2: Run the failing helper tests**

Run:

```powershell
npm.cmd run test:position-kpis
```

Expected: FAIL because `teamStyleFit.ts` does not exist.

- [ ] **Step 3: Implement the application helper**

Create `src/features/position-kpis/application/teamStyleFit.ts`:

```ts
import fs from "fs";
import path from "path";
import { normalizeTeamName } from "../../../lib/utils";
import {
    calculateTeamStyleSimilarities,
    type TeamStyleEntryLike,
} from "../../../lib/teamStyleSimilarity";
import type { PositionScoreRow } from "../domain/types";

const DATA_ROOT = path.join(process.cwd(), "scripts", "scraping", "data");
const TEAM_STYLE_ROOT = path.join(DATA_ROOT, "team_style_kpis");
const BRENTFORD_TEAM_ID = "9937";
const BRENTFORD_LEAGUE_ID = "eng-1";

type TeamStyleFitEntry = TeamStyleEntryLike & {
    entity_uid?: string | null;
    team_uid?: string | null;
    league_uid?: string | null;
    league_id?: string | null;
    league_name?: string | null;
    team_id?: string | number | null;
    team_name?: string | null;
    display_name?: string | null;
    provider_team_name?: string | null;
};

type TeamStylePayload = {
    league?: string;
    season?: string;
    teams?: Record<string, TeamStyleFitEntry>;
};

export type BfcStyleFitLookupOptions = {
    teams: Map<string, TeamStyleFitEntry>;
    brentfordKey: string | null;
};

function readJsonFile<T>(filePath: string): T | null {
    if (!fs.existsSync(filePath)) return null;
    try {
        return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
    } catch (error) {
        console.warn(`[position-kpis] Failed to read team style file ${filePath}:`, error);
        return null;
    }
}

function parseTeamStyleFileName(fileName: string): { leagueFolder: string; season: string } | null {
    const match = fileName.match(/^(.+)_(20\d{2}-20\d{2})\.json$/);
    return match ? { leagueFolder: match[1], season: match[2] } : null;
}

function entryName(entry: TeamStyleFitEntry, fallback: string): string {
    return entry.display_name || entry.team_name || entry.provider_team_name || fallback;
}

function teamIdKey(teamId: string | number | null | undefined): string | null {
    return teamId !== null && teamId !== undefined && String(teamId) ? `team-id:${String(teamId)}` : null;
}

function leagueTeamIdKey(leagueId: string | null | undefined, teamId: string | number | null | undefined): string | null {
    return leagueId && teamId !== null && teamId !== undefined && String(teamId)
        ? `league-team-id:${leagueId}:${String(teamId)}`
        : null;
}

function leagueTeamNameKey(leagueId: string | null | undefined, teamName: string | null | undefined): string | null {
    const normalized = normalizeTeamName(teamName || "");
    return leagueId && normalized ? `league-team-name:${leagueId}:${normalized}` : null;
}

function globalTeamNameKey(teamName: string | null | undefined): string | null {
    const normalized = normalizeTeamName(teamName || "");
    return normalized ? `team-name:${normalized}` : null;
}

function addLookupKey(lookup: Map<string, number>, key: string | null, value: number): void {
    if (key && !lookup.has(key)) {
        lookup.set(key, value);
    }
}

function isBrentfordEntry(entry: TeamStyleFitEntry, key: string): boolean {
    const entryTeamId = entry.team_id !== null && entry.team_id !== undefined ? String(entry.team_id) : null;
    const normalizedName = normalizeTeamName(entryName(entry, key));

    return (
        (entry.league_id === BRENTFORD_LEAGUE_ID && entryTeamId === BRENTFORD_TEAM_ID) ||
        entryTeamId === BRENTFORD_TEAM_ID ||
        normalizedName === "brentford"
    );
}

export function buildBfcStyleFitLookup(options: BfcStyleFitLookupOptions): Map<string, number> {
    if (!options.brentfordKey || !options.teams.has(options.brentfordKey)) {
        return new Map();
    }

    const similarities = calculateTeamStyleSimilarities(options.teams, options.brentfordKey);
    const lookup = new Map<string, number>();

    for (const [key, entry] of options.teams.entries()) {
        const similarity = similarities.get(key);
        if (similarity === undefined) continue;

        const name = entryName(entry, key);
        addLookupKey(lookup, key, similarity);
        addLookupKey(lookup, entry.team_uid || null, similarity);
        addLookupKey(lookup, entry.entity_uid || null, similarity);
        addLookupKey(lookup, teamIdKey(entry.team_id), similarity);
        addLookupKey(lookup, leagueTeamIdKey(entry.league_id, entry.team_id), similarity);
        addLookupKey(lookup, leagueTeamNameKey(entry.league_id, name), similarity);
        addLookupKey(lookup, globalTeamNameKey(name), similarity);
    }

    return lookup;
}

export function loadBfcStyleFitLookup(selectedSeason: string | null): Map<string, number> {
    if (!fs.existsSync(TEAM_STYLE_ROOT)) {
        return new Map();
    }

    const latestByLeague = new Map<string, { fileName: string; season: string }>();

    for (const fileName of fs.readdirSync(TEAM_STYLE_ROOT)) {
        if (!fileName.endsWith(".json")) continue;
        const parsed = parseTeamStyleFileName(fileName);
        if (!parsed) continue;
        if (selectedSeason && parsed.season !== selectedSeason) continue;

        const existing = latestByLeague.get(parsed.leagueFolder);
        if (!existing || parsed.season > existing.season) {
            latestByLeague.set(parsed.leagueFolder, { fileName, season: parsed.season });
        }
    }

    const teams = new Map<string, TeamStyleFitEntry>();
    let brentfordKey: string | null = null;

    for (const { fileName } of latestByLeague.values()) {
        const payload = readJsonFile<TeamStylePayload>(path.join(TEAM_STYLE_ROOT, fileName));
        if (!payload?.teams) continue;

        for (const [providerTeamName, entry] of Object.entries(payload.teams)) {
            const key = entry.team_uid || entry.entity_uid || `${payload.league || "unknown"}|||${providerTeamName}`;
            const hydratedEntry: TeamStyleFitEntry = {
                ...entry,
                provider_team_name: entry.provider_team_name || providerTeamName,
            };
            teams.set(key, hydratedEntry);

            if (!brentfordKey && isBrentfordEntry(hydratedEntry, key)) {
                brentfordKey = key;
            }
        }
    }

    if (!brentfordKey && selectedSeason) {
        return loadBfcStyleFitLookup(null);
    }

    return buildBfcStyleFitLookup({ teams, brentfordKey });
}

function lookupBfcStyleFit(row: Pick<PositionScoreRow, "teamUid" | "teamId" | "teamName" | "leagueId">, lookup: Map<string, number>): number | null {
    const keys = [
        row.teamUid,
        teamIdKey(row.teamId),
        leagueTeamIdKey(row.leagueId, row.teamId),
        leagueTeamNameKey(row.leagueId, row.teamName),
        globalTeamNameKey(row.teamName),
    ];

    for (const key of keys) {
        if (key && lookup.has(key)) {
            return lookup.get(key) ?? null;
        }
    }

    return null;
}

export function enrichRowsWithBfcStyleFit<T extends Pick<PositionScoreRow, "teamUid" | "teamId" | "teamName" | "leagueId">>(
    rows: T[],
    lookup: Map<string, number>
): Array<T & { teamStyleSimilarityToBrentford: number | null }> {
    return rows.map((row) => ({
        ...row,
        teamStyleSimilarityToBrentford: lookupBfcStyleFit(row, lookup),
    }));
}
```

- [ ] **Step 4: Run helper tests**

Run:

```powershell
npm.cmd run test:position-kpis
```

Expected: PASS for helper tests.

- [ ] **Step 5: Commit the helper**

Run:

```powershell
git add src/features/position-kpis/application/teamStyleFit.ts src/features/position-kpis/application/service.test.cjs
git commit -m "feat: add bfc style fit lookup"
```

---

### Task 4: Enrich, Sort, And Filter Position Detail Rows

**Files:**
- Modify: `src/features/position-kpis/domain/types.ts`
- Modify: `src/features/position-kpis/application/service.ts`
- Modify: `src/features/position-kpis/application/service.test.cjs`

- [ ] **Step 1: Write failing service behavior tests**

Append these tests to `src/features/position-kpis/application/service.test.cjs`:

```js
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
```

- [ ] **Step 2: Run the failing service tests**

Run:

```powershell
npm.cmd run test:position-kpis
```

Expected: FAIL because `minStyleFit`, `bfcStyleFitLookup`, and `teamStyleSimilarityToBrentford` are not wired into the service/types yet.

- [ ] **Step 3: Add the row type field**

In `src/features/position-kpis/domain/types.ts`, add this field to `PositionScoreRow` after `teamId`:

```ts
    teamUid: string | null;
    teamStyleSimilarityToBrentford: number | null;
```

- [ ] **Step 4: Wire filters and enrichment into the service**

In `src/features/position-kpis/application/service.ts`, add this import:

```ts
import { enrichRowsWithBfcStyleFit, loadBfcStyleFitLookup } from "./teamStyleFit";
```

Update `PositionDetailFilters`:

```ts
    minStyleFit?: number;
```

Update `BuildPositionDetailOptions`:

```ts
    bfcStyleFitLookup?: Map<string, number>;
```

Add this helper near the existing clamp helpers:

```ts
function clampStyleFitFilter(value: number | undefined): number | null {
    if (!Number.isFinite(value)) return null;
    return Math.min(100, Math.max(0, Number(value)));
}
```

Update `sortRows` with a branch before metric trace sorting:

```ts
        if (sortBy === "teamStyleSimilarityToBrentford") {
            const leftValue = left.teamStyleSimilarityToBrentford;
            const rightValue = right.teamStyleSimilarityToBrentford;
            if (leftValue === null && rightValue === null) return 0;
            if (leftValue === null) return 1;
            if (rightValue === null) return -1;
            return sortDirection === "asc" ? leftValue - rightValue : rightValue - leftValue;
        }
```

In `buildPositionDetailFromRows`, after `selectedSeason` is resolved, add:

```ts
    const minStyleFit = clampStyleFitFilter(filters.minStyleFit);
    const bfcStyleFitLookup = options.bfcStyleFitLookup ?? loadBfcStyleFitLookup(selectedSeason);
```

Replace:

```ts
    const scoredRows = scoreRowsForPosition(filteredCandidateRows, filters.positionId, styleId, normalizationMethod, {
        cohortRows,
    });
    const sortedRows = sortRows(addEntityImageIds(scoredRows), sortBy, sortDirection);
```

with:

```ts
    const scoredRows = scoreRowsForPosition(filteredCandidateRows, filters.positionId, styleId, normalizationMethod, {
        cohortRows,
    });
    const enrichedRows = enrichRowsWithBfcStyleFit(addEntityImageIds(scoredRows), bfcStyleFitLookup);
    const styleFitFilteredRows =
        minStyleFit === null
            ? enrichedRows
            : enrichedRows.filter((row) => row.teamStyleSimilarityToBrentford !== null && row.teamStyleSimilarityToBrentford >= minStyleFit);
    const sortedRows = sortRows(styleFitFilteredRows, sortBy, sortDirection);
```

Update the returned `filteredRows`:

```ts
        filteredRows: styleFitFilteredRows.length,
```

In `src/features/position-kpis/scoring/engine.ts`, include the new base row fields in the returned `PositionScoreRow`:

```ts
            teamUid: row.team_uid,
            teamStyleSimilarityToBrentford: null,
```

- [ ] **Step 5: Run service tests**

Run:

```powershell
npm.cmd run test:position-kpis
```

Expected: PASS.

- [ ] **Step 6: Commit service integration**

Run:

```powershell
git add src/features/position-kpis/domain/types.ts src/features/position-kpis/application/service.ts src/features/position-kpis/application/service.test.cjs src/features/position-kpis/scoring/engine.ts
git commit -m "feat: enrich position rows with bfc style fit"
```

---

### Task 5: Add UI Column And Filter

**Files:**
- Modify: `src/features/position-kpis/ui/tableConfig.ts`
- Modify: `src/features/position-kpis/ui/PositionDetail.tsx`
- Modify: `src/features/position-kpis/ui/ui-boundary.test.cjs`
- Modify: `src/app/kpis/[position]/page.tsx`

- [ ] **Step 1: Write failing UI boundary tests**

Append these tests to `src/features/position-kpis/ui/ui-boundary.test.cjs`:

```js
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
    assert.equal(source.includes("Position score band: ${row.teamStyleSimilarityToBrentford}"), false);
});
```

- [ ] **Step 2: Run the failing UI tests**

Run:

```powershell
npm.cmd run test:position-kpis
```

Expected: FAIL because the column and filter are not in the UI yet.

- [ ] **Step 3: Add the contextual base column**

In `src/features/position-kpis/ui/tableConfig.ts`, add this object immediately after the `aggregateScore` column:

```ts
    {
        id: "teamStyleSimilarityToBrentford",
        label: "BFC Style Fit",
        sortable: true,
        description: "Similarity between the player's current team playing style and Brentford FC's playing style. Informational only; not included in Position Score.",
        minWidthClass: "min-w-[130px]",
    },
```

- [ ] **Step 4: Parse the filter query in the page**

In `src/app/kpis/[position]/page.tsx`, add `minStyleFit` to `currentQuery`:

```ts
        minStyleFit: pickFirst(resolvedSearchParams.minStyleFit),
```

Pass it to `getPositionDetail`:

```ts
        minStyleFit: currentQuery.minStyleFit ? Number(currentQuery.minStyleFit) : undefined,
```

- [ ] **Step 5: Render the filter and column value**

In `src/features/position-kpis/ui/PositionDetail.tsx`, update the filter form grid from:

```tsx
<form method="get" className="grid gap-4 rounded-3xl bg-gray-50 p-5 lg:grid-cols-9">
```

to:

```tsx
<form method="get" className="grid gap-4 rounded-3xl bg-gray-50 p-5 lg:grid-cols-10">
```

Add this filter input after `Min minutes`:

```tsx
                        <div>
                            <label className="mb-2 block text-[11px] font-black uppercase tracking-widest text-gray-400">
                                Min BFC Style Fit
                            </label>
                            <input
                                type="number"
                                name="minStyleFit"
                                min={0}
                                max={100}
                                defaultValue={currentQuery.minStyleFit || ""}
                                className="w-full rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm font-bold text-gray-900 outline-none transition focus:border-brentford-red focus:ring-4 focus:ring-brentford-red/5"
                            />
                        </div>
```

Add this helper above `RowBlock`:

```tsx
function formatStyleFit(value: number | null): string {
    return value === null ? "-" : `${formatNumber(value, 0)}%`;
}
```

Add this table cell after the Position Score `<td>` in `RowBlock`:

```tsx
                <td className="px-4 py-4 align-middle text-center text-sm">
                    {row.teamStyleSimilarityToBrentford === null ? (
                        <span className="font-bold text-gray-300">-</span>
                    ) : (
                        <span
                            className="font-black text-gray-900"
                            title="Team playing style similarity to Brentford FC. Informational only."
                        >
                            {formatStyleFit(row.teamStyleSimilarityToBrentford)}
                        </span>
                    )}
                </td>
```

- [ ] **Step 6: Run UI tests**

Run:

```powershell
npm.cmd run test:position-kpis
```

Expected: PASS.

- [ ] **Step 7: Commit UI integration**

Run:

```powershell
git add src/features/position-kpis/ui/tableConfig.ts src/features/position-kpis/ui/PositionDetail.tsx src/features/position-kpis/ui/ui-boundary.test.cjs src/app/kpis/[position]/page.tsx
git commit -m "feat: show bfc style fit in position table"
```

---

### Task 6: Final Verification

**Files:**
- Verify all files changed in Tasks 1-5.

- [ ] **Step 1: Run targeted Position KPIs tests**

Run:

```powershell
npm.cmd run test:position-kpis
```

Expected: all tests pass.

- [ ] **Step 2: Run production build**

Run:

```powershell
npm.cmd run build
```

Expected: build succeeds. If the build reports pre-existing unrelated warnings, record them in the final implementation notes with exact wording.

- [ ] **Step 3: Inspect the final diff**

Run:

```powershell
git diff --stat
git diff -- src/lib/teamStyleSimilarity.ts src/features/position-kpis/application/teamStyleFit.ts src/features/position-kpis/application/service.ts src/features/position-kpis/ui/PositionDetail.tsx
```

Expected: changes are limited to shared similarity math, BFC fit enrichment, Position KPIs row type/service, UI column/filter, tests, and package test script.

- [ ] **Step 4: Final commit if any verification-only fixes were needed**

If Task 6 required code fixes, run:

```powershell
git add src package.json docs/superpowers/plans/2026-06-21-bfc-team-style-fit.md
git commit -m "test: verify bfc style fit integration"
```

If no fixes were needed, leave the previous task commits as the complete implementation history.

---

## Self-Review

- Spec coverage: The plan adds a `BFC Style Fit` column, percentage display, sort support, minimum filter, null fallback, nulls-last sort behavior, and keeps the value out of score traces and metric weights.
- Type consistency: The row field is consistently named `teamStyleSimilarityToBrentford`; the URL parameter and filter field are consistently named `minStyleFit`.
- Scope check: The plan keeps snapshot generation unchanged and does not introduce Python work.
- Placeholder scan: The plan contains concrete files, commands, test snippets, implementation snippets, and expected outcomes.
