"use client";
import { SafeImage } from "@/components/common/SafeImage";
import { ChevronDown, ChevronLeft, ChevronRight, Clock, Home, Plane, Skull, Star, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { getRatingColor } from "@/lib/utils";

export interface Match {
    id: number;
    matchDate: {
        utcTime: string;
    };
    leagueId: number;
    leagueName: string;
    opponentTeamId: number;
    opponentTeamName: string;
    homeScore: number;
    awayScore: number;
    isHomeTeam: boolean;
    minutesPlayed: number;
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
    ratingProps?: {
        rating: string; // API seems to return string based on previous usage "6.9"
    };
}

interface MatchListProps {
    matches: Match[];
    variant?: 'default' | 'clean';
    teamColor?: string;
    isCoach?: boolean;
}

const ITEMS_PER_PAGE = 10;

export function MatchList({ matches, variant = 'default', teamColor, isCoach }: MatchListProps) {
    const [currentPage, setCurrentPage] = useState(0);
    const [selectedLeague, setSelectedLeague] = useState<string>("all");
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    // Get unique leagues
    const uniqueLeagues = Array.from(new Set(matches.map((m) => m.leagueName).filter(Boolean))).sort();

    // Filter matches
    const filteredMatches = selectedLeague === "all"
        ? matches
        : matches.filter((m) => m.leagueName === selectedLeague);

    // Sort matches by date descending (newest first)
    const sortedMatches = [...filteredMatches].sort((a, b) => {
        return new Date(b.matchDate.utcTime).getTime() - new Date(a.matchDate.utcTime).getTime();
    });

    const totalPages = Math.ceil(sortedMatches.length / ITEMS_PER_PAGE);
    const startIndex = currentPage * ITEMS_PER_PAGE;
    const currentMatches = sortedMatches.slice(startIndex, startIndex + ITEMS_PER_PAGE);

    const handleNewer = () => {
        setCurrentPage(prev => Math.max(0, prev - 1));
    };

    const handleOlder = () => {
        setCurrentPage(prev => Math.min(totalPages - 1, prev + 1));
    };

    const handleLeagueSelect = (league: string) => {
        setSelectedLeague(league);
        setIsFilterOpen(false);
        setCurrentPage(0);
    };

    const activeColor = teamColor || "#2563eb"; // Fallback to blue-600

    return (
        <div className={variant === 'default' ? "bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-6" : "p-6"}>
            <div className="flex items-center justify-between mb-6">
                {variant === 'default' && <h3 className="font-bold text-lg text-gray-900">Estadísticas partidos</h3>}
                {variant === 'clean' && <div></div>} {/* Spacer if title is hidden to keep pagination aligned? No, pagination is flex right. */}

                <div className="flex items-center gap-2">
                    <button
                        onClick={handleOlder}
                        disabled={currentPage >= totalPages - 1}
                        className="w-8 h-8 rounded-full flex items-center justify-center bg-gray-50 hover:bg-gray-100 text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        title="Partidos anteriores"
                    >
                        <ChevronLeft size={18} />
                    </button>

                    <button
                        onClick={handleNewer}
                        disabled={currentPage === 0}
                        className="w-8 h-8 rounded-full flex items-center justify-center bg-gray-50 hover:bg-gray-100 text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        title="Partidos recientes"
                    >
                        <ChevronRight size={18} />
                    </button>
                </div>
            </div>

            {/* Header Row & Filter */}
            <div className="grid grid-cols-12 text-xs font-bold text-gray-400 mb-3 px-2 items-center">
                <div className="col-span-5 relative">
                    <button
                        onClick={() => setIsFilterOpen(!isFilterOpen)}
                        className="flex items-center gap-2 hover:bg-gray-50 rounded-lg px-2 py-1.5 -ml-2 transition-colors group"
                    >
                        <Trophy size={14} className="text-gray-400 group-hover:text-gray-600" />
                        <span
                            className={`text-xs font-bold truncate max-w-[120px] ${selectedLeague !== 'all' ? 'text-gray-900' : 'text-gray-500 group-hover:text-gray-700'}`}

                            style={{ color: selectedLeague !== 'all' ? activeColor : undefined }}
                        >
                            {selectedLeague === 'all' ? 'Todas las ligas' : selectedLeague}
                        </span>
                        <ChevronDown size={14} className={`text-gray-400 group-hover:text-gray-600 transition-transform duration-200 ${isFilterOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {isFilterOpen && (
                        <>
                            <div
                                className="fixed inset-0 z-10"
                                onClick={() => setIsFilterOpen(false)}
                            />
                            <div className="absolute top-full left-0 mt-1 w-56 bg-white rounded-xl shadow-xl border border-gray-100 py-1 z-20 max-h-[300px] overflow-y-auto">
                                <button
                                    onClick={() => handleLeagueSelect("all")}
                                    className={`w-full text-left px-4 py-2.5 text-xs font-bold hover:bg-gray-50 flex items-center justify-between group transition-colors ${selectedLeague === 'all' ? '' : 'text-gray-600'}`}

                                    style={{ color: selectedLeague === 'all' ? activeColor : undefined, backgroundColor: selectedLeague === 'all' ? `${activeColor}10` : undefined }}
                                >
                                    Todas las ligas
                                    {selectedLeague === 'all' && <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: activeColor }} />}
                                </button>
                                {uniqueLeagues.map((league: string) => (
                                    <button
                                        key={league}
                                        onClick={() => handleLeagueSelect(league)}
                                        className={`w-full text-left px-4 py-2.5 text-xs font-bold hover:bg-gray-50 flex items-center justify-between group transition-colors ${selectedLeague === league ? '' : 'text-gray-600'}`}

                                        style={{ color: selectedLeague === league ? activeColor : undefined, backgroundColor: selectedLeague === league ? `${activeColor}10` : undefined }}
                                    >
                                        <span className="truncate">{league}</span>
                                        {selectedLeague === league && <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: activeColor }} />}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>
                <div className="col-span-7 flex justify-between items-center px-1">
                    <div className="w-16"></div> {/* Score Spacer */}
                    {!isCoach && (
                        <>
                            <div className="w-6 flex justify-center"><Clock size={14} /></div>
                            <div className="w-6 text-center">⚽</div>
                            <div className="w-6 text-center">👟</div>
                        </>
                    )}
                    <div className="w-4 flex justify-center"><div className="w-3 h-4 bg-[#eab308] rounded-[1px]"></div></div>
                    <div className="w-4 flex justify-center"><div className="w-3 h-4 bg-[#ef4444] rounded-[1px]"></div></div>
                    {!isCoach && <div className="w-8 flex justify-center"><Star size={14} /></div>}
                </div>
            </div>

            <div className="space-y-1 min-h-[400px]">
                {currentMatches.map((match) => (
                    <MatchRow key={match.id} match={match} teamColor={activeColor} isCoach={isCoach} />
                ))}
                {currentMatches.length === 0 && (
                    <div className="text-center py-12 flex flex-col items-center justify-center text-gray-400">
                        <Skull className="w-8 h-8 mb-2 opacity-20" />
                        <p className="text-sm font-medium">No matches found for this filter</p>
                    </div>
                )}
            </div>

            {/* Pagination Summary (Optional) */}
            <div className="mt-4 text-center text-xs text-gray-400 font-medium">
                {sortedMatches.length > 0 ? (
                    <>Página {currentPage + 1} de {Math.max(1, totalPages)}</>
                ) : (
                    <span className="opacity-0">.</span>
                )}
            </div>
        </div>
    );
}

function MatchRow({ match, teamColor, isCoach }: { match: Match, teamColor: string, isCoach?: boolean }) {
    const date = new Date(match.matchDate.utcTime);
    const dateStr = date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    const rating = parseFloat(match.ratingProps?.rating || "0");
    const [isHovered, setIsHovered] = useState(false);

    // Determine result and color
    const isHome = match.isHomeTeam;
    const homeScore = match.homeScore;
    const awayScore = match.awayScore;

    let resultColor = 'text-gray-900'; // Draw/Default
    if (homeScore !== awayScore) {
        if (isHome) {
            resultColor = homeScore > awayScore ? 'text-green-600' : 'text-red-600';
        } else {
            resultColor = awayScore > homeScore ? 'text-green-600' : 'text-red-600';
        }
    }

    return (
        <div
            className="grid grid-cols-12 items-center py-3 hover:bg-gray-50 px-2 rounded-lg transition-colors group border-b border-gray-50 last:border-0"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Date, Tournament Icon, Opponent */}
            <div className="col-span-5 flex items-center gap-3">
                <SafeImage
                    src={`https://images.fotmob.com/image_resources/logo/leaguelogo/${match.leagueId}.png`}
                    className="w-4 h-4 opacity-50 grayscale" fallbackSrc="/placeholder-cup.png"
                />
                <span className="text-xs text-gray-500 w-10">{dateStr}</span>
                <Link href={`/team/${match.opponentTeamId}`} className="flex items-center gap-2 overflow-hidden group/team">
                    <SafeImage
                        src={`https://images.fotmob.com/image_resources/logo/teamlogo/${match.opponentTeamId}.png`}
                        className="w-5 h-5 object-contain group-hover/team:scale-110 transition-transform" fallbackSrc="/placeholder-team.png"
                    />
                    <span
                        className="text-sm font-medium text-gray-900 truncate transition-colors group-hover/team:underline"
                        style={{ color: isHovered ? teamColor : undefined }}
                    >
                        {match.opponentTeamName}
                    </span>
                </Link>
            </div>

            {/* Score & Stats */}
            <div className="col-span-7 flex justify-between items-center px-1">
                <div className="flex items-center gap-2 w-16">
                    <span className={`text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded text-gray-400`}>
                        {isHome ? <Home size={12} /> : <Plane size={12} />}
                    </span>
                    <span className={`text-sm font-bold tabular-nums ${resultColor}`}>
                        {match.homeScore}-{match.awayScore}
                    </span>
                </div>

                {!isCoach && (
                    <>
                        <span className="text-xs text-gray-500 w-6 text-center">{match.minutesPlayed}</span>
                        <span className={`text-xs w-6 text-center ${match.goals > 0 ? 'font-bold text-gray-900' : 'text-gray-300'}`}>{match.goals}</span>
                        <span className={`text-xs w-6 text-center ${match.assists > 0 ? 'font-bold text-gray-900' : 'text-gray-300'}`}>{match.assists}</span>
                    </>
                )}
                <span className={`text-xs w-4 text-center ${match.yellowCards > 0 ? 'font-bold text-[#eab308]' : 'text-gray-300'}`}>{match.yellowCards}</span>
                <span className={`text-xs w-4 text-center ${match.redCards > 0 ? 'font-bold text-[#ef4444]' : 'text-gray-300'}`}>{match.redCards}</span>

                {!isCoach && (
                    <div className="w-8 flex justify-center">
                        <div
                            className={`w-7 text-center rounded text-white font-bold text-xs py-0.5 ${getRatingColor(rating)}`}
                        >
                            {rating > 0 ? rating.toFixed(1) : '-'}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
