# Position KPIs

This feature implements position-level KPI cards and a detail table backed by derived snapshots from `scripts/scraping/data/EventingData`.

## Architecture

- `src/features/position-kpis/domain`
  Strongly typed domain model for positions, styles, metrics, normalization methods, and trace objects.
- `src/features/position-kpis/config`
  Centralized business configuration for positions, play styles, metric weights, directions, and normalization options.
- `src/features/position-kpis/application`
  Snapshot repository plus server-side use cases for summary cards and detail tables.
- `src/features/position-kpis/normalization`
  Strategy-style normalization engine with explicit unavailable reasons when a denominator is missing.
- `src/features/position-kpis/scoring`
  Z-score cohort scoring, direction inversion for negative metrics, 0-100 transformation, and weighted aggregate score.
- `src/features/position-kpis/ui`
  Presentation-only components for the summary and detail views.
- `scripts/analysis/position_kpis/opta_mapping.py`
  Phase 6 Opta adapter registry mapping functional KPI ids to source fields, formulas, mapping status, and TODOs.

## Opta KPI mapping

The mapping coverage and current Opta ambiguities are documented in `docs/position-kpis-opta-mapping.md`.
New snapshots include optional `mapping_traces` per row so each raw KPI value can be audited without coupling UI or scoring to Opta event details.
Those traces now flow into every `MetricScoreTrace` and are visible in the detail table: metric headers expose mapping status in the hover title, and detailed score traces show source fields, source events, formula, notes, and TODOs.

## Developer guide

Extension and QA instructions are documented in `docs/position-kpis-developer-guide.md`.

## Snapshot builder

The web reads only derived snapshot files from:

`scripts/scraping/data/derived/position_kpis`

Build one snapshot with:

```powershell
python -m scripts.analysis.position_kpis.build_player_metric_snapshot --league Premier_League --season 2024-2025
```

Build a lighter sample snapshot with:

```powershell
python -m scripts.analysis.position_kpis.build_player_metric_snapshot --league Premier_League --season 2024-2025 --max-files 25
```

## Current assumptions

- The comparable pool is global within each product position bucket.
- Position buckets are inferred heuristically from eventing lineup roles plus average touch-map width.
- `per90` and `per90_real` are active when their denominators exist in the snapshot.
- `effective_play_time`, `own_possession_effective`, and unresolved advanced metrics remain explicit placeholders until their Opta definitions are confirmed.
- `xg`, `xg_differential`, and `xg_per_shot` use `BFC xG v0`, a project-owned pre-shot model from EventingData, not official Opta xG.
- `goals_prevented` uses `BFC xGoT v0`, a project-owned post-shot model from EventingData, not official Opta xGoT.
- `xA` uses `BFC xA v0`, a project-owned expected-assist estimate from related pass-to-shot chains, not official Opta xA.

## Unresolved metrics

No configured Position KPIs are currently left unresolved in the Opta mapping registry. New KPIs with unconfirmed source fields should still surface in the UI as unavailable with explicit reasons instead of hidden assumptions.

`accelerations` is mapped as `BFC acceleration proxy v0`: an EventingData carry-burst estimate, not official tracking acceleration.
`throw_in_vaep_to_box` is mapped as `BFC throw-in box value proxy v0`: an EventingData post-throw-in xG sequence proxy, not official VAEP.

All currently resolvable EventingData KPIs are mapped. `short_medium_pass_accuracy` keeps its historical KPI id, but the active definition is strict short open-play pass accuracy: `Pass` with `Length < 15`, excluding `Long Ball`, `Cross`, `Corner Taken`, `Free Kick Taken`, `Throw-in`, and `Goal Kick`.
`progressive_carries_success_pct` is now sequence-derived from inferred pass receptions and controlled touches/recoveries; it uses `end_x - start_x >= 15`, minimum 5m movement, a 0.5s-15s window, and treats explicit losses plus unsuccessful `Pass`, `Take On`, and `Ball Touch` as failed terminals.
`BFC xG v0` deliberately avoids post-shot fields such as `Goal Mouth`, goalkeeper coordinates, and blocked-shot coordinates so it remains a pre-shot chance-quality estimate.
`BFC xGoT v0` deliberately uses post-shot `Goal Mouth Y/Z` and only non-penalty on-target shots so goalkeeper `goals_prevented` is `xgot_faced - non_penalty_goals_conceded`.
`BFC xA v0` credits the shot's `BFC xG v0` to the closest valid related same-team `Pass`, excluding penalties and own goals.
