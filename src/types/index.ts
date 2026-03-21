export type Position = 'GK' | 'DF' | 'MF' | 'FW';

export interface Player {
    id: string;
    name: string;
    photo?: string;
    teamId: string;
    leagueId: string;
    position: Position;
    nationality: string;
    age: number;
    marketValue: number;
    stats: {
        matches: number;
        goals: number;
        assists: number;
        [key: string]: number; // Accumulated metrics
    };
    kpis: {
        objectiveRating: number;
        styleRatings: Record<string, number>; // e.g., "Ball Playing: 85"
    };
    subjective: {
        averageRating: number;
        evaluations: PlayerEvaluation[];
    };
}

export interface PlayerEvaluation {
    id: string;
    date: string;
    match: string;
    comment: string;
    rating: number; // 1-5
    metrics: Record<string, number>; // Specific subjective metrics with percentages
}

export interface Team {
    id: string;
    name: string;
    logo: string;
    leagueId: string;
    lastXI: string[]; // Player IDs
}

export interface League {
    id: string;
    name: string;
    fotmobId?: number;
    country: string;
    flag: string;
    flagUrl?: string;
    logo: string;
}

export interface DashboardSettings {
    objectiveWeight: number; // e.g., 0.4
    subjectiveWeight: number; // e.g., 0.6
}
