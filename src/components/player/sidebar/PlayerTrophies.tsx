/* eslint-disable @next/next/no-img-element */
"use client";
import { Trophy, Shield } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

interface TrophyTournament {
    leagueId: number;
    leagueName: string;
    seasonsWon: string[];
}

interface TrophyGroup {
    teamId: number;
    teamName: string;
    ccode: string;
    tournaments: TrophyTournament[];
}

interface PlayerTrophiesProps {
    trophies: {
        playerTrophies: TrophyGroup[];
        coachTrophies?: TrophyGroup[];
    };
    isCoach?: boolean;
}

export function PlayerTrophies({ trophies, isCoach }: PlayerTrophiesProps) {
    const playerList = trophies?.playerTrophies || [];
    const coachList = trophies?.coachTrophies || [];

    if (playerList.length === 0 && coachList.length === 0) return null;

    return (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-bold text-lg text-gray-900 mb-6">Trophies</h3>

            <div className="space-y-8">
                {isCoach && coachList.length > 0 && (
                    <div className="space-y-4">
                        <h4 className="text-sm text-gray-500 font-medium px-2 border-b border-gray-50 pb-2">As a Coach</h4>
                        {coachList.map((group, idx) => (
                            <TrophiesGroup key={`coach-${idx}`} group={group} />
                        ))}
                    </div>
                )}

                {playerList.length > 0 && (
                    <div className="space-y-4">
                        {isCoach && coachList.length > 0 && (
                            <h4 className="text-sm text-gray-500 font-medium px-2 border-b border-gray-50 pb-2 mt-6">As a Player</h4>
                        )}
                        {playerList.map((group, idx) => (
                            <TrophiesGroup key={`player-${idx}`} group={group} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function TrophiesGroup({ group }: { group: TrophyGroup }) {
    const [imgError, setImgError] = useState(false);

    return (
        <div>
            <div className="flex items-center gap-2 mb-3">
                <Link href={`/team/${group.teamId}`} className="flex items-center gap-2 hover:opacity-80 transition-opacity group/link">
                    {imgError ? (
                        <div className="w-5 h-5 flex items-center justify-center bg-gray-50 rounded-full">
                            <Shield className="w-3 h-3 text-gray-400" />
                        </div>
                    ) : (
                        <img
                            src={`https://images.fotmob.com/image_resources/logo/teamlogo/${group.teamId}.png`}
                            alt={group.teamName}
                            className="w-5 h-5 object-contain"
                            onError={() => setImgError(true)}
                        />
                    )}
                    <div className="leading-tight">
                        <div className="font-bold text-xs text-gray-900 group-hover/link:underline">{group.teamName}</div>
                        <div className="text-[10px] text-gray-500">{group.ccode === 'INT' ? 'International' : group.ccode}</div>
                    </div>
                </Link>
            </div>

            <div className="space-y-1">
                {group.tournaments.map((tour: TrophyTournament) => (
                    <TrophiesItem key={tour.leagueName} tour={tour} />
                ))}
            </div>
        </div>
    );
}

function TrophiesItem({ tour }: { tour: TrophyTournament }) {
    const [imgError, setImgError] = useState(false);

    return (
        <div className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
            <div className="text-gray-300 font-bold text-sm w-4 text-center">{tour.seasonsWon.length}</div>
            <div className="w-6 h-6 flex items-center justify-center">
                {imgError ? (
                    <div className="w-full h-full flex items-center justify-center bg-gray-50 rounded-full opacity-60">
                        <Trophy className="w-4 h-4 text-gray-300" />
                    </div>
                ) : (
                    <img
                        src={`https://images.fotmob.com/image_resources/logo/leaguelogo/${tour.leagueId}.png`}
                        alt={tour.leagueName}
                        className="w-full h-full object-contain opacity-60 grayscale"
                        onError={() => setImgError(true)}
                    />
                )}
            </div>
            <div className="flex-1">
                <div className="text-sm text-gray-700">{tour.leagueName}</div>
                <div className="text-xs text-gray-400">
                    {tour.seasonsWon.map((s: string) => s.replace('/20', '/').replace(/^20/, '')).join(' · ')}
                </div>
            </div>
        </div>
    );
}
