/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { SafeImage } from "@/components/common/SafeImage";
import { ChevronDown, ChevronUp, Trophy, Shield } from "lucide-react";
import Link from "next/link";


import { cn } from "@/lib/utils";

interface TransferType {
    text: string;
    localizationKey: string;
}

interface Rating {
    rating: string | null;
}

interface TournamentStat {
    isFriendly: boolean;
    leagueId: number;
    leagueName: string;
    seasonName: string;
    tournamentId: number;
    goals: string;
    assists: string;
    appearances: string;
    rating: Rating;
}

interface SeasonEntry {
    seasonName: string;
    appearances: string;
    goals: string;
    assists: string;
    rating: Rating;
    tournamentStats: TournamentStat[];
    teamId: number;
    team: string;
    teamGender: string;
    showTeamGender: boolean;
    transferType: TransferType | null;
}

interface TeamEntry {
    participantId: number;
    teamId: number;
    team: string;
    teamGender: string;
    showTeamGender: boolean;
    transferType: TransferType | null;
    startDate: string;
    endDate: string | null;
    active: boolean;
    role: string | null;
    appearances: string;
    goals: string;
    assists: string;
    hasUncertainData: boolean;
}

interface CareerItems {
    coach?: {
        teamEntries: TeamEntry[];
        seasonEntries: SeasonEntry[];
    };
    senior?: {
        teamEntries: TeamEntry[];
        seasonEntries: SeasonEntry[];
    };
    youth?: {
        teamEntries: TeamEntry[];
        seasonEntries?: SeasonEntry[];
    };
    nationalTeam?: {
        teamEntries: TeamEntry[];
        seasonEntries?: SeasonEntry[];
    };
    "national team"?: {
        teamEntries: TeamEntry[];
        seasonEntries?: SeasonEntry[];
    };
}

interface CareerHistoryData {
    showFootnote: boolean;
    careerItems: CareerItems;
}

interface CareerHistoryProps {
    history: CareerHistoryData;
    teamColor?: string;
    isCoach?: boolean;
}

export function CareerHistory({ history, teamColor, isCoach }: CareerHistoryProps) {
    const [activeTab, setActiveTab] = useState<'club' | 'season'>('club');

    // Club Data
    const coachTeam = history?.careerItems?.coach?.teamEntries || [];
    const senior = history?.careerItems?.senior?.teamEntries || [];
    const youth = history?.careerItems?.youth?.teamEntries || [];
    const national = history?.careerItems?.nationalTeam?.teamEntries || history?.careerItems?.["national team"]?.teamEntries || [];

    // Season Data
    const coachSeasons = history?.careerItems?.coach?.seasonEntries || [];
    const seniorSeasons = history?.careerItems?.senior?.seasonEntries || [];
    const youthSeasons = history?.careerItems?.youth?.seasonEntries || [];
    const nationalSeasons = history?.careerItems?.nationalTeam?.seasonEntries || history?.careerItems?.["national team"]?.seasonEntries || [];

    const activeColor = teamColor || "#0e2c5e";

    return (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 space-y-6">
            <h3 className="font-bold text-lg text-gray-900 border-b border-gray-100 pb-4">Career</h3>

            {/* Tabs */}
            <div className="flex gap-8 border-b border-gray-100 relative">
                <button
                    onClick={() => setActiveTab('club')}
                    className={cn(
                        "pb-3 text-sm font-medium transition-colors relative",
                        activeTab === 'club' ? "text-gray-900" : "text-gray-500 hover:text-gray-700"
                    )}
                    style={{ color: activeTab === 'club' ? activeColor : undefined }}
                >
                    Club
                    {activeTab === 'club' && (
                        <div
                            className="absolute bottom-[-1px] left-0 right-0 h-0.5 rounded-full"
                            style={{ backgroundColor: activeColor }}
                        />
                    )}
                </button>
                <button
                    onClick={() => setActiveTab('season')}
                    className={cn(
                        "pb-3 text-sm font-medium transition-colors relative",
                        activeTab === 'season' ? "text-gray-900" : "text-gray-500 hover:text-gray-700"
                    )}
                    style={{ color: activeTab === 'season' ? activeColor : undefined }}
                >
                    Season
                    {activeTab === 'season' && (
                        <div
                            className="absolute bottom-[-1px] left-0 right-0 h-0.5 rounded-full"
                            style={{ backgroundColor: activeColor }}
                        />
                    )}
                </button>
            </div>

            {activeTab === 'club' ? (
                <>
                    {/* Club View Header */}
                    <div className="flex justify-between items-center text-xs font-bold text-gray-400 mb-2 px-2">
                        <h4 className="text-sm text-gray-500 font-medium">
                            {isCoach && coachTeam.length > 0 ? "Coach career" : "Senior career"}
                        </h4>
                        <span className="flex gap-4">
                            <span className="w-6 text-center">👕</span>
                            <span className="w-6 text-center">⚽</span>
                        </span>
                    </div>

                    {isCoach && coachTeam.length > 0 && (
                        <CareerSection title="" entries={coachTeam} />
                    )}

                    {senior.length > 0 && (
                        <CareerSection title={isCoach && coachTeam.length > 0 ? "Player career" : ""} entries={senior} />
                    )}

                    {youth.length > 0 && (
                        <CareerSection title="Youth career" entries={youth} />
                    )}

                    {national.length > 0 && (
                        <CareerSection title="National team" entries={national} />
                    )}
                </>
            ) : (
                <SeasonView
                    coachSeasons={isCoach ? coachSeasons : []}
                    seniorSeasons={seniorSeasons}
                    youthSeasons={youthSeasons}
                    nationalSeasons={nationalSeasons}
                />
            )}
        </div>
    );
}

