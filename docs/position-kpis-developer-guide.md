# Position KPIs Developer Guide

This feature is intentionally split so business configuration, Opta mapping, statistical engines, and UI can evolve independently.

## Architecture

- `src/features/position-kpis/domain`
  Shared TypeScript types for positions, styles, KPIs, rows, normalization traces, score traces, and Opta mapping traces.
- `src/features/position-kpis/config`
  Business configuration: positions, style profiles, metric definitions, weights, directions, normalization methods.
- `scripts/analysis/position_kpis/opta_mapping.py`
  Registry mapping each functional `kpiId` to Opta-derived fields, formulas, source events, and status.
- `scripts/analysis/position_kpis/build_player_metric_snapshot.py`
  Offline builder that reads Opta EventingData and writes derived player snapshots.
- `src/features/position-kpis/normalization`
  Normalization strategies such as per 90, per 90 real, effective play time, possession-effective time, and per 100 actions.
- `src/features/position-kpis/scoring`
  Cohort z-score scoring, negative metric inversion, weighted aggregate score, and 0-100 transformation.
- `src/features/position-kpis/application`
  Server-side orchestration for summary cards and detail tables.
- `src/features/position-kpis/ui`
  Presentation components only. KPI lists, weights, directions, and formulas must come from config or traces.

## Add A New Position

1. Add the id to `PositionId` in `src/features/position-kpis/domain/types.ts`.
2. Add a position object in `src/features/position-kpis/config/positions.ts`.
3. Add at least one style in `src/features/position-kpis/config/styles.ts`.
4. Update `infer_position_bucket` in `scripts/analysis/position_kpis/extractors.py` only if the new position needs snapshot assignment from raw Opta roles.
5. Regenerate snapshots and position shards.
6. Run `npm.cmd run test:position-kpis`.

## Add A New Style

1. Add a `defineStyle(...)` entry in `src/features/position-kpis/config/styles.ts`.
2. Use existing `metricId`s from `config/metrics.ts`.
3. Set each metric weight from 1 to 5.
4. Set direction only when the style intentionally overrides the metric default.
5. Run the config tests; they fail if a style references an unknown metric or invalid weight.

## Add A KPI

1. Add a `defineMetric(...)` entry in `src/features/position-kpis/config/metrics.ts`.
2. Choose:
   - `sourceKind`: `eventing_base`, `derived`, or `unresolved`
   - `valueType`: `count`, `percentage`, `rate`, or `derived`
   - `supportedNormalizations`
   - `defaultDirection`
   - `format`
3. Add the KPI to the relevant style metrics in `config/styles.ts`.
4. Map the KPI to Opta in `scripts/analysis/position_kpis/opta_mapping.py`.
5. If the event accumulator needs new raw counters, update `enrich_player_metrics` in `build_player_metric_snapshot.py`.
6. Regenerate snapshots.

## Map A KPI To Opta

Use `KPI_OPTA_MAPPING_REGISTRY` in `scripts/analysis/position_kpis/opta_mapping.py`.

Each registry entry must declare:

- `kpi_id`
- `status`: `mapped`, `partial`, or `unavailable`
- `kind`: `direct`, `derived`, `percentage`, or `ratio`
- `source_fields`
- `source_events`
- `formula`
- `notes` for assumptions
- `todo` for unavailable mappings
- `resolver` when the mapping is mapped or partial

Do not invent missing Opta fields. If the exact column, qualifier, feed, or sequence rule is not confirmed, mark the KPI as `unavailable` or `partial`.

If the project creates a proprietary estimate from EventingData, label it in the mapping notes. For example, `xg` currently uses `BFC xG v0`, `xA` uses `BFC xA v0`, `goals_prevented` uses `BFC xGoT v0`, `accelerations` uses `BFC acceleration proxy v0`, and `throw_in_vaep_to_box` uses `BFC throw-in box value proxy v0`. None of these are official Opta xG/xA/xGoT, tracking acceleration, or VAEP.

The snapshot builder writes the resolver result into each row under `mapping_traces[kpiId]`. The scoring engine copies that object into `MetricScoreTrace.mappingTrace`, and the detail UI renders it generically in headers and expanded trace cards. This means new Opta mappings should become auditable in the UI after snapshot regeneration, without adding UI-specific KPI logic.

Before promoting a KPI from `unavailable` or `partial`, run the qualifier audit against representative EventingData:

```powershell
uv run python -m scripts.analysis.position_kpis.audit_opta_qualifiers --league Bundesliga --season 2025-2026 --max-files 25 --output docs/position-kpis-opta-qualifier-audit.md --format markdown
```

The audit groups qualifiers by event type and highlights KPI candidate qualifiers such as `Shot Xg`, `Related Event ID`, `Cross`, `Assist`, `Through Ball`, `Offensive`, and `Defensive`.

## Negative Metrics

Negative metrics are configured in `src/features/position-kpis/config/metrics.ts` via:

```ts
defaultDirection: "negative"
```

Styles can override direction in `src/features/position-kpis/config/styles.ts`, but this should be rare and documented in product/data notes.

The scoring engine inverts the adjusted z-score for negative metrics. Lower normalized values become better scores.

Current negative defaults:

- `goals_conceded`
- `fouls_committed`
- `losses_own_half`
- `ball_losses`
- `shots_per_goal`

## Adjust Score 0-100 Strategy

The current score transform is `linear_clamped` in `src/features/position-kpis/scoring/engine.ts`.

It maps z-scores to 0-100 with these defaults:

- z = -3 -> 0
- z = 0 -> 50
- z = +3 -> 100

To adjust it:

1. Change `DEFAULT_TRANSFORMATION_PARAMS`.
2. Update scoring tests that assert the transform shape.
3. Document why the scouting/product interpretation changed.

If adding a new transformation strategy, keep the trace contract in `ScoreTransformationTrace` so every final score remains explainable.

## Required Validation Commands

```powershell
uv run python -m unittest scripts.analysis.position_kpis.tests.test_opta_mapping scripts.analysis.position_kpis.tests.test_extractors
npm.cmd run test:position-kpis
npm.cmd run build
```

`npm.cmd run lint` currently reports legacy repo-wide issues outside the Position KPIs changes. Use targeted lint for touched files until the global lint backlog is cleaned up.

## Product And Data Decisions To Validate

- Whether `shots_against` should remain a positive goalkeeper KPI or become context-only.
- Whether `one_v_one_defensive_duels_won_pct` should use current tackle/challenge approximation.
- The thresholds for progressive passes, forward passes, short/medium passes, and dangerous dribbles.
- Whether loss taxonomy should include all current `LOSS_TYPES`.
- Calibration/sign-off of `BFC xG v0` against a larger shot sample or external benchmark; official Opta xG is still absent from current EventingData samples.
- Exact Opta source or model replacement strategy for official xA, official xGoT, official pressures, official physical accelerations, and official VAEP.
- Whether comparable cohorts should remain global within position/season or become league/age/minute filtered.
