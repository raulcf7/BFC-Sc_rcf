import { POSITION_KPI_POSITIONS } from "./positions";
import { POSITION_KPI_PLAY_STYLES, POSITION_KPI_STYLES_BY_ID } from "./styles";
import type { PositionId, PositionKpiProfile } from "../domain/types";

export const POSITION_KPI_PROFILES: PositionKpiProfile[] = POSITION_KPI_POSITIONS.map((position) => ({
    position,
    styles: POSITION_KPI_PLAY_STYLES.filter((style) => style.positionId === position.id),
}));

export const POSITION_KPI_PROFILES_BY_POSITION = Object.fromEntries(
    POSITION_KPI_PROFILES.map((profile) => [profile.position.id, profile])
) as Record<PositionId, PositionKpiProfile>;

export { POSITION_KPI_STYLES_BY_ID };