function CareerSection({ title, entries }: { title: string, entries: TeamEntry[] }) {
    if (entries.length === 0) return null;
    return (
        <div>
            {title && <h4 className="text-sm text-gray-500 font-medium mb-4 px-2">{title}</h4>}
            <div className="space-y-6">
                {entries.map((entry: TeamEntry, i: number) => (
                    <CareerTeamRow key={i} entry={entry} />
                ))}
            </div>
        </div>
    )
}

function CareerTeamRow({ entry }: { entry: TeamEntry }) {
    const [imgError, setImgError] = useState(false);

    return (
        <div className="flex justify-between items-start group px-2">
            <Link href={`/team/${entry.teamId}`} className="flex gap-3 hover:opacity-80 transition-opacity flex-1">
                {imgError ? (
                    <div className="w-8 h-8 flex items-center justify-center bg-gray-50 rounded-full flex-shrink-0">
                        <Shield className="w-4 h-4 text-gray-300" />
                    </div>
                ) : (
                    <img
                        src={`https://images.fotmob.com/image_resources/logo/teamlogo/${entry.teamId}.png`}
                        alt={entry.team}
                        className="w-8 h-8 object-contain"
                        onError={() => setImgError(true)}
                    />
                )}
                <div>
                    <div className="font-bold text-sm text-gray-900 leading-tight">
                        {entry.team}
                        {entry.transferType?.text && <span className="text-gray-400 font-normal ml-1">({entry.transferType.text})</span>}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                        {formatDate(entry.startDate)} - {formatDate(entry.endDate || "", 'present')}
                    </div>
                </div>
            </Link>
            <div className="flex gap-4 text-sm font-bold text-gray-900">
                <span className="w-6 text-center text-gray-900">{entry.appearances}</span>
                <span className="w-6 text-center text-gray-900">{entry.goals}</span>
            </div>
        </div>
    );
}

