'use client';

import { SafeImage } from "@/components/common/SafeImage";
import { getTeamCrest, getRemoteTeamCrest, getLeagueLogo, getRemoteLeagueLogo } from "@/utils/assets";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";

interface TeamHeaderProps {
    team: any;
    leagueId: string;
    teamColor: string;
}

export function TeamHeader({ team, leagueId, teamColor }: TeamHeaderProps) {
    const primaryColor = teamColor;

    return (
        <div className="bg-white rounded-3xl p-6 mb-6 shadow-sm border border-gray-100 flex flex-col md:flex-row items-center justify-between gap-6 transition-all duration-300">
            <div className="flex items-center gap-6 text-center md:text-left w-full md:w-auto">
                <Link
                    href={`/league/${leagueId}`}
                    className="flex-none p-2 pr-4 rounded-xl bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-gray-900 transition-all border border-gray-100 group/back flex items-center gap-2"
                    aria-label="Back to League"
                >
                    <ChevronLeft size={20} className="group-hover/back:-translate-x-0.5 transition-transform" />
                    <SafeImage
                        src={getLeagueLogo(leagueId)}
                        fallbackSrc={getRemoteLeagueLogo(leagueId)}
                        alt="League Logo"
                        width={24}
                        height={24}
                        className="object-contain opacity-80 group-hover/back:opacity-100 transition-opacity"
                    />
                </Link>

                <div className="w-20 h-20 md:w-24 md:h-24 bg-gray-50 rounded-2xl p-4 flex items-center justify-center border border-gray-100 group transition-transform hover:scale-105">
                    <SafeImage
                        src={getTeamCrest(leagueId, team.details.name, team.details.id)}
                        fallbackSrc={getRemoteTeamCrest(team.details.id)}
                        alt={team.details.name}
                        width={80}
                        height={80}
                        className="object-contain"
                    />
                </div>

                <div className="text-center md:text-left">
                    <div className="flex items-center justify-center md:justify-start gap-2 mb-1">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                            {team.details.country}
                        </span>
                    </div>
                    <h1 className="text-3xl md:text-4xl font-black text-gray-900 tracking-tight flex items-center gap-3">
                        {team.details.name}

                    </h1>
                    <div className="flex flex-wrap justify-center md:justify-start gap-2 mt-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500 bg-gray-50 px-2.5 py-1 rounded-full border border-gray-100">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: primaryColor }}></span>
                            {team.details.primaryLeagueName}
                        </div>
                    </div>
                </div>
            </div>


        </div>
    );
}
