import { POSITION_KPI_PROFILES, POSITION_KPI_STYLES_BY_ID } from "../config/profiles";
import type { PositionCardSummary } from "../domain/types";

export function getPositionCardSummaries(): PositionCardSummary[] {
    return POSITION_KPI_PROFILES.map((profile) => {
        const styleId = profile.position.defaultStyleId;
        const defaultStyle = POSITION_KPI_STYLES_BY_ID[styleId];

        return {
            positionId: profile.position.id,
            positionLabel: profile.position.defaultLabel,
            positionDescription: profile.position.defaultDescription,
            styleId,
            styleLabel: defaultStyle?.defaultLabel ?? styleId,
            styleCount: profile.styles.length,
            primaryKpiCount: defaultStyle?.metrics.length ?? 0,
            playerCount: 0,
        };
    });
}
