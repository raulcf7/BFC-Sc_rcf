# Position KPIs Opta Mapping

Phase 6 adds an explicit adapter between functional KPI ids and Opta EventingData-derived fields.

The registry lives in:

`scripts/analysis/position_kpis/opta_mapping.py`

The snapshot builder calls `resolve_all_kpi_values(player, context)` and writes:

- `metrics`: raw KPI values consumed by normalization and scoring.
- `unresolved`: unavailable KPI reasons consumed by explainability.
- `mapping_traces`: auditable source fields, source events, formula, notes, status, and TODOs.

## Coverage Map

### Mapped

These KPIs have a concrete mapping from the current eventing accumulator or match context:

- `throw_in_vaep_to_box`
- `save_percentage`
- `goals_prevented`
- `keeper_claims`
- `keeper_sweeper_actions`
- `back_passes_received_from_goalkeeper`
- `aerial_duels_won`
- `aerial_duels_won_pct`
- `clean_sheets`
- `goals_conceded`
- `shots_against`
- `interceptions`
- `xg`
- `defensive_pressures`
- `defensive_duels_won_pct`
- `one_v_one_defensive_duels_won_pct`
- `fouls_committed`
- `clearances`
- `progressive_carries_success_pct`
- `losses_own_half`
- `progressive_pass_accuracy`
- `long_ball_accuracy`
- `line_breaking_passes`
- `recoveries`
- `recoveries_final_third`
- `recoveries_opponent_half`
- `quick_recoveries_after_loss`
- `offensive_duels_won_pct`
- `dangerous_dribble_success_pct`
- `xg_differential`
- `cross_accuracy_to_box`
- `pass_accuracy_to_box`
- `xA`
- `forward_pass_accuracy`
- `final_third_pass_accuracy`
- `ball_losses`
- `short_medium_pass_accuracy`
- `goals`
- `shots_on_target`
- `assists`
- `key_passes`
- `shots_per_goal`
- `accelerations`
- `first_goals`
- `non_penalty_goals`
- `xg_per_shot`
- `passes_ending_in_shot`
- `touches_in_opp_box`
- `winning_goals`
- `goals_from_crosses`

### Partially Mapped

No KPIs are currently marked as partial.

### Unavailable

No configured Position KPIs currently return `unavailable`. Any newly added KPI whose exact Opta field, qualifier, sequence rule, or external feed is not confirmed should be registered here as `unavailable` or `partial` rather than guessed.

## Real Ambiguities Found In Opta EventingData

