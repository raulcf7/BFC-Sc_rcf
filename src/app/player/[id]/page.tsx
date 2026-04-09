import { getPlayerStats, getGlobalTeamColors } from "@/lib/data";
import { resolvePlayerId } from "@/lib/entities";
import { PlayerHeader } from "@/components/player/PlayerHeader";
import { SeasonStats } from "@/components/player/main/SeasonStats";
import { CoachWinPercentage } from "@/components/player/main/CoachWinPercentage";
import { MatchStatsTabs } from "@/components/player/main/MatchStatsTabs";
import { PlayerTraits } from "@/components/player/sidebar/PlayerTraits";
import { CareerHistory } from "@/components/player/sidebar/CareerHistory";
import { PlayerTrophies } from "@/components/player/sidebar/PlayerTrophies";
import Link from "next/link";

interface PageProps {
    params: Promise<{ id: string }>;
}

export default async function PlayerDetailPage({ params }: PageProps) {
    const { id } = await params;
    const playerId = resolvePlayerId(id) || id;
    const player = await getPlayerStats(id);
    const globalTeamColors = await getGlobalTeamColors();

    if (!player) {
        return (
            <div className="p-20 text-center space-y-4">
                <div className="text-6xl text-gray-200 font-black">404</div>
                <h1 className="text-2xl font-black text-gray-900">Player Profile Not Found</h1>
                <p className="text-gray-500 font-medium">This athlete&apos;s stats haven&apos;t been indexed by the scout yet.</p>
                <Link href="/" className="inline-block px-8 py-3 bg-red-600 text-white font-bold rounded-full hover:bg-black transition-all">
                    Return to Hub
                </Link>
            </div>
        );
    }

    return (
        <div className="max-w-[1200px] mx-auto px-4 pb-12 animate-in fade-in duration-700">


            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                <div className="lg:col-span-8">
                    {/* Header Component */}
                    <PlayerHeader player={player} id={playerId} teamColor={player.primaryTeam?.teamColors?.color || "#0e2c5e"} />

                    {(() => {
                        const isGoalkeeper = player.positionDescription?.primaryPosition?.key === 'keeper_long';
                        return (
                            <>
                                {player.isCoach ? (
                                    <CoachWinPercentage
                                        entries={(player.coachStats?.historicalCareerEntries || []).map((entry: { teamId: number; teamName: string; matches: number; wins: number; pointsPerGame?: number; winPercentage?: number;[key: string]: unknown }) => ({
                                            ...entry,
                                            teamColor: globalTeamColors[entry.teamId] as string | undefined
                                        }))}
                                    />
                                ) : (
                                    <SeasonStats
                                        stats={player.mainLeague?.stats || []}
                                        leagueId={player.mainLeague?.leagueId}
                                        leagueName={player.mainLeague?.leagueName}
                                        season={player.mainLeague?.season}
                                        isGoalkeeper={isGoalkeeper}
                                        teamColor={player.primaryTeam?.teamColors?.color || "#0e2c5e"}
                                    />
                                )}

                                <MatchStatsTabs
                                    matches={player.recentMatches || []}
                                    shots={isGoalkeeper ? player.firstSeasonStats?.keeperShotmap : player.firstSeasonStats?.shotmap}
                                    teamColor={player.primaryTeam?.teamColors?.color || "#0e2c5e"}
                                    isGoalkeeper={isGoalkeeper}
                                    isCoach={player.isCoach}
                                />
                            </>
                        );
                    })()}
                </div>

                {/* Right Column (Sidebar Widgets) */}
                <div className="lg:col-span-4 space-y-6">
                    <PlayerTraits traits={player.traits} teamColor={player.primaryTeam?.teamColors?.color || "#0e2c5e"} />

                    <CareerHistory history={player.careerHistory} teamColor={player.primaryTeam?.teamColors?.color || "#0e2c5e"} isCoach={player.isCoach} />

                    <PlayerTrophies trophies={player.trophies} isCoach={player.isCoach} />
                </div>

            </div>
        </div >
    );
}

