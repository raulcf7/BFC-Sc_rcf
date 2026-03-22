import { getTeamDetails, getAllTeams, getLeagueStats, getTeamStyleKpis, getAllTeamStyleKpis } from "@/lib/data";
import { TeamContent } from "@/components/team/TeamContent";
import Link from "next/link";

interface PageProps {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ league: string }>;
}

export default async function TeamDetailPage({ params, searchParams }: PageProps) {
    const { id } = await params;
    const sParams = await searchParams;
    let leagueId = sParams.league;
    let teamData = null;

    // First attempt: try to load with provided leagueId
    if (leagueId) {
        teamData = await getTeamDetails(id, leagueId);
    }

    // Fallback: If no leagueId provided OR data not found (wrong leagueId), search in all_teams.json
    if (!teamData) {
        const allTeams = await getAllTeams();
        let foundLeagueId = null;

        for (const [lId, teams] of Object.entries(allTeams)) {
            if (Array.isArray(teams) && teams.some((t: any) => t.id.toString() === id)) {
                foundLeagueId = lId;
                break;
            }
        }

        if (foundLeagueId) {
            leagueId = foundLeagueId;
            teamData = await getTeamDetails(id, leagueId);
        }
    }

    // Default fallback for safety (though likely won't work if search failed)
    leagueId = leagueId || "eng-1";

    const [leagueStats, styleKpis, allStyleKpis] = await Promise.all([
        getLeagueStats(leagueId),
        getTeamStyleKpis(leagueId),
        getAllTeamStyleKpis(),
    ]);
    const teamColorMapping = leagueStats?.teamColorMapping || {};

    if (!teamData) {
        return (
            <div className="p-20 text-center flex flex-col items-center gap-4">
                <p className="font-bold text-2xl text-gray-900">Data not found</p>
                <p className="text-gray-500 text-sm">Team ID {id} could not be found in any league.</p>
                <Link href="/" className="px-6 py-2 bg-gray-900 text-white font-bold rounded-full text-sm">Return Home</Link>
            </div>
        );
    }

    return (
        <div className="animate-in fade-in duration-700">
            <TeamContent teamData={teamData} leagueId={leagueId} teamColorMapping={teamColorMapping} styleKpis={styleKpis} allStyleKpis={allStyleKpis} />
        </div>
    );
}