- `scripts/scraping/opta_mappings.py` exposes Opta qualifier ids for advanced concepts such as `Shot Xg`, `xG Carry`, `Related Event ID`, `Cross`, `Assist`, `Through Ball`, `Offensive`, and `Defensive`.
- Use `scripts/analysis/position_kpis/audit_opta_qualifiers.py` before activating an advanced KPI. The latest sample report is `docs/position-kpis-opta-qualifier-audit.md`.
- In the Bundesliga 2025-2026 25-file audit sample, official Opta `Shot Xg` and `xG Carry` did not appear, so the project now uses a clearly labelled `BFC xG v0` pre-shot estimate instead of official Opta xG.
- The same audit found `Related Event ID`, `Cross`, `Assist`, `Through Ball`, `Offensive`, and `Defensive`, so shot-chain and duel refinements can be investigated from EventingData.
- `goals_from_crosses` is now mapped from `Goal` events whose related pass event has the `Cross` qualifier.
- `passes_ending_in_shot` now uses shot-chain `Related Event ID` in addition to `keyPass`.
- `line_breaking_passes` is now mapped from successful `Through Ball` / `Put Through` passes.
- `ball_losses` now counts unsuccessful `Pass` and `Take On` events plus explicit loss events.
- `losses_own_half` uses the same loss definition and `x < 50`.
- `forward_pass_accuracy` uses `Pass End X > start x + 5`.
- `progressive_pass_accuracy` uses `Pass End X - start x >= 15`.
- `dangerous_dribble_success_pct` uses `Take On` events starting at `x >= 66.7`.
- `offensive_duels_won_pct` uses duel-like events with Opta `Offensive` qualifier.
- `one_v_one_defensive_duels_won_pct` uses defensive `Tackle` / `Challenge` events with Opta `Defensive` qualifier; Opta `1 on 1` is not used because it is shot/keeper oriented.
- `short_medium_pass_accuracy` uses strict short open-play passes: `Length < 15`, excluding `Long Ball`, `Cross`, `Corner Taken`, `Free Kick Taken`, `Throw-in`, and `Goal Kick`.
- `quick_recoveries_after_loss` counts a `Ball Recovery` by the same team within 5 seconds after that team lost the ball.
- `back_passes_received_from_goalkeeper` counts successful passes received by the goalkeeper. The goalkeeper is identified via `Team Set Up` qualifier 30 plus `Team Player Formation` qualifier 131 where position is `1`; the receiver is inferred from the next same-team on-ball event because `Pass` events do not expose an explicit receiver id.
- `defensive_pressures` is a proxy, not a dedicated Opta pressure event: it counts `Tackle` / `Challenge` with `Defensive` qualifier plus `Foul` with `Attempted Tackle`; `Aerial`, `Interception`, and `Ball Recovery` are excluded to avoid KPI duplication.
- `progressive_carries_success_pct` is reconstructed from event sequences, not a single Opta field: it uses inferred pass receptions from `Pass End X/Y` plus controlled touches/recoveries, requires `end_x - start_x >= 15`, minimum 5m movement, and a 0.5s-15s window. Successful terminals exclude explicit losses plus unsuccessful `Pass`, `Take On`, and `Ball Touch`.
- `accelerations` is mapped as `BFC acceleration proxy v0`, not official tracking acceleration. It reuses reconstructed carries and counts ball-carry bursts where distance >= 10m, forward gain >= 10m, duration <= 5s, and estimated speed >= 3m/s after converting Opta 0-100 coordinates to a 105m x 68m pitch.
- `throw_in_vaep_to_box` is mapped as `BFC throw-in box value proxy v0`, not official VAEP. It sums `BFC xG v0` from non-penalty, non-own-goal same-team shots within 10 seconds and 5 same-team events after a successful `Throw-in` pass ending in the opposition box.
- `xg` is mapped from `BFC xG v0`, a pre-shot estimate based on shot coordinates, distance, angle, body part, `Big Chance`, `1 on 1`, assisted/corner/out-of-box context, and related-pass `Cross` / `Through Ball`. It deliberately excludes post-shot `Goal Mouth`, goalkeeper-coordinate, and blocked-coordinate fields.
- `xg_differential` is `goals - xg`, using `BFC xG v0`.
- `xg_per_shot` is `xg / (shots_on_target + misses + shots_post)`, using `BFC xG v0`.
- `goals_prevented` is mapped from `BFC xGoT v0`: `xgot_faced - non_penalty_goals_conceded`. It uses only non-penalty on-target shots (`Attempt Saved` and `Goal`), excludes `Penalty` and `Own Goal`, and uses post-shot `Goal Mouth Y/Z` plus the BFC pre-shot xG inputs.
- `xA` is mapped from `BFC xA v0`: sum of `BFC xG v0` from non-penalty, non-own-goal shots whose closest valid related same-team `Pass` belongs to the player. It is not official Opta xA.
- Official Opta xGoT is not present in the inspected EventingData payloads; `goals_prevented` therefore uses project-owned `BFC xGoT v0`.
- Dedicated pressure events are not visible as a stable event type in the current samples.
- Progressive carries are sequence-derived and should be spot-checked against a small hand-tagged Opta sample before product sign-off.
- Official physical accelerations remain a tracking-data metric. Current `accelerations` is only the project-owned EventingData proxy described above.
- Goals from crosses should be spot-checked against raw Opta sequences, but the related-event attribution is now implemented.

## Notes

- `shots_per_goal` is now calculated as `(shots_on_target + misses + shots_post) / goals`. `shots_on_target` already includes goals in the accumulator, so goals are not added twice.
- The registry does not touch the existing entity/name-resolution engine.
- UI and scoring remain decoupled: they consume `metrics` and `unresolved`; `mapping_traces` is available for future tooltips or audit panels.
