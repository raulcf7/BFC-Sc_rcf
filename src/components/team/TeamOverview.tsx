'use client';

import { useRef, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { SafeImage } from "@/components/common/SafeImage";
import { Trophy, Star, TrendingUp, Users, Calendar, MapPin, ChevronRight, ChevronLeft, LayoutDashboard, Repeat, History } from "lucide-react";
import Link from "next/link";
import { getTeamCrest, getRemoteTeamCrest, getLeagueLogo, getRemoteLeagueLogo, getPlayerPhoto, getRemotePlayerPhoto } from "@/utils/assets";

interface TeamOverviewProps {
    team: any;
    leagueId: string;
    teamColor: string;
}

const getSeasonDisplay = (season: string) => {
    if (!season) return '';
    const parts = season.toString().split('/');
    if (parts.length === 2) {
        return `${parts[0].slice(-2)}/${parts[1].slice(-2)}`;
    }
    return season.toString().slice(-2);
};

const formatMatchDate = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
};

const formatMatchTime = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(date);
};

const formatLineupPlayerName = (player: any) => {
    if (player.firstName && player.lastName) {
        return `${player.firstName.charAt(0)}. ${player.lastName}`;
    }

    if (player.lastName) return player.lastName;

    const fullName = typeof player.name === 'string' ? player.name.trim() : '';
    if (!fullName) return '';

    const nameParts = fullName.split(/\s+/);
    if (nameParts.length === 1) return fullName;

    return `${nameParts[0].charAt(0)}. ${nameParts.slice(1).join(' ')}`;
};

