import type { PositionId } from "./types";

const RAW_POSITION_TO_BUCKET: Record<string, PositionId> = {
    keeper: "goalkeeper",
    keeper_long: "goalkeeper",
    goalkeeper: "goalkeeper",
    centerback: "centre-back",
    centreback: "centre-back",
    rightcenterback: "centre-back",
    leftcenterback: "centre-back",
    sweeper: "centre-back",
    leftback: "full-back",
    rightback: "full-back",
    leftwingback: "full-back",
    rightwingback: "full-back",
    wingback: "full-back",
    centerdefensivemidfielder: "midfielder",
    defensivemidfielder: "midfielder",
    centralmidfielder: "midfielder",
    centermidfielder: "midfielder",
    centerattackingmidfielder: "midfielder",
    attackingmidfielder: "midfielder",
    leftmidfielder: "midfielder",
    rightmidfielder: "midfielder",
    leftwinger: "winger",
    rightwinger: "winger",
    winger: "winger",
    striker: "forward",
    secondstriker: "forward",
    centerforward: "forward",
    centreforward: "forward",
    forward: "forward",
};

export function mapRawPositionToBucket(rawPosition: string | null | undefined): PositionId | null {
    if (!rawPosition) return null;

    const normalized = rawPosition
        .toLowerCase()
        .trim()
        .replace(/\s+/g, "")
        .replace(/_/g, "");

    return RAW_POSITION_TO_BUCKET[normalized] || null;
}

export function getPositionIcon(positionId: PositionId): string {
    switch (positionId) {
        case "goalkeeper":
            return "GK";
        case "centre-back":
            return "CB";
        case "full-back":
            return "FB";
        case "midfielder":
            return "MF";
        case "winger":
            return "WG";
        case "forward":
            return "FW";
    }
}

