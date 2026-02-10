'use client';

import { SafeImage } from "@/components/common/SafeImage";
import { getRemotePlayerPhoto } from "@/utils/assets";
import { useState, CSSProperties } from "react";
import Link from "next/link";

interface TeamStatsProps {
    team: any;
    teamColor: string;
}

export function TeamStats({ team, teamColor }: TeamStatsProps) {
    const stats = team.stats || {};
    // The JSON provided has a flat list of stats in `players`
    // We need to group them by `category`
    const playersStats = Array.isArray(stats.players) ? stats.players : [];

    // Group by category
    const groupedStats: Record<string, any[]> = {};
    playersStats.forEach((stat: any) => {
        const category = stat.category || 'Other';
        if (!groupedStats[category]) {
            groupedStats[category] = [];
        }
        groupedStats[category].push(stat);
    });

    // Get categories in order (preserving order of appearance)
    const uniqueCategories: string[] = Array.from(new Set(playersStats.map((s: any) => String(s.category || 'Other'))));

    // State for active tab
    const [activeCategory, setActiveCategory] = useState<string>(uniqueCategories[0] || '');

    if (playersStats.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                    <span className="text-2xl">📊</span>
                </div>
                <h3 className="text-gray-900 font-bold">No stats available</h3>
                <p className="text-gray-500 text-sm mt-1">Player statistics are not available for this team.</p>
            </div>
        );
    }

    const currentCategoryStats = groupedStats[activeCategory];

    return (
        <div
            className="space-y-8 pb-10"
            style={{
                '--team-color': teamColor || '#000'
            } as CSSProperties}
        >
            {/* Category Tabs */}
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 mask-linear-fade">
                {uniqueCategories.map((category) => (
                    <button
                        key={category}
                        onClick={() => setActiveCategory(category)}
                        className={`
                            px-5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-300
                            ${activeCategory === category
                                ? 'text-white shadow-md transform scale-105'
                                : 'bg-white text-gray-500 border border-gray-100 hover:bg-gray-50 hover:border-gray-200'}
                        `}
                        style={{
                            backgroundColor: activeCategory === category ? (teamColor || '#000') : undefined,
                            borderColor: activeCategory === category ? 'transparent' : undefined
                        }}
                    >
                        {category}
                    </button>
                ))}
            </div>

            {/* Content Area */}
            <div className="min-h-[400px]">
                {currentCategoryStats && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fadeIn">
                        {currentCategoryStats.map((statItem: any, idx: number) => (
                            <div key={idx} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex flex-col h-full hover:shadow-md transition-shadow">
                                {/* Card Header */}
                                <div className="mb-6 cursor-pointer group">
                                    <h4 className="text-sm font-bold text-gray-900 group-hover:text-[var(--team-color)] transition-colors">
                                        {statItem.header}
                                    </h4>
                                </div>

                                {/* Top 3 Players */}
                                <div className="space-y-5 flex-1">
                                    {statItem.topThree?.map((player: any, pIdx: number) => {
                                        const isBest = pIdx === 0;

                                        // Calculate percentage relative to the top player for the bar
                                        const topValue = statItem.topThree[0]?.value || 1;
                                        const percentage = (player.value / topValue) * 100;

                                        return (
                                            <Link
                                                href={`/player/${player.id}`}
                                                key={player.id || pIdx}
                                                className="flex items-center gap-4 p-2 rounded-xl transition-all duration-200 hover:bg-gray-50 group/player cursor-pointer"
                                            >
                                                {/* Player Image */}
                                                <div className="relative">
                                                    <div className="w-10 h-10 rounded-full bg-gray-50 overflow-hidden border border-gray-100 group-hover/player:border-gray-200 transition-colors">
                                                        <SafeImage
                                                            src={getRemotePlayerPhoto(player.id)}
                                                            fallbackSrc={getRemotePlayerPhoto(player.id)}
                                                            alt={player.name}
                                                            width={40}
                                                            height={40}
                                                            className="object-cover w-full h-full group-hover/player:scale-105 transition-transform duration-300"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Player Name & Bar */}
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <span className="text-xs font-bold text-gray-900 truncate pr-2 group-hover/player:text-[var(--team-color)] transition-colors">
                                                            {player.name}
                                                        </span>
                                                    </div>
                                                    {/* Progress Bar */}
                                                    <div className="h-1.5 w-full bg-gray-50 rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full rounded-full transition-all duration-500 group-hover/player:brightness-95"
                                                            style={{
                                                                width: `${percentage}%`,
                                                                backgroundColor: isBest ? (teamColor || '#000') : '#e5e7eb'
                                                            }}
                                                        ></div>
                                                    </div>
                                                </div>

                                                {/* Value Badge */}
                                                <div className={`
                                                    h-7 min-w-[32px] px-1.5
                                                    flex items-center justify-center rounded-lg text-xs font-black
                                                    transition-transform duration-200 group-hover/player:scale-110
                                                    ${isBest ? 'text-white' : 'text-gray-900 bg-gray-50'}
                                                `}
                                                    style={{ backgroundColor: isBest ? (teamColor || '#000') : undefined }}
                                                >
                                                    {player.value}
                                                </div>
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