export function TeamOverview({ team, leagueId, teamColor }: TeamOverviewProps) {
    const overview = team.overview || {};
    const nextMatch = overview.nextMatch || {};
    const topPlayers = overview.topPlayers || {};
    const coachHistory = team.history?.coachHistory || [];
    const venue = overview.venue || {};
    const lastLineup = overview.lastLineupStats || {};

    const [hoveredCoach, setHoveredCoach] = useState<any | null>(null);
    const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
    const coachScrollRef = useRef<HTMLDivElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);

    const handleMouseEnter = (coach: any, barHeight: number, event: React.MouseEvent<HTMLDivElement>) => {
        if (cardRef.current) {
            const cardRect = cardRef.current.getBoundingClientRect();
            const targetRect = event.currentTarget.getBoundingClientRect();

            // Calculate position relative to the card container
            // The bar container is h-32 (128px). The bar is aligned to the bottom.
            // Top of bar = Top of container + (128 - barHeight)
            const topOfBarOffset = 128 - barHeight;

            setTooltipPos({
                x: targetRect.left - cardRect.left + targetRect.width / 2,
                y: targetRect.top - cardRect.top + topOfBarOffset
            });
            setHoveredCoach(coach);
        }
    };

    const handleMouseLeave = () => {
        setHoveredCoach(null);
    };

    // Initial scroll to the end (most recent coach)
    useEffect(() => {
        if (coachScrollRef.current) {
            coachScrollRef.current.scrollLeft = coachScrollRef.current.scrollWidth;
        }
    }, [coachHistory]);

    const scrollCoaches = (direction: 'left' | 'right') => {
        if (coachScrollRef.current) {
            const scrollAmount = 300;
            coachScrollRef.current.scrollBy({
                left: direction === 'left' ? -scrollAmount : scrollAmount,
                behavior: 'smooth'
            });
        }
    };

    // Calculate dynamic heights for coach performance boxes
    const winPercentages = coachHistory.map((c: any) => c.winPercentage || 0);
    const maxWin = Math.max(...winPercentages, 0.8);
    const minWin = Math.min(...winPercentages, 0.3);
    const range = maxWin - minWin || 1;

    // Use fixtures.allFixtures.fixtures as the source for match data
    const allFixtures = team.fixtures?.allFixtures?.fixtures || [];
    const lastMatches = allFixtures.filter((f: any) => f.status.finished).slice(-5);
    const upcomingMatches = allFixtures.filter((f: any) => !f.status.finished).slice(0, 5);

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column - Main Content */}
                <div className="lg:col-span-8 space-y-6">

                    {/* Last Matches + Next Match Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Last Matches - Left */}
                        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-sm font-bold text-gray-900">Last Matches</h3>

                            </div>
                            <div className="flex flex-wrap gap-4">
                                {lastMatches.map((match: any, idx: number) => {
                                    const isHome = match.home.id === team.details.id;
                                    const teamScore = isHome ? match.home.score : match.away.score;
                                    const opponentScore = isHome ? match.away.score : match.home.score;
                                    const scoreDisplay = `${teamScore} - ${opponentScore}`;

                                    const result = match.result === 1 ? 'W' : match.result === -1 ? 'L' : 'D';
                                    const colors = result === 'W' ? 'bg-green-500 text-white' : result === 'L' ? 'bg-red-500 text-white' : 'bg-gray-400 text-white';

                                    return (
                                        <Link href={`/team/${match.opponent.id}?league=${leagueId}`} key={idx} className="flex flex-col items-center gap-2 hover:opacity-80 transition-opacity">
                                            <div className={`px-3 py-2 rounded-lg flex items-center justify-center font-bold text-xs shadow-sm ${colors}`}>
                                                {scoreDisplay}
                                            </div>
                                            <SafeImage
                                                src={getTeamCrest(leagueId, match.opponent.name, match.opponent.id)}
                                                fallbackSrc={getRemoteTeamCrest(match.opponent.id)}
                                                alt={match.opponent.name}
                                                width={28}
                                                height={28}
                                                className="object-contain"
                                            />
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Next Match - Right */}
                        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 relative">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-sm font-bold text-gray-900">Next Match</h3>
                                {nextMatch.tournament?.id && (
                                    <SafeImage
                                        src={getLeagueLogo(leagueId)}
                                        fallbackSrc={getRemoteLeagueLogo(nextMatch.tournament.leagueId || leagueId)}
                                        alt="Competition Logo"
                                        width={20}
                                        height={20}
                                        className="object-contain"
                                    />
                                )}
                            </div>
                            {nextMatch.opponent ? (
                                <div className="flex flex-col items-center gap-4">
                                    <div className="flex items-center justify-between w-full gap-4">
                                        <div className="flex-1 flex flex-col items-center text-center gap-2">
                                            <Link href={`/team/${team.details.id}?league=${leagueId}`} className="contents">
                                                <SafeImage
                                                    src={getTeamCrest(leagueId, team.details.name, team.details.id)}
                                                    fallbackSrc={getRemoteTeamCrest(team.details.id)}
                                                    alt={team.details.name}
                                                    width={40}
                                                    height={40}
                                                />
                                                <span className="text-[10px] font-bold text-gray-900">{team.details.shortName}</span>
                                            </Link>
                                        </div>
                                        <div className="flex flex-col items-center gap-1">
                                            <span className="text-2xl font-black text-gray-900 tracking-tight">
                                                {nextMatch.status?.utcTime ? formatMatchTime(nextMatch.status.utcTime) : 'TBD'}
                                            </span>
                                            <span className="text-xs font-bold text-gray-500">
                                                {nextMatch.status?.utcTime ? formatMatchDate(nextMatch.status.utcTime) : 'Date TBD'}
                                            </span>
                                        </div>
                                        <div className="flex-1 flex flex-col items-center text-center gap-2">
                                            <Link href={`/team/${nextMatch.opponent?.id}?league=${leagueId}`} className="contents">
                                                <SafeImage
                                                    src={getTeamCrest(leagueId, nextMatch.opponent?.name, nextMatch.opponent?.id)}
                                                    fallbackSrc={getRemoteTeamCrest(nextMatch.opponent?.id)}
                                                    alt={nextMatch.opponent?.name}
                                                    width={40}
                                                    height={40}
                                                />
                                                <span className="text-[10px] font-bold text-gray-900">{nextMatch.opponent?.name}</span>
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center text-sm text-gray-400 py-8">No upcoming match scheduled</div>
                            )}
                        </div>
                    </div>

                    {/* Coach History - Horizontal Layout */}
                    <div ref={cardRef} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 relative">
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900">Manager Win Percentage</h3>
                                <p className="text-[10px] font-bold text-gray-400 mt-0.5">Points per Match</p>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => scrollCoaches('left')}
                                    className="p-2 rounded-full border border-gray-100 hover:bg-gray-50 transition-colors bg-white shadow-sm z-10"
                                >
                                    <ChevronRight size={18} className="rotate-180" />
                                </button>
                                <button
                                    onClick={() => scrollCoaches('right')}
                                    className="p-2 rounded-full border border-gray-100 hover:bg-gray-50 transition-colors bg-white shadow-sm z-10"
                                >
                                    <ChevronRight size={18} />
                                </button>
                            </div>
                        </div>

                        <div className="relative group">
                            <div
                                ref={coachScrollRef}
                                className="flex gap-6 overflow-x-auto pb-6 scrollbar-hide snap-x"
                                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                            >
                                {coachHistory.map((coach: any, idx: number) => {
                                    const currentWin = coach.winPercentage || 0;
                                    // Height scaling: 40px base + up to 60px extra based on relative win %
                                    const relativeWin = range > 0 ? (currentWin - minWin) / range : 0;
                                    const barHeight = 40 + relativeWin * 60;

                                    return (
                                        <motion.div
                                            key={idx}
                                            className="flex-none w-20 flex flex-col items-center snap-start group/coach relative"
                                            whileHover={{ scale: 1.02 }}
                                            onMouseEnter={(e) => handleMouseEnter(coach, barHeight, e)}
                                            onMouseLeave={handleMouseLeave}
                                        >
                                            {/* Performance Bar Area */}
                                            <div className="h-32 w-full relative mb-4 flex items-end justify-center cursor-default">
                                                <div className="absolute left-1/2 -translate-x-1/2 bottom-0 top-0 w-[1px] bg-gray-50 group-hover/coach:bg-gray-100 transition-colors"></div>
                                                <div
                                                    className="w-full relative z-10 flex flex-col items-center transition-all duration-500 ease-out"
                                                    style={{ height: `${barHeight}px` }}
                                                >
                                                    <div
                                                        className="w-full text-white rounded-t-lg py-1.5 flex flex-col items-center justify-center shadow-md group-hover/coach:brightness-110 transition-all"
                                                        style={{ backgroundColor: teamColor }}
                                                    >
                                                        <span className="text-[10px] font-black">{(currentWin * 100).toFixed(0)}%</span>
                                                    </div>
                                                    <div className="w-full bg-white border-x border-b border-gray-100 rounded-b-lg py-1 flex items-center justify-center font-bold text-[9px] text-gray-900 shadow-sm group-hover/coach:border-gray-200 transition-colors">
                                                        {coach.pointsPerGame?.toFixed(2)} Pts
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Coach Info */}
                                            <div className="flex flex-col items-center text-center gap-1.5 w-full cursor-default">
                                                <div className="w-10 h-10 rounded-full border-2 border-white shadow-md overflow-hidden bg-gray-50 ring-2 ring-gray-50 group-hover/coach:ring-gray-200 transition-all">
                                                    <SafeImage
                                                        src={`/assets/images/players/${coach.id}.png`}
                                                        fallbackSrc={`https://images.fotmob.com/image_resources/playerimages/${coach.id}.png`}
                                                        className="w-full h-full object-cover"
                                                        alt={coach.name}
                                                    />
                                                </div>
                                                <div className="w-full px-1">
                                                    <div className="text-[10px] font-bold text-gray-900 line-clamp-1 group-hover/coach:text-brentford-red transition-colors">{coach.shortName || coach.name.split(' ').pop()}</div>
                                                    <div className="text-[9px] font-black text-gray-400 uppercase">{getSeasonDisplay(coach.season)}</div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Portal/Absolute Tooltip */}
                        {hoveredCoach && (
                            <div
                                className="absolute bg-white rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.15)] border border-gray-100 p-4 z-[100] min-w-[140px] flex flex-col items-center gap-2 text-center pointer-events-none transition-all duration-200"
                                style={{
                                    left: tooltipPos.x,
                                    top: tooltipPos.y,
                                    transform: 'translate(-50%, -100%) translateY(-10px)'
                                }}
                            >
                                {/* Header: League */}
                                <div className="flex items-center gap-2 mb-1">
                                    {(hoveredCoach.leagueId || leagueId) && (
                                        <SafeImage
                                            src={getLeagueLogo(hoveredCoach.leagueId || leagueId)}
                                            fallbackSrc={getRemoteLeagueLogo(hoveredCoach.leagueId || leagueId)}
                                            alt={hoveredCoach.leagueName || 'League'}
                                            width={20}
                                            height={20}
                                            className="object-contain"
                                        />
                                    )}
                                    <span className="font-bold text-gray-900 text-xs whitespace-nowrap">{hoveredCoach.leagueName || 'Unknown League'}</span>
                                </div>

                                {/* Season */}
                                <div className="text-gray-500 text-[11px] font-bold">{hoveredCoach.season}</div>

                                {/* Divider */}
                                <div className="w-full h-px bg-gray-100 my-1"></div>

                                {/* Stats Row */}
                                <div className="flex items-center gap-4">
                                    <div className="flex items-center gap-1.5">
                                        <span className="bg-[#0e9c4b] text-white text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-md pt-[1px]">G</span>
                                        <span className="text-sm font-black text-gray-900">{hoveredCoach.win || 0}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <span className="bg-[#5f6874] text-white text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-md pt-[1px]">E</span>
                                        <span className="text-sm font-black text-gray-900">{hoveredCoach.draw || 0}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <span className="bg-[#da232c] text-white text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-md pt-[1px]">P</span>
                                        <span className="text-sm font-black text-gray-900">{hoveredCoach.loss || 0}</span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Top Players Lists */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {[
                            {
                                title: 'Top Rated',
                                data: topPlayers.byRating?.players,
                                type: 'rating',
                                statKey: 'rating',
                                formatValue: (val: number) => (val || 0).toFixed(2).replace('.', ',')
                            },
                            {
                                title: 'Top Scorers',
                                data: topPlayers.byGoals?.players,
                                type: 'goals',
                                statKey: 'goals',
                                formatValue: (val: number) => val || 0
                            },
                            {
                                title: 'Assists',
                                data: topPlayers.byAssists?.players,
                                type: 'assists',
                                statKey: 'assists',
                                formatValue: (val: number) => val || 0
                            }
                        ].map((category, idx) => (
                            <div key={idx} className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col h-full">
                                <h3 className="text-base font-bold text-gray-900 mb-6">{category.title}</h3>

                                <div className="space-y-6 flex-1">
                                    {category.data?.slice(0, 3).map((player: any, pIdx: number) => {
                                        // Determine styling based on category and rank
                                        // Rating: All blue pill
                                        // Goals/Assists: 1st is blue circle, others plain text
                                        const isRating = category.type === 'rating';
                                        const isFirst = pIdx === 0;

                                        // Use generic 'value' property which holds the relevant stat
                                        const statValue = player.value;

                                        let valueDisplay;
                                        if (isRating) {
                                            valueDisplay = (
                                                <div
                                                    className="text-white text-xs font-black px-2.5 py-1 rounded-lg"
                                                    style={{ backgroundColor: teamColor || '#0046A7' }}
                                                >
                                                    {category.formatValue(statValue)}
                                                </div>
                                            );
                                        } else {
                                            // Goals / Assists

                                            if (isFirst) {
                                                valueDisplay = (
                                                    <div
                                                        className="w-8 h-8 rounded-full text-white flex items-center justify-center text-sm font-bold"
                                                        style={{ backgroundColor: teamColor || '#0046A7' }}
                                                    >
                                                        {statValue}
                                                    </div>
                                                );
                                            } else {
                                                valueDisplay = (
                                                    <div className="w-8 h-8 flex items-center justify-center text-sm font-bold text-gray-900">
                                                        {statValue}
                                                    </div>
                                                );
                                            }
                                        }

                                        return (
                                            <Link href={`/player/${player.id}`} key={player.id} className="flex items-center justify-between hover:bg-gray-50 p-2 rounded-xl -mx-2 transition-colors cursor-pointer block">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-50 border border-gray-100 relative">
                                                        <SafeImage
                                                            src={getRemotePlayerPhoto(player.id)}
                                                            fallbackSrc={getRemotePlayerPhoto(player.id)} // Fallback to same as src for now, or use a generic user icon
                                                            alt={player.name}
                                                            className="w-full h-full object-cover"
                                                            width={40}
                                                            height={40}
                                                        />
                                                    </div>
                                                    <div className="flex flex-col justify-center">
                                                        <span className="text-sm font-bold text-gray-900 leading-tight">{player.name}</span>
                                                    </div>
                                                </div>
                                                {valueDisplay}
                                            </Link>
                                        );
                                    })}
                                </div>


                            </div>
                        ))}
                    </div>


                    {/* Stadium Info Banner */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 overflow-hidden relative mt-6">
                        <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                            <MapPin size={120} />
                        </div>
                        <h3 className="text-base font-bold text-gray-900 mb-4">Stadium</h3>
                        <div className="flex items-center justify-between gap-8 relative z-10 w-full pr-8">
                            <div className="flex flex-col min-w-[200px]">
                                <div className="flex items-center gap-3">
                                    <img
                                        src="/assets/images/stadium-icon.png"
                                        alt="Stadium Icon"
                                        className="w-16 h-16 object-contain opacity-90"
                                    />
                                    <span className="text-xl font-black text-gray-900 leading-tight">{venue.widget?.name}</span>
                                </div>
                                <div className="flex items-center gap-1.5 mt-1 text-gray-500 font-medium">
                                    <MapPin size={14} />
                                    <span className="text-xs uppercase tracking-wide">{venue.widget?.city}</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-12 flex-1 justify-end">
                                {venue.statPairs?.map((pair: any, idx: number) => (
                                    <div key={idx} className="flex flex-col items-end">
                                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-0.5">{pair[0]}</span>
                                        <span className="text-base font-black text-gray-900">{pair[1]}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column - Sidebar */}
                <div className="lg:col-span-4 space-y-6">

                    {/* Last Lineup (Pitch Visualization) */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                        <div className="flex justify-between items-center mb-6">
                            <div className="flex items-center gap-2">
                                <SafeImage
                                    src={getLeagueLogo(leagueId)}
                                    fallbackSrc={getRemoteLeagueLogo(team.details.primaryLeagueId)}
                                    alt="League Logo"
                                    width={24}
                                    height={24}
                                    className="object-contain"
                                />
                                <h3 className="text-sm font-bold text-gray-900">Season Stats</h3>
                            </div>
                            <div className="flex flex-col items-end">
                                <span className="text-xs font-medium text-gray-400">Last Lineup</span>
                                {lastLineup.formation && (
                                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{lastLineup.formation}</span>
                                )}
                            </div>
                        </div>

                        {lastLineup.starters && lastLineup.starters.length > 0 ? (
                            <div className="aspect-[3/4] bg-[#2a6d4d] rounded-2xl relative overflow-hidden shadow-inner border-[3px] border-[#36835c]">
                                {/* Pitch Markings */}
                                <div className="absolute inset-6 border-2 border-white/20 rounded-lg shadow-[inset_0_0_20px_rgba(0,0,0,0.1)]"></div>
                                <div className="absolute inset-x-6 top-1/2 -translate-y-[1px] h-[2px] bg-white/20"></div>
                                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 border-2 border-white/20 rounded-full"></div>

                                {/* Players */}
                                {lastLineup.starters.map((player: any, idx: number) => (
                                    <div
                                        key={idx}
                                        className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
                                        style={{
                                            left: `${player.verticalLayout.x * 100}%`,
                                            top: `${player.verticalLayout.y * 100}%`
                                        }}
                                    >
                                        <Link href={`/player/${player.id}`} className="flex flex-col items-center">
                                            <div className="relative">
                                                {/* Player Photo */}
                                                <div className="w-12 h-12 rounded-full border-[3px] border-white bg-white shadow-lg overflow-hidden group-hover:scale-110 transition-transform">
                                                    <SafeImage
                                                        src={getPlayerPhoto(leagueId, team.details.name, team.details.id, player.name, player.id)}
                                                        fallbackSrc={getRemotePlayerPhoto(player.id)}
                                                        alt={player.name}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </div>

                                                {/* Player Rating Badge */}
                                                {player.performance?.seasonRating && (
                                                    <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black border-2 border-white shadow-md transform translate-x-1" style={{ backgroundColor: player.performance.seasonRating >= 7 ? '#22c55e' : player.performance.seasonRating >= 6 ? '#fbbf24' : '#ef4444', color: 'white' }}>
                                                        {player.performance.seasonRating.toFixed(1)}
                                                    </div>
                                                )}

                                                {/* Goals Icon - Bottom Left */}
                                                {player.performance?.seasonGoals > 0 && (
                                                    <div className="absolute -bottom-1 -left-1 bg-white rounded-full px-1 py-0.5 flex items-center gap-0.5 border border-gray-100 shadow-sm z-20">
                                                        <span role="img" aria-label="goal" className="text-[8px]">⚽</span>
                                                        <span className="text-[8px] font-black text-gray-900">{player.performance.seasonGoals}</span>
                                                    </div>
                                                )}

                                                {/* Assists Icon - Bottom Right */}
                                                {player.performance?.seasonAssists > 0 && (
                                                    <div className="absolute -bottom-1 -right-1 bg-white rounded-full px-1 py-0.5 flex items-center gap-0.5 border border-gray-100 shadow-sm z-20">
                                                        <span role="img" aria-label="assist" className="text-[8px]">👟</span>
                                                        <span className="text-[8px] font-black text-gray-900">{player.performance.seasonAssists}</span>
                                                    </div>
                                                )}

                                                {/* Shirt Number */}
                                                {player.shirtNumber && (
                                                    <div className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-white flex items-center justify-center text-[9px] font-black text-gray-900 border border-gray-200 shadow-sm z-10 transform -translate-x-1">
                                                        {player.shirtNumber}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Player Name and Stats */}
                                            <div className="mt-2 bg-white/95 backdrop-blur-sm px-2 py-0.5 rounded-md shadow-md border border-gray-100">
                                                <p className="text-[9px] font-black text-gray-900 whitespace-nowrap">{formatLineupPlayerName(player)}</p>
                                            </div>
                                        </Link>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="aspect-[4/5] bg-[#2a6d4d] rounded-2xl relative overflow-hidden shadow-inner border-[3px] border-[#36835c] flex items-center justify-center">
                                {/* Pitch Markings */}
                                <div className="absolute inset-4 border-2 border-white/20 rounded-lg shadow-[inset_0_0_20px_rgba(0,0,0,0.1)]"></div>
                                <div className="absolute inset-x-4 top-1/2 -translate-y-[1px] h-[2px] bg-white/20"></div>
                                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 border-2 border-white/20 rounded-full"></div>

                                <div className="relative z-10 text-center px-4">
                                    <p className="text-white/80 text-sm font-bold">Lineup Unavailable</p>
                                    <p className="text-white/60 text-xs mt-1">No data for last match</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Upcoming Fixtures List */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-base font-bold text-gray-900">Fixtures</h3>
                        </div>
                        <div className="space-y-6">
                            {upcomingMatches.map((match: any, idx: number) => {
                                // Determine league info for this specific match or fallback to team's league
                                const matchLeagueId = match.tournament?.leagueId || leagueId;
                                // Attempt to get a short league name if available, or just use generic "League" if totally missing
                                // In a real app we might look up the league name from an ID map
                                const leagueName = match.tournament?.name || 'League';

                                return (
                                    <div key={idx} className="flex flex-col gap-3 pb-6 border-b border-gray-50 last:border-0 last:pb-0">
                                        {/* Date & League Header */}
                                        <div className="flex justify-between items-center text-gray-400">
                                            <span className="text-xs font-medium capitalize text-gray-500">{formatMatchDate(match.status.utcTime)}</span>
                                            <div className="flex items-center gap-1.5 opacity-80">
                                                <span className="text-[10px] font-bold uppercase tracking-wide">{leagueName}</span>
                                                <SafeImage
                                                    src={getLeagueLogo(matchLeagueId)}
                                                    fallbackSrc={getRemoteLeagueLogo(matchLeagueId)}
                                                    alt={leagueName}
                                                    width={16}
                                                    height={16}
                                                    className="object-contain"
                                                />
                                            </div>
                                        </div>

                                        {/* Match Row */}
                                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                                            {/* Home Team */}
                                            <div className="flex items-center justify-end gap-2.5">
                                                <Link href={`/team/${match.home.id}?league=${matchLeagueId}`} className="flex items-center justify-end gap-2.5 hover:text-brentford-red transition-colors w-full">
                                                    <span className="text-sm font-bold text-gray-900 text-right line-clamp-1">{match.home.name}</span>
                                                    <SafeImage
                                                        src={getTeamCrest(matchLeagueId, match.home.name, match.home.id)}
                                                        fallbackSrc={getRemoteTeamCrest(match.home.id)}
                                                        alt={match.home.name}
                                                        width={26}
                                                        height={26}
                                                        className="object-contain flex-shrink-0"
                                                    />
                                                </Link>
                                            </div>

                                            {/* Time */}
                                            <div className="text-sm font-black text-gray-900 text-center min-w-[45px]">
                                                {formatMatchTime(match.status.utcTime)}
                                            </div>

                                            {/* Away Team */}
                                            <div className="flex items-center justify-start gap-2.5">
                                                <Link href={`/team/${match.away.id}?league=${matchLeagueId}`} className="flex items-center justify-start gap-2.5 hover:text-brentford-red transition-colors w-full">
                                                    <SafeImage
                                                        src={getTeamCrest(matchLeagueId, match.away.name, match.away.id)}
                                                        fallbackSrc={getRemoteTeamCrest(match.away.id)}
                                                        alt={match.away.name}
                                                        width={26}
                                                        height={26}
                                                        className="object-contain flex-shrink-0"
                                                    />
                                                    <span className="text-sm font-bold text-gray-900 text-left line-clamp-1">{match.away.name}</span>
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>


                </div>
            </div>
        </div >
    );
}