function SeasonView({
    coachSeasons,
    seniorSeasons,
    youthSeasons,
    nationalSeasons
}: {
    coachSeasons?: SeasonEntry[],
    seniorSeasons: SeasonEntry[],
    youthSeasons: SeasonEntry[],
    nationalSeasons: SeasonEntry[]
}) {
    return (
        <div className="space-y-8">
            <div className="flex justify-between items-center mb-2 px-2">
                <h4 className="text-sm text-gray-500 font-medium">
                    {coachSeasons && coachSeasons.length > 0 ? "Coach career" : "Senior career"}
                </h4>
                <div className="flex items-center text-gray-400">
                    <span className="w-10 flex justify-center">
                        <img src="/assets/images/campo-icono.png" alt="Appearances" className="w-10 h-10 object-contain opacity-100" />
                    </span>
                    <span className="w-10 flex justify-center">
                        <img src="/assets/images/balon-icono.png" alt="Goals" className="w-10 h-10 object-contain opacity-100" />
                    </span>
                    <span className="w-10 flex justify-center">
                        <img src="/assets/images/bota-icono.png" alt="Assists" className="w-10 h-10 object-contain opacity-100" />
                    </span>
                    <span className="w-14 flex justify-center">
                        <img src="/assets/images/estrella-icono.png" alt="Rating" className="w-10 h-10 object-contain opacity-100" />
                    </span>
                </div>
            </div>

            {coachSeasons && coachSeasons.length > 0 && (
                <div>
                    <SeasonSection title="" seasons={coachSeasons} />
                </div>
            )}

            {seniorSeasons.length > 0 && (
                <div>
                    {coachSeasons && coachSeasons.length > 0 && <h4 className="text-sm text-gray-500 font-medium mb-4 px-2 mt-4">Player career</h4>}
                    <SeasonSection title={coachSeasons && coachSeasons.length > 0 ? "" : ""} seasons={seniorSeasons} />
                </div>
            )}

            {youthSeasons.length > 0 && (
                <div>
                    <h4 className="text-sm text-gray-500 font-medium mb-4 px-2">Youth career</h4>
                    <SeasonSection title="" seasons={youthSeasons} />
                </div>
            )}

            {nationalSeasons.length > 0 && (
                <div>
                    <h4 className="text-sm text-gray-500 font-medium mb-4 px-2">National team</h4>
                    <SeasonSection title="" seasons={nationalSeasons} />
                </div>
            )}
        </div>
    );
}

// ... existing SeasonSection and SeasonItem ...

function SeasonSection({ title, seasons }: { title: string, seasons: SeasonEntry[] }) {
    return (
        <div className="space-y-0">
            {title && <h4 className="text-sm text-gray-500 font-medium mb-4 px-2">{title}</h4>}
            {seasons.map((season: SeasonEntry, i: number) => (
                <SeasonItem key={i} season={season} />
            ))}
        </div>
    );
}

// ... SeasonItem ...

