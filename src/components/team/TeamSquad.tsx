'use client';

import { SafeImage } from "@/components/common/SafeImage";
import { getPlayerPhoto, getCountryFlag, getRemoteCountryFlag } from "@/utils/assets";
import Link from "next/link";
import { Fragment } from "react";
import { User, Shield, Zap, Target, Plus } from "lucide-react";

interface TeamSquadProps {
    team: any;
    leagueId: string;
    teamColor: string;
}

export function TeamSquad({ team, leagueId, teamColor }: TeamSquadProps) {
    const squadData = team.squad?.squad || team.squad || [];
    const squad = Array.isArray(squadData) ? squadData : [];

    const formatValue = (val?: number) => {
        if (!val) return '-';
        if (val >= 1000000) {
            return `€${(val / 1000000).toFixed(1)}M`;
        }
        if (val >= 1000) {
            return `€${(val / 1000).toFixed(0)}K`;
        }
        return `€${val}`;
    };

    return (
        <div
            className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden"
            style={{ "--team-primary": teamColor } as React.CSSProperties}
        >
            <div className="overflow-x-auto">
                <table className="w-full min-w-[800px]">
                    <thead>
                        <tr className="border-b border-gray-100 bg-gray-50/50">
                            <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">Player</th>
                            <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">Position</th>
                            <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">Country</th>
                            <th className="px-6 py-4 text-center text-xs font-bold text-gray-400 uppercase tracking-wider">Shirt</th>
                            <th className="px-6 py-4 text-center text-xs font-bold text-gray-400 uppercase tracking-wider">Age</th>
                            <th className="px-6 py-4 text-right text-xs font-bold text-gray-400 uppercase tracking-wider">Height</th>
                            <th className="px-6 py-4 text-right text-xs font-bold text-gray-400 uppercase tracking-wider">Transfer Value</th>
                        </tr>
                    </thead>
                    <tbody>
                        {squad.map((group: any, groupIdx: number) => (
                            <Fragment key={groupIdx}>
                                {/* Group Header */}
                                <tr className="bg-gray-50/30">
                                    <td colSpan={7} className="px-6 py-3 text-xs font-black text-gray-900 uppercase tracking-wider border-b border-gray-50">
                                        {group.title}
                                    </td>
                                </tr>

                                {group.members.map((player: any) => (
                                    <tr
                                        key={player.id}
                                        className="group hover:bg-gray-50 transition-colors border-b border-gray-50 last:border-0"
                                    >
                                        {/* Player */}
                                        <td className="px-6 py-3">
                                            <Link href={`/player/${player.id}`} className="flex items-center gap-4 group-hover:opacity-80 transition-opacity">
                                                <div className="w-10 h-10 relative">
                                                    <div className="w-full h-full rounded-full bg-gray-100 overflow-hidden border border-gray-200">
                                                        <SafeImage
                                                            src={getPlayerPhoto(leagueId, team.details.name, team.details.id, player.name, player.id)}
                                                            fallbackSrc={`https://images.fotmob.com/image_resources/playerimages/${player.id}.png`}
                                                            alt={player.name}
                                                            width={40} height={40} className="object-cover w-full h-full"
                                                        />
                                                    </div>
                                                    {player.injured && (
                                                        <div className="absolute -bottom-1 -right-1 bg-gray-100 rounded-full p-[2px] shadow-sm z-10 border border-gray-200">
                                                            <Plus size={10} className="text-red-600" strokeWidth={4} />
                                                        </div>
                                                    )}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-sm text-gray-900 group-hover:text-[var(--team-primary)] transition-colors">
                                                        {player.name}
                                                    </p>
                                                    {player.injured && (
                                                        <p className="text-[11px] text-gray-500 font-medium mt-0.5 leading-tight">
                                                            {player.injury?.desc ? `${player.injury.desc} - ` : 'Injured - '}
                                                            {player.injury?.expectedReturn || 'Unknown'}
                                                        </p>
                                                    )}
                                                    {player.capprop && (
                                                        <span className="text-[10px] font-bold text-white bg-yellow-500 px-1.5 py-0.5 rounded ml-2">C</span>
                                                    )}
                                                </div>
                                            </Link>
                                        </td>

                                        {/* Position */}
                                        <td className="px-6 py-3">
                                            <span className="text-sm font-medium text-gray-600">
                                                {player.positionIdsDesc || (typeof player.role === 'object' ? player.role.fallback : (player.role || '-'))}
                                            </span>
                                        </td>

                                        {/* Country */}
                                        <td className="px-6 py-3">
                                            <div className="flex items-center gap-2">
                                                {player.ccode && (
                                                    <SafeImage
                                                        src={getCountryFlag(player.ccode)}
                                                        fallbackSrc={getRemoteCountryFlag(player.ccode)}
                                                        alt={player.cname || player.ccode}
                                                        width={20} height={15}
                                                        className="rounded-[2px] shadow-sm"
                                                    />
                                                )}
                                                <span className="text-sm text-gray-600 hidden sm:inline">{player.cname || player.ccode}</span>
                                            </div>
                                        </td>

                                        {/* Shirt */}
                                        <td className="px-6 py-3 text-center">
                                            <span className="font-black text-sm text-gray-900">
                                                {player.shirtNumber || player.number || '-'}
                                            </span>
                                        </td>

                                        {/* Age */}
                                        <td className="px-6 py-3 text-center">
                                            <span className="text-sm text-gray-600">{player.age || '-'}</span>
                                        </td>

                                        {/* Height */}
                                        <td className="px-6 py-3 text-right">
                                            <span className="text-sm text-gray-600">
                                                {player.height ? `${player.height} cm` : '-'}
                                            </span>
                                        </td>

                                        {/* Value */}
                                        <td className="px-6 py-3 text-right">
                                            <span className="font-bold text-sm text-gray-900">
                                                {formatValue(player.transferValue || player.value)}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </Fragment>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
