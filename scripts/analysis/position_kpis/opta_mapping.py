from __future__ import annotations

from dataclasses import dataclass, field
from typing import Callable, Literal

from scripts.analysis.position_kpis.extractors import PlayerMetricAccumulator, build_ratio
from scripts.analysis.position_kpis.normalization_context import PlayerContextAccumulator


MappingStatus = Literal["mapped", "partial", "unavailable"]
MappingKind = Literal["direct", "derived", "percentage", "ratio"]
ResolverFn = Callable[[PlayerMetricAccumulator, PlayerContextAccumulator], float | None]


@dataclass(frozen=True)
class KpiOptaMappingTrace:
    kpi_id: str
    status: MappingStatus
    kind: MappingKind
    source_fields: tuple[str, ...] = ()
    source_events: tuple[str, ...] = ()
    formula: str | None = None
    notes: tuple[str, ...] = ()
    todo: str | None = None

    def to_payload(self) -> dict:
        return {
            "kpi_id": self.kpi_id,
            "status": self.status,
            "kind": self.kind,
            "source_fields": list(self.source_fields),
            "source_events": list(self.source_events),
            "formula": self.formula,
            "notes": list(self.notes),
            "todo": self.todo,
        }


@dataclass(frozen=True)
class KpiOptaValueResult:
    kpi_id: str
    value: float | None
    trace: KpiOptaMappingTrace
    unavailable_reason: str | None = None


@dataclass(frozen=True)
class KpiOptaMapping:
    kpi_id: str
    status: MappingStatus
    kind: MappingKind
    source_fields: tuple[str, ...] = ()
    source_events: tuple[str, ...] = ()
    formula: str | None = None
    notes: tuple[str, ...] = ()
    todo: str | None = None
    resolver: ResolverFn | None = None

    def resolve(self, player: PlayerMetricAccumulator, context: PlayerContextAccumulator) -> KpiOptaValueResult:
        trace = KpiOptaMappingTrace(
            kpi_id=self.kpi_id,
            status=self.status,
            kind=self.kind,
            source_fields=self.source_fields,
            source_events=self.source_events,
            formula=self.formula,
            notes=self.notes,
            todo=self.todo,
        )

        if self.status == "unavailable":
            return KpiOptaValueResult(
                kpi_id=self.kpi_id,
                value=None,
                trace=trace,
                unavailable_reason=(self.todo or "KPI mapping is unavailable.").removeprefix("TODO: ").strip(),
            )

        if self.resolver is None:
            return KpiOptaValueResult(
                kpi_id=self.kpi_id,
                value=None,
                trace=trace,
                unavailable_reason=f"KPI {self.kpi_id} has no resolver implementation.",
            )

        return KpiOptaValueResult(
            kpi_id=self.kpi_id,
            value=self.resolver(player, context),
            trace=trace,
            unavailable_reason=None,
        )


def _metric(field_name: str) -> ResolverFn:
    return lambda player, _context: float(player.metrics.get(field_name, 0.0))


def _context(field_name: str) -> ResolverFn:
    return lambda _player, context: float(getattr(context, field_name, 0.0) or 0.0)


def _ratio(numerator_field: str, denominator_field: str) -> ResolverFn:
    return lambda player, _context: build_ratio(
        float(player.metrics.get(numerator_field, 0.0)),
        float(player.metrics.get(denominator_field, 0.0)),
    )


def _save_percentage(player: PlayerMetricAccumulator, context: PlayerContextAccumulator) -> float | None:
    saves = float(player.metrics.get("saves", 0.0))
    return build_ratio(saves, saves + float(context.goals_conceded or 0.0))


def _shots_per_goal(player: PlayerMetricAccumulator, _context: PlayerContextAccumulator) -> float | None:
    # shots_on_target already includes goals in the accumulator.
    total_shots = _total_shots(player)
    return build_ratio(total_shots, float(player.metrics.get("goals", 0.0)))


def _total_shots(player: PlayerMetricAccumulator) -> float:
    return (
        float(player.metrics.get("shots_on_target", 0.0))
        + float(player.metrics.get("misses", 0.0))
        + float(player.metrics.get("shots_post", 0.0))
    )


