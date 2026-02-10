"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { SafeImage } from './common/SafeImage';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { getLeagueTOTWAction } from '@/lib/actions';

interface TOTWRound {
    roundId: number;
    roundName: string;
}

interface TOTWPlayer {
    id: number;
    name: {
        firstName: string;
        lastName: string;
        fullName: string;
    };
    rating: {
        num: string;
        bgcolor: string;
    };
    teamId: number;
    verticalLayout: {
        x: number;
        y: number;
    };
}

interface TeamOfTheWeekProps {
    initialData: TOTWPlayer[];
    rounds: TOTWRound[];
    leagueId: string;
}

export function TeamOfTheWeek({ initialData, rounds, leagueId }: TeamOfTheWeekProps) {
    const [currentData, setCurrentData] = useState<TOTWPlayer[]>(initialData);
    const [selectedRoundIdx, setSelectedRoundIdx] = useState(0); // Latest is first in list
    const [isLoading, setIsLoading] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = React.useRef<HTMLDivElement>(null);

    const currentRound = rounds[selectedRoundIdx];

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const changeRound = async (newIdx: number) => {
        if (newIdx < 0 || newIdx >= rounds.length) return;

        setIsLoading(true);
        setSelectedRoundIdx(newIdx);
        setIsDropdownOpen(false);

        const roundId = rounds[newIdx].roundId;
        const newData = await getLeagueTOTWAction(leagueId, roundId);

        if (newData) {
            setCurrentData(newData);
        }
        setIsLoading(false);
    };

    if (!currentData || currentData.length === 0) return null;

    return (
        <section className="bg-white p-6 rounded-3xl border border-gray-100 shadow-xl overflow-hidden flex flex-col">
            <div className="flex flex-col items-center mb-6">
                <div className="flex items-center justify-between w-full mb-4">
                    <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
                        <div className="w-2 h-6 bg-emerald-500 rounded-full" />
                        Team of the Week
                    </h2>
                    <div className="px-3 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-black rounded-full border border-emerald-100 uppercase">
                        {currentRound ? `W${currentRound.roundId}` : '---'}
                    </div>
                </div>

                {/* Round Selector Navigation */}
                {rounds.length > 0 && (
                    <div className="flex items-center gap-4 py-2 px-4 bg-gray-50 rounded-2xl border border-gray-100 w-full justify-between relative">
                        <button
                            onClick={() => changeRound(selectedRoundIdx + 1)}
                            disabled={selectedRoundIdx >= rounds.length - 1 || isLoading}
                            className="p-1.5 hover:bg-white rounded-full transition-colors disabled:opacity-30 z-10"
                        >
                            <ChevronLeft size={18} className="text-gray-900" />
                        </button>

                        <div className="relative" ref={dropdownRef}>
                            <button
                                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                className="text-sm font-black text-gray-900 flex items-center gap-2 hover:bg-white px-3 py-1 rounded-lg transition-colors border-0 bg-transparent cursor-pointer"
                            >
                                {isLoading ? (
                                    <span className="animate-pulse">Loading...</span>
                                ) : (
                                    <>
                                        Matchday {currentRound?.roundName?.split(' ')[1] || currentRound?.roundId || '?'}
                                        <ChevronDown size={14} className={`transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
                                    </>
                                )}
                            </button>

                            {isDropdownOpen && (
                                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-48 bg-white rounded-2xl border border-gray-100 shadow-2xl z-50 py-2 max-h-60 overflow-y-auto overflow-x-hidden">
                                    {rounds.map((round, idx) => (
                                        <button
                                            key={round.roundId}
                                            onClick={() => changeRound(idx)}
                                            className={`w-full px-4 py-2 text-left text-sm font-bold transition-colors hover:bg-gray-50 flex items-center justify-between border-0 bg-transparent cursor-pointer ${idx === selectedRoundIdx ? 'text-emerald-600 bg-emerald-50/50' : 'text-gray-700'}`}
                                        >
                                            Matchday {round.roundName?.split(' ')[1] || round.roundId}
                                            {idx === selectedRoundIdx && <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <button
                            onClick={() => changeRound(selectedRoundIdx - 1)}
                            disabled={selectedRoundIdx <= 0 || isLoading}
                            className="p-1.5 hover:bg-white rounded-full transition-colors disabled:opacity-30 z-10"
                        >
                            <ChevronRight size={18} className="text-gray-900" />
                        </button>
                    </div>
                )}
            </div>

            <div className={`relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[#2d5a27] transition-opacity duration-300 ${isLoading ? 'opacity-50' : 'opacity-100'}`}>
                {/* CSS Pitch Pattern */}
                <div className="absolute inset-0 opacity-20 pointer-events-none"
                    style={{
                        backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 10%, rgba(255,255,255,0.1) 10%, rgba(255,255,255,0.1) 20%)'
                    }}
                />

                {/* Goal Areas */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/3 h-12 border-b border-white/20" />
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1/3 h-12 border-t border-white/20" />

                {/* Players */}
                {currentData.map((player) => (
                    <div
                        key={`${player.id}-${selectedRoundIdx}`}
                        className="absolute -translate-x-1/2 -translate-y-1/2 group transition-all duration-500 hover:scale-110 z-10"
                        style={{
                            left: `${player.verticalLayout.x * 100}%`,
                            top: `${player.verticalLayout.y * 100}%`
                        }}
                    >
                        <div className="flex flex-col items-center">
                            <div className="relative w-12 h-12 md:w-14 md:h-14">
                                <div
                                    className="absolute -top-1 -right-1 w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black text-white shadow-lg border border-white/20 z-20"
                                    style={{ backgroundColor: player.rating.bgcolor }}
                                >
                                    {player.rating.num}
                                </div>

                                <Link href={`/player/${player.id}`} className="block w-full h-full">
                                    <div className="w-full h-full rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 overflow-hidden relative group-hover:border-white transition-colors cursor-pointer">
                                        <SafeImage
                                            src={`https://images.fotmob.com/image_resources/playerimages/${player.id}.png`}
                                            fallbackSrc={`https://fmdataba.com/images/p/${player.id}.png`}
                                            alt={player.name.fullName}
                                            className="w-full h-full object-cover"
                                        />

                                        <div className="absolute bottom-1 right-1 w-5 h-5 bg-white rounded-full p-0.5 shadow-md">
                                            <SafeImage
                                                src={`https://images.fotmob.com/image_resources/logo/teamlogo/${player.teamId}.png`}
                                                alt=""
                                                className="w-full h-full object-contain"
                                            />
                                        </div>
                                    </div>
                                </Link>
                            </div>

                            <Link href={`/player/${player.id}`} className="mt-1 px-2 py-0.5 bg-black/60 backdrop-blur-md rounded text-white text-[9px] font-bold text-center truncate max-w-[80px] shadow-sm hover:bg-black/80 transition-colors block cursor-pointer">
                                {player.name.lastName || player.name.fullName}
                            </Link>
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}
