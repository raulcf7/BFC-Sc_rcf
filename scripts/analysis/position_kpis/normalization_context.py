from __future__ import annotations

from dataclasses import dataclass


@dataclass
class PlayerContextAccumulator:
    matches: int = 0
    starts: int = 0
    minutes_played: float = 0.0
    minutes_played_real: float = 0.0
    actions_total: int = 0
    effective_play_time: float | None = None
    own_possession_effective_time: float | None = None
    clean_sheets: int = 0
    goals_conceded: int = 0
    shots_against: int = 0

    def to_payload(self) -> dict[str, float | int | None]:
        return {
            "matches": self.matches,
            "starts": self.starts,
            "minutes_played": round(self.minutes_played, 2),
            "minutes_played_real": round(self.minutes_played_real, 2),
            "actions_total": self.actions_total,
            "effective_play_time": round(self.effective_play_time, 2) if self.effective_play_time is not None else None,
            "own_possession_effective_time": round(self.own_possession_effective_time, 2)
            if self.own_possession_effective_time is not None
            else None,
            "clean_sheets": self.clean_sheets,
            "goals_conceded": self.goals_conceded,
            "shots_against": self.shots_against,
        }