def _xg_differential(player: PlayerMetricAccumulator, _context: PlayerContextAccumulator) -> float | None:
    return float(player.metrics.get("goals", 0.0)) - float(player.metrics.get("xg", 0.0))


def _xg_per_shot(player: PlayerMetricAccumulator, _context: PlayerContextAccumulator) -> float | None:
    return build_ratio(float(player.metrics.get("xg", 0.0)), _total_shots(player))


def _goals_prevented(player: PlayerMetricAccumulator, _context: PlayerContextAccumulator) -> float | None:
    return float(player.metrics.get("xgot_faced", 0.0)) - float(player.metrics.get("non_penalty_goals_conceded", 0.0))


def _direct(
    kpi_id: str,
    source_field: str,
    source_events: tuple[str, ...],
    *,
    notes: tuple[str, ...] = (),
) -> KpiOptaMapping:
    return KpiOptaMapping(
        kpi_id=kpi_id,
        status="mapped",
        kind="direct",
        source_fields=(f"player.metrics.{source_field}",),
        source_events=source_events,
        formula=source_field,
        notes=notes,
        resolver=_metric(source_field),
    )


def _context_direct(kpi_id: str, context_field: str, source_events: tuple[str, ...]) -> KpiOptaMapping:
    return KpiOptaMapping(
        kpi_id=kpi_id,
        status="mapped",
        kind="derived",
        source_fields=(f"context.{context_field}",),
        source_events=source_events,
        formula=context_field,
        resolver=_context(context_field),
    )


def _percentage(
    kpi_id: str,
    numerator_field: str,
    denominator_field: str,
    source_events: tuple[str, ...],
    *,
    status: MappingStatus = "mapped",
    notes: tuple[str, ...] = (),
) -> KpiOptaMapping:
    return KpiOptaMapping(
        kpi_id=kpi_id,
        status=status,
        kind="percentage",
        source_fields=(f"player.metrics.{numerator_field}", f"player.metrics.{denominator_field}"),
        source_events=source_events,
        formula=f"{numerator_field} / {denominator_field}",
        notes=notes,
        resolver=_ratio(numerator_field, denominator_field),
    )


def _unavailable(kpi_id: str, todo: str, *, kind: MappingKind = "derived") -> KpiOptaMapping:
    return KpiOptaMapping(
        kpi_id=kpi_id,
        status="unavailable",
        kind=kind,
        todo=f"TODO: {todo}",
    )


