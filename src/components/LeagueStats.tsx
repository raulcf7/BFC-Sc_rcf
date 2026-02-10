'use client';

import React, { useState, useEffect } from 'react';
import Link from "next/link";
import { getLeagueStatsAction } from '@/lib/actions';
import { getTeamCrest, getRemoteTeamCrest, getPlayerPhoto, PLAYER_PLACEHOLDER } from "@/utils/assets";
import { SafeImage } from "@/components/common/SafeImage";

interface TeamColors {
    darkMode: string;
    lightMode: string;
    fontDarkMode: string;
    fontLightMode: string;
}

interface StatParticipant {
    id: number;
    name: string;
    value: string | number;
    rank: number;
    teamId?: number;
    teamName?: string;
    localizedValue?: string;
    teamColors?: TeamColors;
}

interface StatItem {
    header: string;
    category: string;
    name: string;
    topThree: StatParticipant[];
}

interface LeagueStatsProps {
    leagueId: string;
}

const CATEGORIES = [
    { id: 'top', label: 'Top Stats', fotmobName: 'Top Stat' },
    { id: 'attack', label: 'Attack', fotmobName: 'Attacking' },
    { id: 'defense', label: 'Defense', fotmobName: 'Defending' },
    { id: 'discipline', label: 'Discipline', fotmobName: 'Discipline' },
];

