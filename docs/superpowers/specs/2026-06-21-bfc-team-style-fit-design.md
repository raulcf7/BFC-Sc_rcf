# BFC Team Style Fit Design

## Goal

Add an informational Position KPIs table column that shows how similar the player's current team playing style is to Brentford FC's playing style. The value is a 0-100 percentage and is used for sorting and filtering only. It must not change the player's Position Score, metric traces, KPI weights, or position style definitions.

## Product Behavior

- Add a column labeled `BFC Style Fit` to the Position KPIs detail table.
- Display the value as a percentage, for example `88%`.
- Allow sorting by the column.
- Add an optional minimum filter, `Min BFC Style Fit`, so scouts can narrow the table to players whose current team context resembles Brentford.
- If the team style data for Brentford or the player's current team is unavailable, show `-`.
- When sorting, rows with unavailable fit values should appear after rows with numeric values.
- When a minimum fit filter is active, rows with unavailable fit values are excluded because they cannot prove they meet the threshold.

## Similarity Definition

The calculation should match the existing `TeamPlayingStyle` page:

- Use the same 20-dimensional team style vector:
  - scalar KPIs: `direct_speed`, `passes_per_sequence`, `long_ball_pct`, `progressive_pass_pct`, `lateral_back_pct`, `ppda`, `defensive_height`, `high_recoveries`, `high_recoveries_to_shot`, `field_tilt`, `xg_per_shot`, `xt_total`, `deep_completions_cross_pct`, `deep_completions_open_play_pct`, `deep_completions_set_piece_pct`
  - attack lane KPIs: `far_left`, `left`, `center`, `right`, `far_right`
- Normalize every dimension against the scoped population.
- Invert `ppda` and `long_ball_pct`.
- Compute Euclidean distance between the player's team vector and Brentford's normalized vector.
- Convert distance to percentage with the current scale: `max(0, round(100 - distance * 0.55))`.

The first implementation should use the global latest team style population, matching the default "Global" context in the Playing Style page. Brentford should resolve by entity UID or by Premier League/FotMob team identity rather than by display-name string alone.

## Architecture

Create a shared team style similarity module so the Playing Style page and Position KPIs service use one source of truth for vector keys, normalization, inversion, distance, and percentage conversion.

Position KPIs should consume the shared calculation in the application service:

- Load the selected season's Position KPI rows as today.
- Build or load the global team style population.
- Resolve the Brentford team style entry for the selected season when possible, otherwise use the latest Brentford style entry available.
- Build a lookup from team entity UID, team ID, and league/team fallback keys to `BFC Style Fit`.
- Enrich each `PositionScoreRow` with `teamStyleSimilarityToBrentford: number | null`.

This value belongs on the row as contextual metadata, not in `metrics`, `traces`, `ScoreExplainability`, or style weights.

## Data Flow

1. `getPositionDetail(...)` loads the position shard rows.
2. Existing filters select season, minutes, matches, and query.
3. Existing scoring produces `PositionScoreRow[]`.
4. A new enrichment step adds the BFC style fit value to each visible/scored row.
5. Sorting can use `teamStyleSimilarityToBrentford`.
6. The optional minimum fit filter applies before row limiting so counts and pagination remain honest.

## UI

The Position KPIs table adds a base column after `Position Score` named `BFC Style Fit`.

The filter panel adds a numeric input with a 0-100 range. It should follow the existing compact filter styling and query-string pattern. The URL parameter can be `minStyleFit`.

The value should be visually simple: bold percentage text with muted `-` for unavailable values. It should not use the same score badge treatment as `Position Score`, to avoid implying it is part of the player score.

## Error Handling

- Missing team style data returns `null` fit values without failing the page.
- Missing Brentford style data returns `null` fit values and can log a server-side warning.
- Missing or ambiguous team identity should fall back to league/team name matching only when entity IDs are not available.
- Invalid `minStyleFit` query values are clamped to `0-100`; empty values mean no filter.

## Testing

Add focused tests for:

- Shared similarity calculation matches the existing formula and handles inverse dimensions.
- Position detail rows receive BFC style fit without changing `aggregateScore`.
- Sorting by `teamStyleSimilarityToBrentford` places numeric values in the requested order and nulls last.
- `minStyleFit` filters rows before limiting.
- UI table config exposes the contextual column separately from metric columns.

Run:

```powershell
npm.cmd run test:position-kpis
npm.cmd run build
```

If shared calculation touches Python snapshot generation, also run the relevant `uv run python -m unittest ...` commands. The recommended design keeps this in TypeScript application code, so Python tests should not be required for the first implementation.