KPI_OPTA_MAPPING_REGISTRY: dict[str, KpiOptaMapping] = {
    "throw_in_vaep_to_box": KpiOptaMapping(
        kpi_id="throw_in_vaep_to_box",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.throw_in_vaep_to_box",),
        source_events=("Pass", "Miss", "Attempt Saved", "Goal", "Post"),
        formula=(
            "sum(BFC xG v0 from non-penalty, non-own-goal same-team shots within 10 seconds "
            "and 5 same-team events after a successful Throw-in Pass ending in the opposition box)"
        ),
        notes=(
            "BFC throw-in box value proxy v0 is a post-throw-in xG sequence proxy, not official VAEP.",
            "Throw-in to box means successful Pass with Throw-in qualifier and Pass End X >= 83, 21 <= Pass End Y <= 79.",
            "The possession window closes on opponent on-ball events, team ball losses, period changes, 10 seconds, or more than 5 same-team events.",
        ),
        resolver=_metric("throw_in_vaep_to_box"),
    ),
    "goals_prevented": KpiOptaMapping(
        kpi_id="goals_prevented",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.xgot_faced", "player.metrics.non_penalty_goals_conceded"),
        source_events=("Attempt Saved", "Goal"),
        formula="xgot_faced - non_penalty_goals_conceded",
        notes=(
            "BFC xGoT v0 is a proprietary post-shot estimate from Opta EventingData, not official Opta xGoT.",
            "Only non-penalty on-target shots are included: Attempt Saved and Goal.",
            "Penalty and Own Goal events are excluded from xGoT faced and non-penalty goals conceded.",
        ),
        resolver=_goals_prevented,
    ),
    "save_percentage": KpiOptaMapping(
        kpi_id="save_percentage",
        status="mapped",
        kind="percentage",
        source_fields=("player.metrics.saves", "context.goals_conceded"),
        source_events=("Save", "Attempt Saved", "Goal"),
        formula="saves / (saves + goals_conceded)",
        resolver=_save_percentage,
    ),
    "keeper_claims": _direct("keeper_claims", "keeper_claims", ("Claim",)),
    "keeper_sweeper_actions": _direct("keeper_sweeper_actions", "keeper_sweeper_actions", ("Keeper Sweeper",)),
    "aerial_duels_won": _direct("aerial_duels_won", "aerial_duel_wins", ("Aerial",)),
    "aerial_duels_won_pct": _percentage("aerial_duels_won_pct", "aerial_duel_wins", "aerial_duel_attempts", ("Aerial",)),
    "back_passes_received_from_goalkeeper": KpiOptaMapping(
        kpi_id="back_passes_received_from_goalkeeper",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.back_passes_received_from_goalkeeper",),
        source_events=("Team Set Up", "Pass"),
        formula="count(successful same-team Pass where the next same-team on-ball event is by the goalkeeper)",
        notes=(
            "Goalkeeper is identified from Team Set Up qualifier 30 plus Team Player Formation qualifier 131 where formation position is 1.",
            "Pass receiver is inferred from the next same-team on-ball event because current Pass events do not expose an explicit receiver id.",
        ),
        resolver=_metric("back_passes_received_from_goalkeeper"),
    ),
    "clean_sheets": _context_direct("clean_sheets", "clean_sheets", ("Goal", "Team Set Up")),
    "goals_conceded": _context_direct("goals_conceded", "goals_conceded", ("Goal",)),
    "shots_against": _context_direct("shots_against", "shots_against", ("Miss", "Attempt Saved", "Goal", "Post")),
    "interceptions": _direct("interceptions", "interceptions", ("Interception",)),
    "xg": KpiOptaMapping(
        kpi_id="xg",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.xg",),
        source_events=("Miss", "Attempt Saved", "Goal", "Post"),
        formula="sum(BFC pre-shot xG estimate per shot)",
        notes=(
            "BFC xG v0 is a proprietary pre-shot estimate from Opta EventingData, not official Opta xG.",
            "Uses shot x/y, distance, angle, body part, Big Chance, 1 on 1, assisted/corner/out-of-box context, and related-pass Cross/Through Ball.",
            "Excludes post-shot Goal Mouth, goalkeeper-coordinate, and blocked-coordinate fields.",
        ),
        resolver=_metric("xg"),
    ),
    "defensive_pressures": KpiOptaMapping(
        kpi_id="defensive_pressures",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.defensive_pressures",),
        source_events=("Tackle", "Challenge", "Foul"),
        formula="count(Tackle or Challenge with Defensive qualifier, plus Foul with Attempted Tackle qualifier)",
        notes=(
            "Proxy mapping: current EventingData does not expose a dedicated Opta pressure event.",
            "Aerials, Interceptions, and Ball Recovery are excluded to avoid duplicating other KPIs.",
        ),
        resolver=_metric("defensive_pressures"),
    ),
    "defensive_duels_won_pct": _percentage(
        "defensive_duels_won_pct",
        "defensive_duel_wins",
        "defensive_duel_attempts",
        ("Tackle", "Challenge"),
    ),
    "one_v_one_defensive_duels_won_pct": _percentage(
        "one_v_one_defensive_duels_won_pct",
        "one_v_one_defensive_duel_wins",
        "one_v_one_defensive_duel_attempts",
        ("Tackle", "Challenge"),
        notes=("Uses defensive Tackle/Challenge events with Opta Defensive qualifier; Opta 1 on 1 is not used because it is shot/keeper oriented.",),
    ),
    "fouls_committed": _direct("fouls_committed", "fouls_committed", ("Foul",)),
    "clearances": _direct("clearances", "clearances", ("Clearance",)),
    "progressive_carries_success_pct": KpiOptaMapping(
        kpi_id="progressive_carries_success_pct",
        status="mapped",
        kind="percentage",
        source_fields=("player.metrics.progressive_carry_success", "player.metrics.progressive_carry_attempts"),
        source_events=(
            "Pass",
            "Ball Touch",
            "Take On",
            "Ball Recovery",
            "Interception",
            "Dispossessed",
            "Possession Loss",
            "Failed Touch",
            "Turnover",
            "Miss",
            "Attempt Saved",
            "Goal",
            "Post",
        ),
        formula="progressive_carry_success / progressive_carry_attempts; progressive carry means end_x - start_x >= 15",
        notes=(
            "Reconstructed carry sequence: same-player possession movement from a controlled start point or inferred pass reception to the next on-ball terminal event.",
            "Progressive threshold is end_x - start_x >= 15, with a minimum 5m movement and 0.5s-15s event window.",
            "Successful terminal actions exclude explicit loss events plus unsuccessful Pass, Take On, and Ball Touch.",
        ),
        resolver=_ratio("progressive_carry_success", "progressive_carry_attempts"),
    ),
    "losses_own_half": KpiOptaMapping(
        kpi_id="losses_own_half",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.losses_own_half",),
        source_events=("Pass", "Take On", "Dispossessed", "Possession Loss", "Failed Touch", "Turnover"),
        formula="count(unsuccessful Pass or Take On, plus explicit loss event, where event x < 50)",
        notes=("Own half follows Opta event coordinates on a 0-100 pitch: x < 50.",),
        resolver=_metric("losses_own_half"),
    ),
    "progressive_pass_accuracy": _percentage(
        "progressive_pass_accuracy",
        "progressive_pass_success",
        "progressive_pass_attempts",
        ("Pass",),
        notes=("Progressive pass is defined as Pass End X - start x >= 15.",),
    ),
    "long_ball_accuracy": _percentage("long_ball_accuracy", "long_ball_success", "long_ball_attempts", ("Pass",)),
    "line_breaking_passes": KpiOptaMapping(
        kpi_id="line_breaking_passes",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.line_breaking_passes",),
        source_events=("Pass",),
        formula="count(successful Pass with Through Ball or Put Through qualifier)",
        notes=("Validated against Opta Through Ball / Put Through qualifiers.",),
        resolver=_metric("line_breaking_passes"),
    ),
    "recoveries": _direct("recoveries", "recoveries", ("Ball Recovery",)),
    "recoveries_final_third": KpiOptaMapping(
        kpi_id="recoveries_final_third",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.recoveries_final_third",),
        source_events=("Ball Recovery",),
        formula="count(Ball Recovery where x >= 66.7)",
        resolver=_metric("recoveries_final_third"),
    ),
    "recoveries_opponent_half": KpiOptaMapping(
        kpi_id="recoveries_opponent_half",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.recoveries_opponent_half",),
        source_events=("Ball Recovery",),
        formula="count(Ball Recovery where x >= 50)",
        resolver=_metric("recoveries_opponent_half"),
    ),
    "quick_recoveries_after_loss": KpiOptaMapping(
        kpi_id="quick_recoveries_after_loss",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.quick_recoveries_after_loss",),
        source_events=("Pass", "Take On", "Dispossessed", "Possession Loss", "Failed Touch", "Turnover", "Ball Recovery"),
        formula="count(Ball Recovery by the same team within 5 seconds after that team lost the ball)",
        notes=("Team loss means unsuccessful Pass or Take On plus explicit loss events.",),
        resolver=_metric("quick_recoveries_after_loss"),
    ),
    "offensive_duels_won_pct": _percentage(
        "offensive_duels_won_pct",
        "offensive_duel_wins",
        "offensive_duel_attempts",
        ("Aerial", "Challenge", "Tackle", "Take On"),
        notes=("Counts offensive duel attempts/wins across duel-like events carrying the Opta Offensive qualifier.",),
    ),
    "dangerous_dribble_success_pct": _percentage(
        "dangerous_dribble_success_pct",
        "dangerous_take_on_success",
        "dangerous_take_on_attempts",
        ("Take On",),
        notes=("Dangerous zone is defined as event x >= 66.7.",),
    ),
    "xg_differential": KpiOptaMapping(
        kpi_id="xg_differential",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.goals", "player.metrics.xg"),
        source_events=("Miss", "Attempt Saved", "Goal", "Post"),
        formula="goals - xg",
        notes=("Uses BFC xG v0, not official Opta xG.",),
        resolver=_xg_differential,
    ),
    "cross_accuracy_to_box": _percentage(
        "cross_accuracy_to_box",
        "cross_to_box_success",
        "cross_to_box_attempts",
        ("Pass",),
    ),
    "pass_accuracy_to_box": _percentage(
        "pass_accuracy_to_box",
        "pass_to_box_success",
        "pass_to_box_attempts",
        ("Pass",),
    ),
    "xA": KpiOptaMapping(
        kpi_id="xA",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.xA",),
        source_events=("Pass", "Miss", "Attempt Saved", "Goal", "Post"),
        formula="sum(BFC xG v0 for non-penalty, non-own-goal shots whose closest valid related same-team Pass belongs to the player)",
        notes=(
            "BFC xA v0 is a proprietary expected-assist estimate from Opta EventingData, not official Opta xA.",
            "Shot xG comes from BFC xG v0.",
            "When multiple related passes exist, xA is credited only to the closest valid same-team Pass by event order.",
            "Penalty and Own Goal shots are excluded.",
        ),
        resolver=_metric("xA"),
    ),
    "short_medium_pass_accuracy": _percentage(
        "short_medium_pass_accuracy",
        "short_medium_pass_success",
        "short_medium_pass_attempts",
        ("Pass",),
        notes=("Uses strict short open-play passes: Length < 15, excluding Long Ball, Cross, Corner Taken, Free Kick Taken, Throw-in, and Goal Kick.",),
    ),
    "forward_pass_accuracy": _percentage(
        "forward_pass_accuracy",
        "forward_pass_success",
        "forward_pass_attempts",
        ("Pass",),
        notes=("Forward pass is defined as Pass End X > start x + 5; only Pass events are included, so clearances are excluded.",),
    ),
    "final_third_pass_accuracy": _percentage(
        "final_third_pass_accuracy",
        "final_third_pass_success",
        "final_third_pass_attempts",
        ("Pass",),
    ),
    "ball_losses": KpiOptaMapping(
        kpi_id="ball_losses",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.ball_losses",),
        source_events=("Pass", "Take On", "Dispossessed", "Possession Loss", "Failed Touch", "Turnover"),
        formula="count(unsuccessful Pass or Take On, plus explicit loss event)",
        notes=("Failed passes are counted as ball losses per product definition.",),
        resolver=_metric("ball_losses"),
    ),
    "goals_from_crosses": KpiOptaMapping(
        kpi_id="goals_from_crosses",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.goals_from_crosses",),
        source_events=("Goal", "Pass"),
        formula="count(Goal where Related Event ID or 2nd Related Event ID points to a same-team Pass with Cross qualifier)",
        resolver=_metric("goals_from_crosses"),
    ),
    "goals": _direct("goals", "goals", ("Goal",)),
    "shots_on_target": _direct("shots_on_target", "shots_on_target", ("Attempt Saved", "Goal")),
    "assists": _direct("assists", "assists", ("Pass",), notes=("Uses Assist or Intentional Assist qualifiers.",)),
    "key_passes": _direct("key_passes", "key_passes", ("Pass",), notes=("Uses keyPass == 1 in the Opta event payload.",)),
    "shots_per_goal": KpiOptaMapping(
        kpi_id="shots_per_goal",
        status="mapped",
        kind="ratio",
        source_fields=(
            "player.metrics.shots_on_target",
            "player.metrics.misses",
            "player.metrics.shots_post",
            "player.metrics.goals",
        ),
        source_events=("Miss", "Attempt Saved", "Goal", "Post"),
        formula="(shots_on_target + misses + shots_post) / goals",
        resolver=_shots_per_goal,
    ),
    "accelerations": KpiOptaMapping(
        kpi_id="accelerations",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.accelerations",),
        source_events=(
            "Pass",
            "Ball Touch",
            "Take On",
            "Ball Recovery",
            "Interception",
            "Dispossessed",
            "Possession Loss",
            "Failed Touch",
            "Turnover",
            "Miss",
            "Attempt Saved",
            "Goal",
            "Post",
        ),
        formula=(
            "count(reconstructed same-player carry where distance_m >= 10, "
            "forward_gain_m >= 10, duration_s <= 5, and distance_m / duration_s >= 3)"
        ),
        notes=(
            "BFC acceleration proxy v0 is a ball-carry burst estimate from Opta EventingData, not official tracking acceleration.",
            "Coordinates are converted from Opta 0-100 event coordinates to a 105m x 68m pitch before distance and speed checks.",
            "Start points come from inferred pass receptions or controlled Ball Touch / Take On / Ball Recovery / Interception events.",
        ),
        resolver=_metric("accelerations"),
    ),
    "first_goals": _direct("first_goals", "first_goals", ("Goal",), notes=("Assigned to the first non-own-goal scorer in match order.",)),
    "non_penalty_goals": _direct("non_penalty_goals", "non_penalty_goals", ("Goal",), notes=("Excludes Goal events with Penalty qualifier.",)),
    "xg_per_shot": KpiOptaMapping(
        kpi_id="xg_per_shot",
        status="mapped",
        kind="ratio",
        source_fields=("player.metrics.xg", "player.metrics.shots_on_target", "player.metrics.misses", "player.metrics.shots_post"),
        source_events=("Miss", "Attempt Saved", "Goal", "Post"),
        formula="xg / (shots_on_target + misses + shots_post)",
        notes=("Uses BFC xG v0; shots_on_target already includes goals.",),
        resolver=_xg_per_shot,
    ),
    "passes_ending_in_shot": _direct(
        "passes_ending_in_shot",
        "passes_ending_in_shot",
        ("Pass", "Miss", "Attempt Saved", "Goal", "Post"),
        notes=("Credited from keyPass and shot events whose Related Event ID points to the pass event.",),
    ),
    "touches_in_opp_box": KpiOptaMapping(
        kpi_id="touches_in_opp_box",
        status="mapped",
        kind="derived",
        source_fields=("player.metrics.touches_in_opp_box",),
        source_events=("Pass", "Ball Touch", "Take On", "Dispossessed", "Miss", "Attempt Saved", "Goal", "Post"),
        formula="count(touch event where x >= 83 and 21 <= y <= 79)",
        resolver=_metric("touches_in_opp_box"),
    ),
    "winning_goals": _direct("winning_goals", "winning_goals", ("Goal",), notes=("Derived from final score and goal order.")),
}


