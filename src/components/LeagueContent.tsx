'use client';

import { useState } from 'react';
import { Trophy, TrendingUp } from "lucide-react";
import Link from "next/link";
import { getTeamCrest, getRemoteTeamCrest } from "@/utils/assets";
import { SafeImage } from "@/components/common/SafeImage";
import LeagueStats from "@/components/LeagueStats";
import { motion, AnimatePresence } from "framer-motion";

interface LeagueContentProps {
    leagueId: string;
    leagueName: string;
    standings: {
        all?: any[];
        home?: any[];
        away?: any[];
        form?: any[];
        xg?: any[];
    };
    teamForm: any;
    nextOpponent: any;
}

type StandingsFilter = 'all' | 'home' | 'away' | 'form' | 'xg';

export default function LeagueContent({ leagueId, leagueName, standings, teamForm, nextOpponent }: LeagueContentProps) {
    const [activeTab, setActiveTab] = useState<'standings' | 'stats'>('standings');
    const [activeFilter, setActiveFilter] = useState<StandingsFilter>('all');

    const tableData = (standings && typeof standings === 'object' && !Array.isArray(standings))
        ? (standings[activeFilter] || standings.all || [])
        : (Array.isArray(standings) ? standings : []);

    const filterOptions: { id: StandingsFilter; label: string }[] = [
        { id: 'all', label: 'All' },
        { id: 'home', label: 'Home' },
        { id: 'away', label: 'Away' },
        { id: 'form', label: 'Last 5' },
        { id: 'xg', label: 'xG' }
    ];

    return (
        <section className="bg-white p-8 rounded-3xl border border-gray-100 shadow-xl overflow-hidden h-full">
            {/* Header */}
            <div className="mb-4" />

            {/* Tabs */}
            <div className="flex gap-4 mb-8 border-b border-gray-100">
                <button
                    onClick={() => setActiveTab('standings')}
                    className={`px-8 py-4 font-black text-xs uppercase tracking-widest transition-all relative ${activeTab === 'standings'
                        ? 'text-brentford-red'
                        : 'text-gray-400 hover:text-gray-600'
                        }`}
                >
                    <div className="flex items-center gap-2.5 relative z-10">
                        <Trophy size={14} />
                        Standings
                    </div>
                    {activeTab === 'standings' && (
                        <motion.div
                            layoutId="activeTab"
                            className="absolute bottom-0 left-0 right-0 h-1 bg-brentford-red rounded-t-full shadow-[0_-4px_12px_rgba(255,54,54,0.2)]"
                        />
                    )}
                </button>
                <button
                    onClick={() => setActiveTab('stats')}
                    className={`px-8 py-4 font-black text-xs uppercase tracking-widest transition-all relative ${activeTab === 'stats'
                        ? 'text-brentford-red'
                        : 'text-gray-400 hover:text-gray-600'
                        }`}
                >
                    <div className="flex items-center gap-2.5 relative z-10">
                        <TrendingUp size={14} />
                        Stats
                    </div>
                    {activeTab === 'stats' && (
                        <motion.div
                            layoutId="activeTab"
                            className="absolute bottom-0 left-0 right-0 h-1 bg-brentford-red rounded-t-full shadow-[0_-4px_12px_rgba(255,54,54,0.2)]"
                        />
                    )}
                </button>
            </div>

            {/* Tab Content */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                >
                    {activeTab === 'standings' ? (
                        <div className="space-y-6">
                            {/* Sub-navigation Filters */}
                            <div className="flex flex-wrap gap-2">
                                {filterOptions.map((opt) => (
                                    <button
                                        key={opt.id}
                                        onClick={() => setActiveFilter(opt.id)}
                                        className={`px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all border ${activeFilter === opt.id
                                            ? 'bg-gray-900 border-gray-900 text-white shadow-lg shadow-gray-200'
                                            : 'bg-white border-gray-100 text-gray-400 hover:border-gray-300 hover:text-gray-600'
                                            }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="text-gray-400 uppercase tracking-widest border-b border-gray-100">
                                            <th className="text-left font-black pb-4 pr-2 w-[40px]">#</th>
                                            <th className="text-left font-black pb-4 px-2">Team</th>
                                            {activeFilter === 'xg' ? (
                                                <>
                                                    <th className="text-center font-black pb-4 px-2">xP</th>
                                                    <th className="text-center font-black pb-4 px-2">xPos</th>
                                                    <th className="text-center font-black pb-4 px-2">xG</th>
                                                    <th className="text-center font-black pb-4 px-2">xGC</th>
                                                    <th className="text-center font-black pb-4 px-2">xGD</th>
                                                </>
                                            ) : (
                                                <>
                                                    <th className="text-center font-black pb-4 px-2">PL</th>
                                                    <th className="text-center font-black pb-4 px-2">W</th>
                                                    <th className="text-center font-black pb-4 px-2">D</th>
                                                    <th className="text-center font-black pb-4 px-2">L</th>
                                                    <th className="text-center font-black pb-4 px-2">GD</th>
                                                </>
                                            )}
                                            <th className="text-center font-black pb-4 px-2 bg-gray-50">PTS</th>
                                            <th className="text-center font-black pb-4 px-2">Form</th>
                                            <th className="text-center font-black pb-4 px-2">Next</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {tableData.map((team: any) => {
                                            const form = teamForm?.[team.id] || [];
                                            const next = nextOpponent?.[team.id] || [];

                                            return (
                                                <tr key={team.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors group">
                                                    <td className="py-4 pr-2 relative">
                                                        {team.qualColor && (
                                                            <div
                                                                className="absolute left-0 top-2 bottom-2 w-1 rounded-r"
                                                                style={{ backgroundColor: team.qualColor }}
                                                            />
                                                        )}
                                                        <span className="font-black text-gray-400 text-xs pl-3">{team.idx}</span>
                                                    </td>
                                                    <td className="py-4 px-2">
                                                        <Link
                                                            href={`/team/${team.id}?league=${leagueId}`}
                                                            className="flex items-center gap-3 hover:text-brentford-red transition-colors group-hover:translate-x-1 transition-transform"
                                                        >
                                                            <SafeImage
                                                                src={getTeamCrest(leagueId, team.name, team.id)}
                                                                fallbackSrc={getRemoteTeamCrest(team.id)}
                                                                alt={team.name}
                                                                width={24}
                                                                height={24}
                                                                className="object-contain"
                                                            />
                                                            <span className="font-bold text-gray-900">{team.name}</span>
                                                        </Link>
                                                    </td>
                                                    {activeFilter === 'xg' ? (
                                                        <>
                                                            <td className="text-center py-4 px-2 text-gray-600 font-semibold">{team.xPoints?.toFixed(1) || '-'}</td>
                                                            <td className="text-center py-4 px-2 text-gray-600 font-semibold">{team.xPosition || '-'}</td>
                                                            <td className="text-center py-4 px-2 text-gray-600 font-semibold">{team.xg?.toFixed(1) || '-'}</td>
                                                            <td className="text-center py-4 px-2 text-gray-600 font-semibold">{team.xgConceded?.toFixed(1) || '-'}</td>
                                                            <td className="text-center py-4 px-2 text-gray-600 font-semibold">{team.xgDiff > 0 ? '+' : ''}{team.xgDiff?.toFixed(1) || '-'}</td>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <td className="text-center py-4 px-2 text-gray-600 font-semibold">{team.played}</td>
                                                            <td className="text-center py-4 px-2 text-gray-600 font-semibold">{team.wins}</td>
                                                            <td className="text-center py-4 px-2 text-gray-600 font-semibold">{team.draws}</td>
                                                            <td className="text-center py-4 px-2 text-gray-600 font-semibold">{team.losses}</td>
                                                            <td className="text-center py-4 px-2 text-gray-600 font-semibold">{team.goalConDiff > 0 ? '+' + team.goalConDiff : team.goalConDiff}</td>
                                                        </>
                                                    )}
                                                    <td className="text-center py-4 px-2 bg-gray-50">
                                                        <span className="font-black text-gray-900 text-sm">{team.pts}</span>
                                                    </td>
                                                    <td className="py-4 px-2">
                                                        <div className="flex gap-0.5 justify-center">
                                                            {form.slice(0, 5).map((match: any, i: number) => (
                                                                <div
                                                                    key={i}
                                                                    className={`w-4 h-4 rounded-sm flex items-center justify-center text-[8px] font-black ${match.result === 1
                                                                        ? 'bg-green-500 text-white'
                                                                        : match.result === 0
                                                                            ? 'bg-gray-400 text-white'
                                                                            : 'bg-red-500 text-white'
                                                                        }`}
                                                                    title={match.score}
                                                                >
                                                                    {match.resultString}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </td>
                                                    <td className="py-4 px-2">
                                                        <div className="flex justify-center">
                                                            {next[1] && (
                                                                <Link href={`/team/${next[0]}?league=${leagueId}`} className="block hover:opacity-80 transition-opacity">
                                                                    <SafeImage
                                                                        src={`https://images.fotmob.com/image_resources/logo/teamlogo/${next[0]}.png`}
                                                                        alt={next[1]}
                                                                        width={20}
                                                                        height={20}
                                                                        className="object-contain opacity-60"
                                                                        title={next[1]}
                                                                    />
                                                                </Link>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ) : (
                        <LeagueStats leagueId={leagueId} />
                    )}
                </motion.div>
            </AnimatePresence>
        </section >
    );
}
