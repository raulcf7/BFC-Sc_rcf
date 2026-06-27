import type { Position, PositionId } from "../domain/types";

export const POSITION_KPI_POSITIONS: Position[] = [
    {
        id: "goalkeeper",
        labelKey: "positionKpis.positions.goalkeeper",
        defaultLabel: "Goalkeeper",
        descriptionKey: "positionKpis.positions.goalkeeper.description",
        defaultDescription: "Shot-stopping and command of the area profile for goalkeepers.",
        defaultStyleId: "goalkeeper.default",
    },
    {
        id: "centre-back",
        labelKey: "positionKpis.positions.centreBack",
        defaultLabel: "Centre-back",
        descriptionKey: "positionKpis.positions.centreBack.description",
        defaultDescription: "Central defenders scored across stopper and ball-playing profiles.",
        defaultStyleId: "centre-back.stopper",
    },
    {
        id: "full-back",
        labelKey: "positionKpis.positions.fullBack",
        defaultLabel: "Full-back",
        descriptionKey: "positionKpis.positions.fullBack.description",
        defaultDescription: "Wide defenders with offensive and defensive weighting presets.",
        defaultStyleId: "full-back.offensive",
    },
    {
        id: "midfielder",
        labelKey: "positionKpis.positions.midfielder",
        defaultLabel: "Midfielder",
        descriptionKey: "positionKpis.positions.midfielder.description",
        defaultDescription: "Midfield roles spanning ball-winning, creation and box-to-box impact.",
        defaultStyleId: "midfielder.defensive",
    },
    {
        id: "winger",
        labelKey: "positionKpis.positions.winger",
        defaultLabel: "Winger",
        descriptionKey: "positionKpis.positions.winger.description",
        defaultDescription: "Wide attackers with inverted and traditional role weightings.",
        defaultStyleId: "winger.inverted",
    },
    {
        id: "forward",
        labelKey: "positionKpis.positions.forward",
        defaultLabel: "Forward",
        descriptionKey: "positionKpis.positions.forward.description",
        defaultDescription: "Striker and second-striker scoring profiles.",
        defaultStyleId: "forward.striker",
    },
];

export const POSITION_KPI_POSITIONS_BY_ID = Object.fromEntries(
    POSITION_KPI_POSITIONS.map((position) => [position.id, position])
) as Record<PositionId, Position>;