export default function LeagueStats({ leagueId }: LeagueStatsProps) {
    const [activeView, setActiveView] = useState<'teams' | 'players'>('teams');
    const [activeCategory, setActiveCategory] = useState('top');
    const [stats, setStats] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function loadStats() {
            setLoading(true);
            try {
                const data = await getLeagueStatsAction(leagueId);
                setStats(data);
            } catch (err) {
                console.error("Error loading league stats:", err);
            }
            setLoading(false);
        }
        loadStats();
    }, [leagueId]);

    if (loading) {
        return (
            <div className="flex justify-center items-center py-20">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brentford-red"></div>
            </div>
        );
    }

    if (!stats || !stats.stats) {
        return (
            <div className="text-center py-20 bg-gray-50 border border-gray-100 rounded-3xl">
                <p className="text-gray-400 font-medium">No team statistics available for this league yet.</p>
            </div>
        );
    }

    const { stats: statsData, teamMapping, playerMapping } = stats;
    const currentCategory = CATEGORIES.find(c => c.id === activeCategory);
    // Filter stats by category. Note: Fotmob uses "Top Stat", "Attacking", etc.
    const dataToFilter = activeView === 'teams' ? (statsData.teams || []) : (statsData.players || []);
    const filteredStats = dataToFilter.filter((s: StatItem) => s.category === currentCategory?.fotmobName);

    return (
        <div className="space-y-8">
            {/* View & Category Selector */}
            <div className="flex flex-col gap-6">
                {/* View Toggle (Teams/Players) */}
                <div className="flex gap-1 p-1 bg-gray-100/50 rounded-2xl w-fit">
                    {(['teams', 'players'] as const).map((view) => (
                        <button
                            key={view}
                            onClick={() => setActiveView(view)}
                            className={`px-8 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeView === view
                                ? 'bg-white text-brentford-red shadow-sm'
                                : 'text-gray-400 hover:text-gray-600'
                                }`}
                        >
                            {view}
                        </button>
                    ))}
                </div>

                {/* Category Sub-Tabs */}
                <div className="flex flex-wrap gap-2 pb-2">
                    {CATEGORIES.map((category) => (
                        <button
                            key={category.id}
                            onClick={() => setActiveCategory(category.id)}
                            className={`px-5 py-2 rounded-full text-xs font-black uppercase tracking-widest transition-all ${activeCategory === category.id
                                ? 'bg-brentford-red text-white shadow-lg shadow-brentford-red/20 scale-105'
                                : 'bg-white text-gray-400 border border-gray-100 hover:border-gray-300 hover:text-gray-600'
                                }`}
                        >
                            {category.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Stats Grid */}
            {filteredStats.length > 0 ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {filteredStats.map((stat: StatItem, idx: number) => (
                        <div
                            key={`${stat.name}-${idx}`}
                            className="bg-white border border-gray-100 rounded-3xl overflow-hidden hover:border-brentford-red/30 transition-all hover:shadow-xl group active:scale-[0.98] flex flex-col"
                        >
                            <div className="px-5 py-3 border-b border-gray-50 bg-gray-50/30">
                                <h3 className="text-sm font-black text-gray-900 group-hover:text-brentford-red transition-colors uppercase tracking-tight">
                                    {stat.header}
                                </h3>
                            </div>
                            <div className="p-4 space-y-2 flex-1">
                                {stat.topThree.map((item, tIdx) => (
                                    <div
                                        key={`${item.id}-${tIdx}`}
                                        className="flex items-center justify-between -mx-2 px-2 py-2 rounded-2xl transition-all gap-3 hover:bg-gray-50/50"
                                    >
                                        <div className="flex items-center gap-3 min-w-0 flex-1">
                                            <div className="w-4 text-[10px] font-black text-gray-300 shrink-0">
                                                {tIdx + 1}
                                            </div>

                                            {/* Entity Image (Team Crest or Player Photo) */}
                                            <div className="relative shrink-0">
                                                {activeView === 'teams' ? (
                                                    <Link href={`/team/${item.id}?league=${leagueId}`} className="block relative group/img transform transition-transform hover:scale-105">
                                                        <div className="w-8 h-8 flex items-center justify-center bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden p-0.5">
                                                            <SafeImage
                                                                src={getTeamCrest(leagueId, teamMapping[item.id] || item.name, item.id)}
                                                                fallbackSrc={getRemoteTeamCrest(item.id)}
                                                                alt={item.name}
                                                                width={28}
                                                                height={28}
                                                                className="object-contain"
                                                            />
                                                        </div>
                                                    </Link>
                                                ) : (
                                                    <Link href={`/player/${item.id}`} className="block relative group/img transform transition-transform hover:scale-105">
                                                        <div className="w-8 h-8 flex items-center justify-center bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden p-0.5">
                                                            <SafeImage
                                                                src={getPlayerPhoto(
                                                                    leagueId,
                                                                    playerMapping[item.id]?.teamName || item.teamName!,
                                                                    playerMapping[item.id]?.teamId || item.teamId!,
                                                                    playerMapping[item.id]?.name || item.name,
                                                                    item.id
                                                                )}
                                                                fallbackSrc={PLAYER_PLACEHOLDER}
                                                                alt={item.name}
                                                                width={28}
                                                                height={28}
                                                                className="object-cover scale-110 translate-y-1"
                                                            />
                                                        </div>
                                                        {/* Smaller Team Crest for Players */}
                                                        {(item.teamId || playerMapping[item.id]?.teamId) && (
                                                            <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-white shadow-sm border border-gray-100 p-0.5 z-10 hover:scale-110 transition-transform">
                                                                <SafeImage
                                                                    src={getTeamCrest(
                                                                        leagueId,
                                                                        playerMapping[item.id]?.teamName || item.teamName!,
                                                                        playerMapping[item.id]?.teamId || item.teamId!
                                                                    )}
                                                                    fallbackSrc={getRemoteTeamCrest((playerMapping[item.id]?.teamId || item.teamId!))}
                                                                    alt={playerMapping[item.id]?.teamName || item.teamName!}
                                                                    width={10}
                                                                    height={10}
                                                                    className="object-contain"
                                                                />
                                                            </div>
                                                        )}
                                                    </Link>
                                                )}
                                            </div>

                                            <div className="flex flex-col min-w-0">
                                                {activeView === 'teams' ? (
                                                    <Link href={`/team/${item.id}?league=${leagueId}`} className="text-[13px] font-bold text-gray-900 truncate hover:text-brentford-red transition-colors block">
                                                        {item.name}
                                                    </Link>
                                                ) : (
                                                    <Link href={`/player/${item.id}`} className="text-[13px] font-bold text-gray-900 truncate hover:text-brentford-red transition-colors block">
                                                        {item.name}
                                                    </Link>
                                                )}

                                                {activeView === 'players' && item.teamName && (
                                                    <Link href={`/team/${item.teamId || playerMapping[item.id]?.teamId}?league=${leagueId}`} className="text-[9px] font-bold text-gray-400 uppercase tracking-tight truncate hover:text-gray-600 transition-colors block">
                                                        {item.teamName}
                                                    </Link>
                                                )}
                                            </div>
                                        </div>
                                        <div className="shrink-0">
                                            <span
                                                className="text-[10px] font-black px-2.5 py-1 rounded-lg min-w-[44px] inline-block text-center shadow-sm transition-all"
                                                style={tIdx === 0 ? {
                                                    backgroundColor: item.teamColors?.lightMode || '#e30613',
                                                    color: item.teamColors?.fontLightMode || '#ffffff'
                                                } : {
                                                    backgroundColor: '#f3f4f6',
                                                    color: '#4b5563'
                                                }}
                                            >
                                                {item.value}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="text-center py-20 bg-gray-50 border border-gray-100 rounded-3xl">
                    <p className="text-gray-400 font-bold uppercase tracking-widest text-xs">No stats found for this category</p>
                </div>
            )}
        </div>
    );
}
