'use server';

import { getLeagueTOTW, getLeagueStats } from './data';

export async function getLeagueTOTWAction(leagueId: string, roundId: string | number) {
    return await getLeagueTOTW(leagueId, roundId);
}

export async function getLeagueStatsAction(leagueId: string) {
    return await getLeagueStats(leagueId);
}