function SeasonItem({ season }: { season: SeasonEntry }) {
    const [isOpen, setIsOpen] = useState(false);
    const [imgError, setImgError] = useState(false);
    const hasTournaments = season.tournamentStats && season.tournamentStats.length > 0;

    return (
        <div className="border-b border-gray-50 last:border-0">
            <div
                className={cn(
                    "flex items-center py-3 cursor-pointer hover:bg-gray-50 transition-colors rounded-lg px-2 group h-14",
                    isOpen && "bg-gray-50"
                )}
                onClick={() => hasTournaments && setIsOpen(!isOpen)}
            >
                {/* Team Info Section */}
                <Link
                    href={`/team/${season.teamId}`}
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center flex-1 min-w-0 gap-3 hover:opacity-80 transition-opacity"
                >
                    {imgError ? (
                        <div className="w-8 h-8 flex items-center justify-center bg-gray-50 rounded-full flex-shrink-0">
                            <Shield className="w-4 h-4 text-gray-300" />
                        </div>
                    ) : (
                        <img
                            src={`https://images.fotmob.com/image_resources/logo/teamlogo/${season.teamId}.png`}
                            alt={season.team}
                            className="w-8 h-8 object-contain flex-shrink-0"
                            onError={() => setImgError(true)}
                        />
                    )}
                    <div className="min-w-0">
                        <div className="font-bold text-sm text-gray-900 leading-tight truncate" title={season.team}>
                            {season.team}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5 truncate" title={season.seasonName}>
                            {season.seasonName}
                        </div>
                    </div>
                </Link>

                {/* Toggle Chevron - Positioned separately but close to content if needed, or right aligned before stats */}
                <div className="w-8 flex justify-center flex-shrink-0">
                    {hasTournaments && (
                        <div className="text-gray-400 group-hover:text-gray-600 transition-colors">
                            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </div>
                    )}
                </div>

                {/* Stats Columns - Fixed Widths matching Header */}
                <div className="flex items-center flex-shrink-0">
                    <span className="w-10 text-center text-sm font-bold text-gray-900">{formatStat(season.appearances)}</span>
                    <span className="w-10 text-center text-sm font-bold text-gray-900">{formatStat(season.goals)}</span>
                    <span className="w-10 text-center text-sm font-bold text-gray-900">{formatStat(season.assists)}</span>
                    <span className="w-14 flex justify-center">
                        {season.rating?.rating ? (
                            <span
                                className={cn(
                                    "px-1.5 py-1 rounded text-white text-xs font-bold min-w-[36px] text-center",
                                    getRatingColor(season.rating.rating)
                                )}
                            >
                                {season.rating.rating}
                            </span>
                        ) : (
                            <span className="text-gray-300">-</span>
                        )}
                    </span>
                </div>
            </div>

            {/* Tournaments List */}
            {isOpen && hasTournaments && (
                <div className="space-y-0.5 pb-2">
                    {season.tournamentStats.map((tournament: TournamentStat, i: number) => (
                        <div key={i} className="flex items-center py-2 px-2 hover:bg-gray-50 rounded-lg">
                            {/* League Info */}
                            <div className="flex items-center flex-1 min-w-0 gap-3 pl-2">
                                {tournament.tournamentId === -1 ? (
                                    <div className="w-6 h-6 flex items-center justify-center opacity-40">
                                        <Trophy className="w-5 h-5 text-gray-400" />
                                    </div>
                                ) : (
                                    <SafeImage
                                        src={`https://images.fotmob.com/image_resources/logo/leaguelogo/${tournament.leagueId}.png`}
                                        className="w-6 h-6 object-contain opacity-80 flex-shrink-0"
                                        fallbackSrc="/placeholder-league.png"
                                    />
                                )}
                                <span className="text-sm text-gray-700 truncate" title={tournament.leagueName}>{tournament.leagueName}</span>
                            </div>

                            {/* Spacer for Chevron column to maintain alignment */}
                            <div className="w-8 flex-shrink-0"></div>

                            {/* Stats Columns */}
                            <div className="flex items-center flex-shrink-0">
                                <span className="w-10 text-center text-sm text-gray-700">{formatStat(tournament.appearances)}</span>
                                <span className="w-10 text-center text-sm text-gray-700">{formatStat(tournament.goals)}</span>
                                <span className="w-10 text-center text-sm text-gray-700">{formatStat(tournament.assists)}</span>
                                <span className="w-14 flex justify-center">
                                    {tournament.rating?.rating ? (
                                        <span
                                            className={cn(
                                                "px-1.5 py-1 rounded text-white text-xs font-bold min-w-[36px] text-center",
                                                getRatingColor(tournament.rating.rating)
                                            )}
                                        >
                                            {tournament.rating.rating}
                                        </span>
                                    ) : (
                                        <span className="text-gray-300">-</span>
                                    )}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// Removing StatsRow component as we are inlining for strict layout control

function formatStat(value: string | number | undefined | null) {
    if (value === undefined || value === null || String(value) === "undefined" || String(value) === "null" || String(value) === "") {
        return "-";
    }
    return value;
}

function getRatingColor(rating: string | number) {
    const r = typeof rating === 'string' ? parseFloat(rating) : rating;
    if (!r) return "bg-gray-400";
    if (r >= 7.0) return "bg-[#00b65e]"; // Fotmob Green
    if (r >= 6.0) return "bg-[#f5a623]"; // Average - orange/yellow
    return "bg-[#e53935]"; // Low - red
}

function formatDate(dateString: string, fallback: string = "") {
    if (!dateString) return fallback;
    const date = new Date(dateString);
    const month = date.toLocaleDateString('en-GB', { month: 'short' });
    const year = date.getFullYear();
    return `${month} ${year}`;
}

