"use client";
import { SafeImage } from "@/components/common/SafeImage";
import { getRatingColor } from "@/lib/utils";

interface SeasonStatsProps {
    stats: any[];
    leagueId: number;
    leagueName: string;
    season: string;
    isGoalkeeper?: boolean;
    teamColor?: string;
}

export function SeasonStats({ stats, leagueId, leagueName, season, isGoalkeeper = false, teamColor }: SeasonStatsProps) {
    // Helper to get stats
    const getStat = (id: string) => {
        const s = stats.find((ms: any) => ms.localizedTitleId === id);
        return s ? s.value : 0;
    };

    const rating = parseFloat(getStat("rating") as string || "0");

    return (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-6">
            <div className="flex items-center gap-2 mb-8">
                <SafeImage
                    src={`https://images.fotmob.com/image_resources/logo/leaguelogo/${leagueId}.png`}
                    className="w-6 h-6 object-contain" fallbackSrc="/placeholder-cup.png"
                />
                <h2 className="font-bold text-lg text-gray-900">{leagueName} {season}</h2>
            </div>

            {/* Top Row */}
            <div className="grid grid-cols-4 text-center mb-8">
                {isGoalkeeper ? (
                    <>
                        <StatItem value={getStat("clean_sheet_title")} label="Clean sheets" />
                        <StatItem value={getStat("goals_conceded")} label="Conceded goals" />
                        <StatItem value={getStat("saved_penalties")} label="Saved penalties" />
                    </>
                ) : (
                    <>
                        <StatItem value={getStat("goals")} label="Goals" />
                        <StatItem value={getStat("assists")} label="Assists" />
                        <StatItem value={getStat("started")} label="Started" />
                    </>
                )}
                <StatItem value={getStat("matches_uppercase")} label="Matches" />
            </div>

            {/* Bottom Row */}
            <div className="grid grid-cols-4 text-center">
                <StatItem value={getStat("minutes_played")} label="Minutes played" />
                <div className="flex flex-col items-center">
                    <span className={`text-white font-bold px-1.5 py-0.5 rounded text-lg mb-1 ${getRatingColor(rating)}`}>{getStat("rating")}</span>
                    <span className="text-xs text-gray-500">Rating</span>
                </div>
                <div className="flex flex-col items-center">
                    <div className="text-xl font-bold text-gray-900 flex items-center justify-center gap-1 mb-1">
                        <span className="w-2.5 h-3.5 bg-[#eab308] rounded-[1px]"></span>
                        {getStat("yellow_cards")}
                    </div>
                    <span className="text-xs text-gray-500">Yellow cards</span>
                </div>
                <div className="flex flex-col items-center">
                    <div className="text-xl font-bold text-gray-900 flex items-center justify-center gap-1 mb-1">
                        <span className="w-2.5 h-3.5 bg-[#ef4444] rounded-[1px]"></span>
                        {getStat("red_cards")}
                    </div>
                    <span className="text-xs text-gray-500">Red cards</span>
                </div>
            </div>
        </div>
    );
}

function StatItem({ value, label }: { value: string | number, label: string }) {
    return (
        <div className="flex flex-col items-center">
            <span className="text-xl font-bold text-gray-900 mb-1">{value}</span>
            <span className="text-xs text-gray-500">{label}</span>
        </div>
    )
}
