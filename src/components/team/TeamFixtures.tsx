/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { SafeImage } from "@/components/common/SafeImage";
import { getLeagueLogo, getRemoteLeagueLogo, getRemoteTeamCrest, getTeamCrest } from "@/utils/assets";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState, useMemo } from "react";

interface TeamFixturesProps {
    team: any;
    leagueId: string;
    teamColor: string;
    teamColorMapping?: Record<number, any>;
}

const ITEMS_PER_PAGE = 10;

// Helper to format dates
const getDayName = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};

const getTimeOrScore = (fixture: any) => {
    if (fixture.status?.finished) {
        return `${fixture.home.score} - ${fixture.away.score}`;
    }
    if (fixture.status?.utcTime) {
        return new Date(fixture.status.utcTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    }
    return 'TBD';
};

const getScoreColor = (fixture: any, teamId: number) => {
    if (!fixture.status?.finished) {
        return 'bg-gray-100/80 text-gray-900';
    }

    const homeScore = fixture.home.score;
    const awayScore = fixture.away.score;
    const isHome = fixture.home.id === teamId;

    if (homeScore === awayScore) {
        return 'bg-[#878c96] text-white'; // Draw (Gray)
    }

    if (isHome) {
        return homeScore > awayScore
            ? 'bg-[#0e9c4b] text-white' // Win (Green)
            : 'bg-[#da232c] text-white'; // Loss (Red)
    } else {
        return awayScore > homeScore
            ? 'bg-[#0e9c4b] text-white' // Win (Green)
            : 'bg-[#da232c] text-white'; // Loss (Red)
    }
};

const getOpponentDifficultyColor = (position: number) => {
    if (!position) return 'bg-gray-200 text-gray-600';
    if (position <= 5) return 'bg-[#da232c] text-white'; // Very Hard
    if (position <= 10) return 'bg-[#ff8c94] text-white'; // Hardish
    if (position <= 15) return 'bg-[#d1d5db] text-gray-700'; // Medium
    return 'bg-[#0e9c4b] text-white'; // Easy
};

export function TeamFixtures({ team, leagueId, teamColor, teamColorMapping = {} }: TeamFixturesProps) {
    const rawFixtures = useMemo(() => {
        const list = Array.isArray(team.fixtures?.allFixtures?.fixtures) ? team.fixtures.allFixtures.fixtures : [];
        // Sort by date to ensure order is always chronological.
        // Copy list to avoid mutating props if unsafe.
        return [...list].sort((a: any, b: any) => {
            const dateA = new Date(a.status?.utcTime || 0).getTime();
            const dateB = new Date(b.status?.utcTime || 0).getTime();
            return dateA - dateB;
        });
    }, [team]);

    // Logic: Start sliding window such that we see exactly last 3 played at the TOP.
    // "Floating Grid" logic: The grid is aligned to this starting point.
    const initialIndex = useMemo(() => {
        if (rawFixtures.length === 0) return 0;

        // Find index of last finished match
        let lastFinishedIndex = -1;
        for (let i = 0; i < rawFixtures.length; i++) {
            if (rawFixtures[i].status?.finished) {
                lastFinishedIndex = i;
            }
        }

        if (lastFinishedIndex === -1) return 0;

        // Target: lastFinishedIndex should be the 3rd item (index 2) relative to start
        // This ensures the "3 last played matches" are at the top (indices 0, 1, 2 of the view)
        return Math.max(0, lastFinishedIndex - 2);
    }, [rawFixtures]);

    const [startIndex, setStartIndex] = useState(initialIndex);

    // No end-clamping and no start-clamping in state!
    // We allow startIndex to be negative (e.g. -5) if proper grid alignment requires it.
    // effectiveStartIndex clamps to 0 for rendering.
    // effectiveEndIndex clamps to startIndex + 10.
    const effectiveStartIndex = Math.max(0, startIndex);

    // Slice end index:
    // If startIndex is -5, end is 5. slice(0, 5).
    // If startIndex is 5, end is 15. slice(5, 15).
    const effectiveEndIndex = startIndex + ITEMS_PER_PAGE;

    // We must ensure the slice doesn't fail if effectiveEndIndex < effectiveStartIndex (should impossible if checked)
    const currentFixtures = rawFixtures.slice(effectiveStartIndex, Math.max(effectiveStartIndex, effectiveEndIndex));

    // Sidebar Logic
    const tableData = team.table?.[0]?.data?.table?.all || [];
    const teamStat = tableData.find((t: any) => t.id === team.details.id) || {};
    const upcomingMatches = rawFixtures.filter((f: any) => !f.status.finished).slice(0, 5);
    const nextMatch = upcomingMatches[0];

    // Navigation maintain strict 10-item grid relative to initialIndex
    const handlePrev = () => {
        setStartIndex(prev => prev - ITEMS_PER_PAGE);
    };

    const handleNext = () => {
        setStartIndex(prev => prev + ITEMS_PER_PAGE);
    };

    // Calculate disabled states
    // Prev disabled if going back would result in a completely empty page (endIndex <= 0)
    // Actually, we want to stop if we are ALREADY at the first possible visual block.
    // If startIndex is -5 (showing 0-5), we can't go back further.
    // So if startIndex <= 0, we are at the start limit.
    const canPrev = startIndex > 0;

    // Next disabled if current block ends at or after list end
    const canNext = startIndex + ITEMS_PER_PAGE < rawFixtures.length;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Main Column: Paginated Fixtures List */}
            <div className="lg:col-span-8">
                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden min-h-[600px] flex flex-col">
                    {/* Header */}
                    <div className="px-6 py-4 border-b border-gray-50 flex items-center justify-between">
                        <h3 className="text-base font-bold text-gray-900">Matches</h3>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={handlePrev}
                                disabled={!canPrev}
                                className="w-8 h-8 rounded-full flex items-center justify-center bg-gray-50 hover:bg-gray-100 text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            >
                                <ChevronLeft size={18} />
                            </button>

                            <button
                                onClick={handleNext}
                                disabled={!canNext}
                                className="w-8 h-8 rounded-full flex items-center justify-center bg-gray-50 hover:bg-gray-100 text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </div>

                    {/* List */}
                    <div className="flex-1">
                        {currentFixtures.length > 0 ? (
                            <div className="flex flex-col">
                                {currentFixtures.map((fixture: any, idx: number) => {
                                    const score = getTimeOrScore(fixture);
                                    const leagueIdForLogo = String(fixture.tournament?.leagueId || leagueId);
                                    const logoUrl = getLeagueLogo(leagueIdForLogo);
                                    const badgeColor = getScoreColor(fixture, team.details.id);

                                    // Generate a stable key
                                    // Use ID if available, otherwise composite key
                                    // IMPORTANT: Do NOT use array index 'idx' as key if possible, or React reuses components (images).
                                    // Using a composite key from content is safer.
                                    const uniqueKey = fixture.id || `${fixture.home.id}-${fixture.away.id}-${fixture.status.utcTime}`;

                                    return (
                                        <div key={uniqueKey} className="flex flex-col">


                                            <div className="group hover:bg-gray-50 transition-colors border-b border-gray-50 last:border-0 p-4 flex items-center justify-between gap-4">

                                                {/* Date (Left) */}
                                                <div className="w-[80px] flex flex-col items-start gap-1">
                                                    <span className="text-[10px] text-gray-400 font-bold uppercase hidden sm:block">
                                                        {fixture.status?.utcTime ? getDayName(fixture.status.utcTime) : '-'}
                                                    </span>
                                                </div>

                                                {/* Teams Center */}
                                                <div className="flex-1 flex items-center gap-4">
                                                    {/* Home */}
                                                    <div className={`flex-1 flex items-center justify-end gap-3 ${fixture.home.id === team.details.id ? 'font-black text-gray-900' : 'font-medium text-gray-600'}`}>
                                                        <Link href={`/team/${fixture.home.id}?league=${leagueId}`} className="flex items-center gap-3 hover:text-brentford-red transition-colors justify-end">
                                                            <span className="text-sm text-right hidden sm:block">{fixture.home.name}</span>
                                                            <span className="text-sm text-right sm:hidden">{fixture.home.shortName || fixture.home.name.substring(0, 3)}</span>
                                                            <SafeImage
                                                                src={getTeamCrest(leagueId, fixture.home.name, fixture.home.id)}
                                                                fallbackSrc={getRemoteTeamCrest(fixture.home.id)}
                                                                alt={fixture.home.name}
                                                                width={26} height={26} className="object-contain"
                                                            />
                                                        </Link>
                                                    </div>

                                                    {/* Score/Time Badge */}
                                                    <div className={`min-w-[70px] flex justify-center`}>
                                                        <div className={`px-3 py-1 rounded-md text-xs font-black min-w-[60px] text-center ${badgeColor}`}>
                                                            {score}
                                                        </div>
                                                    </div>

                                                    {/* Away */}
                                                    <div className={`flex-1 flex items-center justify-start gap-3 ${fixture.away.id === team.details.id ? 'font-black text-gray-900' : 'font-medium text-gray-600'}`}>
                                                        <Link href={`/team/${fixture.away.id}?league=${leagueId}`} className="flex items-center gap-3 hover:text-brentford-red transition-colors justify-start">
                                                            <SafeImage
                                                                src={getTeamCrest(leagueId, fixture.away.name, fixture.away.id)}
                                                                fallbackSrc={getRemoteTeamCrest(fixture.away.id)}
                                                                alt={fixture.away.name}
                                                                width={26} height={26} className="object-contain"
                                                            />
                                                            <span className="text-sm text-left hidden sm:block">{fixture.away.name}</span>
                                                            <span className="text-sm text-left sm:hidden">{fixture.away.shortName || fixture.away.name.substring(0, 3)}</span>
                                                        </Link>
                                                    </div>
                                                </div>

                                                {/* League Logo (Far Right) */}
                                                <div className="w-8 flex justify-center opacity-40 grayscale group-hover:grayscale-0 transition-all">
                                                    <SafeImage src={logoUrl} fallbackSrc={getRemoteLeagueLogo(leagueIdForLogo)} alt="" width={16} height={16} />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-gray-400">
                                <Calendar className="w-12 h-12 mb-4 opacity-50" />
                                <p>No fixtures found</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Sidebar Column */}
            <div className="lg:col-span-4 space-y-6">

                {/* Schedule Difficulty */}
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-sm font-bold text-gray-900">Schedule Difficulty</h3>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Next 5</span>
                    </div>
                    <div className="flex justify-between gap-1">
                        {upcomingMatches.map((match: any, i: number) => {
                            const isHome = match.home.id === team.details.id;
                            const opponentId = isHome ? match.away.id : match.home.id;
                            const opponentName = isHome ? match.away.name : match.home.name;
                            const opponentStat = tableData.find((t: any) => t.id === opponentId);
                            const rank = opponentStat?.idx || 10;

                            const code = (opponentName || 'UNK').substring(0, 3).toUpperCase();

                            return (
                                <div key={i} className={`flex-1 flex flex-col items-center justify-center py-2 rounded-lg gap-1 ${getOpponentDifficultyColor(rank)} relative group`}>
                                    <Link href={`/team/${opponentId}?league=${leagueId}`} className="flex flex-col items-center w-full h-full">
                                        <div className="w-6 h-6 flex items-center justify-center bg-white/20 rounded-full p-0.5">
                                            <SafeImage
                                                src={getTeamCrest(leagueId, opponentName, opponentId)}
                                                fallbackSrc={getRemoteTeamCrest(opponentId)}
                                                alt={opponentName}
                                                width={20} height={20} className="object-contain"
                                            />
                                        </div>
                                        <span className="text-[9px] font-bold opacity-80">{isHome ? '(H)' : '(A)'}</span>
                                    </Link>
                                </div>
                            )
                        })}
                        {upcomingMatches.length === 0 && (
                            <span className="text-xs text-gray-400 text-center w-full">No upcoming matches</span>
                        )}
                    </div>
                </div>

                {/* Unified Next Match & Stats Widget */}
                {nextMatch && (
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                        {/* Header */}
                        <div className="flex justify-between items-center mb-8">
                            <h3 className="text-base font-bold text-gray-900">Next Match</h3>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-gray-500">{nextMatch.tournament?.name || 'League'}</span>
                                <SafeImage
                                    src={getLeagueLogo(String(nextMatch.tournament?.leagueId || leagueId))}
                                    fallbackSrc={getRemoteLeagueLogo(nextMatch.tournament?.leagueId || leagueId)}
                                    alt="" width={24} height={24}
                                />
                            </div>
                        </div>

                        {/* Match Info */}
                        <div className="flex items-center justify-between mb-8">
                            {/* Home Team */}
                            <div className="flex flex-col items-center gap-3 w-1/3">
                                <Link href={`/team/${nextMatch.home.id}?league=${leagueId}`} className="flex flex-col items-center gap-3 hover:opacity-80 transition-opacity">
                                    <SafeImage
                                        src={getTeamCrest(leagueId, nextMatch.home.name, nextMatch.home.id)}
                                        fallbackSrc={getRemoteTeamCrest(nextMatch.home.id)}
                                        alt={nextMatch.home.name}
                                        width={56} height={56}
                                        className="object-contain"
                                    />
                                    <span className="text-xs font-bold text-center leading-tight text-gray-900">{nextMatch.home.name}</span>
                                </Link>
                            </div>

                            {/* Time/Date */}
                            <div className="flex flex-col items-center gap-1">
                                <span className="text-3xl font-black text-gray-900 tracking-tight">
                                    {new Date(nextMatch.status.utcTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <span className="text-sm font-bold text-gray-400">
                                    {new Date(nextMatch.status.utcTime).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                                </span>
                            </div>

                            {/* Away Team */}
                            <div className="flex flex-col items-center gap-3 w-1/3">
                                <Link href={`/team/${nextMatch.away.id}?league=${leagueId}`} className="flex flex-col items-center gap-3 hover:opacity-80 transition-opacity">
                                    <SafeImage
                                        src={getTeamCrest(leagueId, nextMatch.away.name, nextMatch.away.id)}
                                        fallbackSrc={getRemoteTeamCrest(nextMatch.away.id)}
                                        alt={nextMatch.away.name}
                                        width={56} height={56}
                                        className="object-contain"
                                    />
                                    <span className="text-xs font-bold text-center leading-tight text-gray-900">{nextMatch.away.name}</span>
                                </Link>
                            </div>
                        </div>

                        {/* Stats Comparison */}
                        {(() => {
                            const homeId = nextMatch.home.id;
                            const awayId = nextMatch.away.id;
                            const myTeamId = team.details.id;

                            // Resolve opponent ID
                            const opponentId = homeId === myTeamId ? awayId : homeId;

                            // Get opponent colors from mapping
                            // Structure might be { lightMode: 'hex', darkMode: 'hex' } or just strings?
                            // Based on debug_colors.js output: { lightMode: 'rgba(...)', ... } or hex. Assuming object.
                            const opponentColors = teamColorMapping?.[opponentId];
                            const opponentColor = opponentColors?.lightMode || opponentColors?.darkMode || '#111827';

                            const homeStat = tableData.find((t: any) => t.id === homeId) || {};
                            const awayStat = tableData.find((t: any) => t.id === awayId) || {};

                            const getGfx = (tStat: any) => tStat.played ? (parseInt(tStat.scoresStr?.split('-')[0] || '0') / tStat.played).toFixed(2) : '0.00';
                            const getGA = (tStat: any) => tStat.played ? (parseInt(tStat.scoresStr?.split('-')[1] || '0') / tStat.played).toFixed(2) : '0.00';

                            const renderStatRow = (label: string, homeValue: any, awayValue: any, isHomeBetter: boolean) => {
                                const isHomeWinner = isHomeBetter;
                                const isAwayWinner = !isHomeBetter && (homeValue !== awayValue);

                                const isEqual = homeValue === awayValue;

                                // Determine colors
                                // If home is winner: if home is my team, use teamColor. If home is opponent, use opponentColor.
                                const homeWinnerColor = homeId === myTeamId ? teamColor : opponentColor;
                                const awayWinnerColor = awayId === myTeamId ? teamColor : opponentColor;

                                const homeBg = (isHomeWinner && !isEqual) ? homeWinnerColor : 'transparent';
                                const awayBg = (isAwayWinner && !isEqual) ? awayWinnerColor : 'transparent';

                                const homeText = (isHomeWinner && !isEqual) ? 'text-white' : 'text-gray-900';
                                const awayText = (isAwayWinner && !isEqual) ? 'text-white' : 'text-gray-900';

                                return (
                                    <div className="flex items-center justify-between">
                                        {/* Left (Home) Value */}
                                        <div className="w-12 flex justify-center">
                                            <span
                                                className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-sm ${homeText}`}
                                                style={{ backgroundColor: homeBg }}
                                            >
                                                {homeValue}
                                            </span>
                                        </div>

                                        {/* Label */}
                                        <span className="text-sm font-medium text-gray-500 text-center flex-1">{label}</span>

                                        {/* Right (Away) Value */}
                                        <div className="w-12 flex justify-center">
                                            <span
                                                className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-sm ${awayText}`}
                                                style={{ backgroundColor: awayBg }}
                                            >
                                                {awayValue}
                                            </span>
                                        </div>
                                    </div>
                                );
                            };

                            // Comparisons
                            // Rank: Lower is Better
                            const homeRank = Number(homeStat.idx) || 99;
                            const awayRank = Number(awayStat.idx) || 99;
                            const homeRankBetter = homeRank < awayRank;

                            // Goals For: Higher is Better
                            const homeGF = parseFloat(getGfx(homeStat).replace(',', '.'));
                            const awayGF = parseFloat(getGfx(awayStat).replace(',', '.'));
                            const homeGFBetter = homeGF > awayGF;

                            // Determine GF Winner Color
                            const homeGFColor = homeId === myTeamId ? teamColor : opponentColor;
                            const awayGFColor = awayId === myTeamId ? teamColor : opponentColor;


                            // Goals Against: Lower is Better
                            const homeGA = parseFloat(getGA(homeStat).replace(',', '.'));
                            const awayGA = parseFloat(getGA(awayStat).replace(',', '.'));
                            const homeGABetter = homeGA < awayGA;

                            // Determine GA Winner Color
                            const homeGAColor = homeId === myTeamId ? teamColor : opponentColor;
                            const awayGAColor = awayId === myTeamId ? teamColor : opponentColor;

                            return (
                                <div className="space-y-6 pt-2 border-t border-gray-50">
                                    {renderStatRow("League Position", homeStat.idx || '-', awayStat.idx || '-', homeRankBetter)}

                                    <div className="w-full h-px bg-gray-50/50" />

                                    {/* Goals For */}
                                    <div className="flex items-center justify-between">
                                        {/* Left (Home) */}
                                        <div className="w-12 flex justify-center">
                                            <span
                                                className={`px-2 py-1 rounded font-black text-sm ${homeGF > awayGF ? 'text-white' : 'text-gray-900'}`}
                                                style={{ backgroundColor: homeGF > awayGF ? homeGFColor : 'transparent' }}
                                            >
                                                {getGfx(homeStat).replace('.', ',')}
                                            </span>
                                        </div>
                                        <span className="text-sm font-medium text-gray-500 text-center flex-1">Goals per Match</span>
                                        {/* Right (Away) */}
                                        <div className="w-12 flex justify-center">
                                            <span
                                                className={`px-2 py-1 rounded font-black text-sm ${awayGF > homeGF ? 'text-white' : 'text-gray-900'}`}
                                                style={{ backgroundColor: awayGF > homeGF ? awayGFColor : 'transparent' }}
                                            >
                                                {getGfx(awayStat).replace('.', ',')}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="w-full h-px bg-gray-50/50" />

                                    {/* Goals Against */}
                                    <div className="flex items-center justify-between">
                                        {/* Left (Home) */}
                                        <div className="w-12 flex justify-center">
                                            <span
                                                className={`px-2 py-1 rounded font-black text-sm ${homeGA < awayGA ? 'text-white' : 'text-gray-900'}`}
                                                style={{ backgroundColor: homeGA < awayGA ? homeGAColor : 'transparent' }}
                                            >
                                                {getGA(homeStat).replace('.', ',')}
                                            </span>
                                        </div>
                                        <span className="text-sm font-medium text-gray-500 text-center flex-1">Goals Conceded p/m</span>
                                        {/* Right (Away) */}
                                        <div className="w-12 flex justify-center">
                                            <span
                                                className={`px-2 py-1 rounded font-black text-sm ${awayGA < homeGA ? 'text-white' : 'text-gray-900'}`}
                                                style={{ backgroundColor: awayGA < homeGA ? awayGAColor : 'transparent' }}
                                            >
                                                {getGA(awayStat).replace('.', ',')}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                )}
            </div>
        </div>
    );
}