def resolve_kpi_value(
    kpi_id: str,
    player: PlayerMetricAccumulator,
    context: PlayerContextAccumulator,
) -> KpiOptaValueResult:
    mapping = KPI_OPTA_MAPPING_REGISTRY.get(kpi_id)
    if not mapping:
        trace = KpiOptaMappingTrace(
            kpi_id=kpi_id,
            status="unavailable",
            kind="derived",
            todo=f"TODO: Register an Opta resolver for KPI {kpi_id}.",
        )
        return KpiOptaValueResult(
            kpi_id=kpi_id,
            value=None,
            trace=trace,
            unavailable_reason=f"No Opta mapping is registered for KPI {kpi_id}.",
        )
    return mapping.resolve(player, context)


def resolve_all_kpi_values(
    player: PlayerMetricAccumulator,
    context: PlayerContextAccumulator,
) -> tuple[dict[str, float | None], dict[str, str], dict[str, dict]]:
    metrics: dict[str, float | None] = {}
    unresolved: dict[str, str] = {}
    mapping_traces: dict[str, dict] = {}

    for kpi_id in KPI_OPTA_MAPPING_REGISTRY:
        result = resolve_kpi_value(kpi_id, player, context)
        metrics[kpi_id] = result.value
        mapping_traces[kpi_id] = result.trace.to_payload()
        if result.unavailable_reason:
            unresolved[kpi_id] = result.unavailable_reason

    return metrics, unresolved, mapping_traces


def get_kpi_mapping_coverage() -> dict[str, list[dict]]:
    coverage: dict[str, list[dict]] = {
        "mapped": [],
        "partial": [],
        "unavailable": [],
    }

    for mapping in KPI_OPTA_MAPPING_REGISTRY.values():
        coverage[mapping.status].append(
            {
                "kpi_id": mapping.kpi_id,
                "kind": mapping.kind,
                "source_fields": list(mapping.source_fields),
                "source_events": list(mapping.source_events),
                "formula": mapping.formula,
                "notes": list(mapping.notes),
                "todo": mapping.todo,
            }
        )

    return coverage
