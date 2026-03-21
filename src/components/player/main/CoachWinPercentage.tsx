"use client";
import { SafeImage } from "@/components/common/SafeImage";
import { useEffect, useRef } from "react";

interface HistoricalCareerEntry {
    teamId: number;
    teamName: string;
    matches: number;
    wins: number;
    pointsPerGame?: number;
    winPercentage?: number;
    teamColor?: string;
}

interface CoachWinPercentageProps {
    entries: HistoricalCareerEntry[];
}

export function CoachWinPercentage({ entries }: CoachWinPercentageProps) {
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
        }
    }, [entries]);

    if (!entries || entries.length === 0) return null;

    // Filter to valid entries with matches
    const validEntries = entries
        .filter((e) => e.matches && e.matches > 0 && e.teamId);

    if (validEntries.length === 0) return null;

    return (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-6 relative overflow-hidden">
            <h2 className="font-bold text-lg text-gray-900 mb-8 z-10 relative">Win Percentage</h2>

            {/* Container for the graphic */}
            <div ref={scrollRef} className="relative pt-6 pb-16 z-10 overflow-x-auto custom-scrollbar">
                {/* The main background grey bar */}
                <div className="h-[104px] min-w-full w-max rounded-md relative flex items-center px-4 border border-gray-100/50" style={{ backgroundColor: "#f5f6f8" }}>

                    {/* Generate the points for each entry */}
                    {validEntries.map((entry, idx: number) => {
                        const winPct = Math.round((entry.wins / entry.matches) * 100);
                        const pts = entry.pointsPerGame ? entry.pointsPerGame.toFixed(1).replace('.', ',') : "0,0";

                        // Find color from mapped entry property
                        const entryColor = entry.teamColor || "#4b5563";

                        return (
                            <div key={idx} className="flex flex-col items-center relative h-full justify-center flex-1 min-w-[160px]">
                                {/* Vertical divider line (optional, but requested in layout feeling) */}
                                {idx > 0 && <div className="absolute left-0 w-[1px] h-full bg-gray-200/50"></div>}

                                {/* Inside the bar stats */}
                                <div
                                    className="absolute left-1/2 flex flex-col items-center z-10 w-max shadow-sm"
                                    style={{
                                        bottom: `${Math.max(15, Math.min(85, winPct))}%`,
                                        transform: 'translate(-50%, 50%)'
                                    }}
                                >
                                    <div
                                        className="text-white font-bold text-[15px] px-[10px] py-[3px] rounded-t-[4px] w-full text-center"
                                        style={{ backgroundColor: entryColor }}
                                    >
                                        {winPct} %
                                    </div>
                                    <div className="bg-white text-gray-900 border border-t-0 border-gray-200 rounded-b-[4px] text-[13px] font-bold px-[10px] py-[2px] w-full text-center">
                                        {pts} Pts
                                    </div>
                                </div>

                                {/* Team Crest placed below the bar */}
                                <div className="absolute -bottom-[36px] bg-white justify-center items-center flex rounded-full w-8 h-8 p-1 border border-gray-100 shadow-sm">
                                    <SafeImage
                                        src={`https://images.fotmob.com/image_resources/logo/teamlogo/${entry.teamId}.png`}
                                        alt={entry.teamName}
                                        fallbackSrc="/placeholder-flag.png"
                                        className="w-full h-full object-contain"
                                    />
                                </div>
                            </div>
                        );
                    })}

                </div>
            </div>
        </div>
    );
}
