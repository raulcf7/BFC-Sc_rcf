import { getLeagueStatsAction } from '@/lib/actions';

export const DEFAULT_TEAM_COLOR = '#1a1a1a';

/**
 * Gets the primary color for a team.
 * Prioritizes the color from teamData.teamColors, falls back to searching in league stats.
 */
export async function getTeamPrimaryColor(teamData: any, leagueId: string): Promise<string> {
    // 1. Try to get from teamData
    if (teamData?.teamColors?.lightMode) {
        return teamData.teamColors.lightMode;
    }
    if (teamData?.teamColors?.darkMode) {
        return teamData.teamColors.darkMode;
    }

    // 2. Fallback: Search in league stats
    try {
        const stats = await getLeagueStatsAction(leagueId);
        if (stats && stats.teamColorMapping) {
            const teamId = teamData?.details?.id || teamData?.id;
            if (teamId && stats.teamColorMapping[teamId]) {
                return stats.teamColorMapping[teamId].lightMode || stats.teamColorMapping[teamId].darkMode || DEFAULT_TEAM_COLOR;
            }
        }
    } catch (error) {
        console.error('Error fetching team color fallback:', error);
    }

    return DEFAULT_TEAM_COLOR;
}
