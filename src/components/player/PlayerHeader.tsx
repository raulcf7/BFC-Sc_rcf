import { SafeImage } from "@/components/common/SafeImage";
import { getPlayerPhoto, getTeamCrest } from "@/utils/assets";
import { Home, ChevronRight } from "lucide-react";
import Link from "next/link";
import { LEAGUES } from "@/constants/leagues";

interface PlayerInformationItem {
    title: string;
    value?: {
        fallback: string | number | { utcTime: string; timezone: string };
        utcTime?: string;
    };
    icon?: {
        id: string;
    };
}

interface PositionItem {
    strPosShort?: {
        label: string;
    };
    isMainPosition: boolean;
    pitchPositionData?: {
        right: number;
        top: number;
    };
}

interface NonPrimaryPositionItem {
    key: string;
    label: string;
}

interface PlayerProfile {
    name: string;
    playerInformation?: PlayerInformationItem[];
    primaryTeam?: {
        teamName?: string;
        teamId?: number;
        id?: number;
        teamColors?: {
            color: string;
        };
    };
    mainLeague?: {
        leagueName?: string;
        leagueId?: number;
        id?: number;
    };
    injuryInformation?: {
        name: string;
        lastUpdated?: {
            utcTime: string;
        };
        expectedReturn?: {
            expectedReturnFallback: string;
        };
    };
    positionDescription?: {
        primaryPosition?: {
            label: string;
        };
        nonPrimaryPositions?: NonPrimaryPositionItem[];
        positions?: PositionItem[];
    };
    birthDate?: {
        utcTime: string;
    };
    isCoach?: boolean;
    coachStats?: {
        activeCareerEntry?: {
            teamName: string;
            matches: number;
            wins: number;
            draws: number;
            losses: number;
        };
    };
}

interface PlayerHeaderProps {
    player: PlayerProfile;
    id: string;
    teamColor: string;
}

export function PlayerHeader({ player, id, teamColor }: PlayerHeaderProps) {
    const info = player.playerInformation || [];
    const team = player.primaryTeam;
    const playerLeague = player.mainLeague;

    // Find matching league from constants using fotmobId (which is leagueId in player data)
    const leagueConst = LEAGUES.find(l => l.fotmobId === playerLeague?.leagueId || l.fotmobId === playerLeague?.id);

    // const stats = player.mainLeague?.stats || []; // Unused
    // const teamColor = team?.teamColors?.color || "#0e2c5e"; // Now passed as prop
    const injury = player.injuryInformation;
    const positionDesc = player.positionDescription;

    // Helper to get value
    const getVal = (title: string) => {
        const item = info.find((i) => i.title === title);
        const val = item?.value?.fallback;
        return val !== undefined && val !== null ? String(val) : "-";
    };

    return (
        <>
            {/* Breadcrumb Navigation */}
            <nav className="flex items-center text-xs font-medium text-gray-400 mb-4 overflow-x-auto whitespace-nowrap pb-1">
                <Link href="/" className="flex items-center hover:text-gray-900 transition-colors">
                    <Home size={14} />
                    <span className="ml-1.5">Home</span>
                </Link>

                {playerLeague && (playerLeague.leagueName || playerLeague.leagueId) && (
                    <>
                        <ChevronRight size={12} className="mx-2 shrink-0 text-gray-400" />
                        {leagueConst ? (
                            <Link href={`/league/${leagueConst.id}`} className="flex items-center gap-2 hover:text-gray-900 transition-colors group">
                                <SafeImage
                                    src={leagueConst.logo}
                                    fallbackSrc={`https://images.fotmob.com/image_resources/logo/leaguelogo/${playerLeague.leagueId || playerLeague.id}.png`}
                                    className="w-4 h-4 object-contain group-hover:scale-110 transition-transform"
                                    alt={leagueConst.name}
                                />
                                <span className="group-hover:underline">{leagueConst.name}</span>
                            </Link>
                        ) : (
                            <div className="flex items-center gap-2 text-gray-500">
                                <SafeImage
                                    src={`https://images.fotmob.com/image_resources/logo/leaguelogo/${playerLeague.leagueId || playerLeague.id}.png`}
                                    fallbackSrc="/placeholder-cup.png"
                                    className="w-4 h-4 object-contain"
                                    alt={playerLeague.leagueName || ""}
                                />
                                <span>{playerLeague.leagueName}</span>
                            </div>
                        )}
                    </>
                )}

                <ChevronRight size={12} className="mx-2 shrink-0 text-gray-400" />
                <Link href={`/team/${team?.teamId || team?.id}`} className="flex items-center gap-2 hover:text-gray-900 transition-colors group">
                    <SafeImage
                        src={getTeamCrest("", team?.teamName || "", team?.id?.toString() || "")}
                        fallbackSrc={`https://images.fotmob.com/image_resources/logo/teamlogo/${team?.teamId}.png`}
                        className="w-4 h-4 object-contain group-hover:scale-110 transition-transform"
                        alt={team?.teamName}
                    />
                    <span className="group-hover:underline">{team?.teamName}</span>
                </Link>

                <ChevronRight size={12} className="mx-2 shrink-0 text-gray-400" />
                <span className="font-semibold text-gray-900 truncate">{player.name}</span>
            </nav>

            <div className="rounded-3xl overflow-hidden shadow-sm mb-6 bg-white">
                {/* Top Section: Name & Team */}
                <div style={{ backgroundColor: teamColor }} className="text-white relative">
                    <div className="p-6 pb-0 flex items-end gap-6">
                        {/* Player Photo */}
                        <div className="relative w-24 h-24 shrink-0 -mb-0">
                            <SafeImage
                                src={getPlayerPhoto("", team?.teamName || "", team?.teamId?.toString() || "", player.name, id)}
                                fallbackSrc={`https://images.fotmob.com/image_resources/playerimages/${id}.png`}
                                className="w-full h-full object-contain drop-shadow-lg"
                                alt={player.name}
                            />
                        </div>

                        <div className="pb-6 space-y-1">
                            <h1 className="text-3xl font-bold tracking-tight">{player.name}</h1>
                            <Link href={`/team/${team?.teamId || team?.id}`} className="flex items-center gap-2 text-sm text-white/90 font-medium hover:text-white transition-colors group">
                                <SafeImage
                                    src={getTeamCrest("", team?.teamName || "", team?.id?.toString() || "")}
                                    fallbackSrc={`https://images.fotmob.com/image_resources/logo/teamlogo/${team?.teamId}.png`}
                                    className="w-5 h-5 object-contain group-hover:scale-110 transition-transform"
                                    alt={team?.teamName}
                                />
                                <span className="group-hover:underline">{team?.teamName}</span>
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Injury Banner */}
                {injury && (
                    <div className="bg-white px-6 py-3 border-b border-gray-100 flex items-center gap-3">
                        <div className="w-5 h-5 bg-red-100 rounded-full flex items-center justify-center shrink-0">
                            <div className="w-1.5 h-3 bg-red-500 rounded-sm relative">
                                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-1.5 bg-red-500 rounded-sm"></div>
                            </div>
                        </div>
                        <div className="text-sm">
                            <span className="font-bold text-gray-900">{injury.name}</span>
                            {injury.lastUpdated?.utcTime && (
                                <span className="text-gray-900"> ({new Date(injury.lastUpdated.utcTime).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })})</span>
                            )}
                            <span className="text-gray-500 ml-2">Expected return: {injury.expectedReturn?.expectedReturnFallback || "Unknown"}</span>
                        </div>
                    </div>
                )}

                {/* Bottom Section: Info Grid */}
                <div className="grid grid-cols-1 md:grid-cols-12 min-h-[160px]">

                    {player.isCoach ? (
                        // Coach specific block
                        <div className="md:col-span-12 flex relative">
                            {/* Left Side: Basic Info */}
                            <div className="flex-1 p-6 flex items-center justify-around pr-12">
                                <InfoItem label={player.birthDate?.utcTime ? new Date(player.birthDate.utcTime).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ""} value={`${getVal("Age").split(' ')[0]} years`} />

                                <div>
                                    <div className="flex items-center justify-center gap-2 mb-1">
                                        <SafeImage
                                            src={`https://images.fotmob.com/image_resources/logo/teamlogo/${info.find((i) => i.title === "Country")?.icon?.id?.toLowerCase()}.png`}
                                            fallbackSrc="/placeholder-flag.png"
                                            className="w-4 h-4 rounded-full shadow-sm"
                                            alt=""
                                        />
                                        <span className="font-bold text-sm block">{getVal("Country")}</span>
                                    </div>
                                    <span className="text-xs text-gray-500 block text-center">Country</span>
                                </div>
                            </div>

                            {/* Divider */}
                            <div className="w-px bg-gray-100 my-4"></div>

                            {/* Right Side: Stats */}
                            <div className="flex-[1.5] p-6 pl-12">
                                <div className="font-bold text-sm mb-4">{player.coachStats?.activeCareerEntry?.teamName || getVal("Current team")}</div>

                                <div className="flex items-center gap-8">
                                    {/* Matches count */}
                                    <div className="text-center min-w-[80px]">
                                        <div className="text-2xl font-bold">{player.coachStats?.activeCareerEntry?.matches || 0}</div>
                                        <div className="text-xs text-gray-500">Matches</div>
                                    </div>

                                    {/* Stat Bars */}
                                    <div className="flex-1 space-y-3 pl-8 border-l border-gray-50">
                                        <StatBar label="Wins" value={player.coachStats?.activeCareerEntry?.wins || 0} total={player.coachStats?.activeCareerEntry?.matches || 1} color="bg-[#009e60]" />
                                        <StatBar label="Draws" value={player.coachStats?.activeCareerEntry?.draws || 0} total={player.coachStats?.activeCareerEntry?.matches || 1} color="bg-gray-400" />
                                        <StatBar label="Losses" value={player.coachStats?.activeCareerEntry?.losses || 0} total={player.coachStats?.activeCareerEntry?.matches || 1} color="bg-red-500" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        // Standard player block
                        <>
                            {/* Info Columns */}
                            <div className="md:col-span-8 p-6 grid grid-cols-2 gap-y-6 gap-x-4">
                                <InfoItem label="Height" value={getVal("Height")} />
                                <InfoItem label="Shirt" value={getVal("Shirt")} />
                                <InfoItem label="Age" value={`${getVal("Age").split(' ')[0]} years`} sub={player.birthDate?.utcTime ? new Date(player.birthDate.utcTime).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ""} />
                                <InfoItem label="Preferred foot" value={getVal("Preferred foot") === "Right" ? "Right" : "Left"} />

                                <div className="col-span-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <SafeImage
                                            src={`https://images.fotmob.com/image_resources/logo/teamlogo/${info.find((i) => i.title === "Country")?.icon?.id?.toLowerCase()}.png`}
                                            fallbackSrc="/placeholder-flag.png"
                                            className="w-4 h-4 rounded-full shadow-sm"
                                            alt=""
                                        />
                                        <span className="font-bold text-sm block">{getVal("Country")}</span>
                                    </div>
                                    <span className="text-xs text-gray-500">Country</span>
                                </div>

                                <InfoItem label="Market value" value={getVal("Market value")} />

                                <InfoItem
                                    label="Contract end"
                                    value={(() => {
                                        const contractItem = info.find((i) => i.title === "Contract end");
                                        const fallback = contractItem?.value?.fallback;

                                        if (typeof fallback === 'object' && fallback !== null && 'utcTime' in fallback) {
                                            return new Date(fallback.utcTime).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
                                        }

                                        if (contractItem?.value?.utcTime) {
                                            return new Date(contractItem.value.utcTime).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
                                        }

                                        return fallback !== undefined && fallback !== null ? String(fallback) : "-";
                                    })()}
                                />
                            </div>

                            {/* Pitch / Position Section */}
                            <div className="md:col-span-4 bg-gray-50 p-6 border-l border-gray-100 flex items-start gap-4">
                                <div className="flex-1 space-y-4">
                                    <div className="mb-2">
                                        <span className="text-xs text-gray-500 block mb-1">Position</span>
                                        <span style={{ color: teamColor }} className="text-sm font-bold">Primary</span>
                                        <span className="text-sm font-bold block">{positionDesc?.primaryPosition?.label}</span>
                                    </div>
                                    {positionDesc?.nonPrimaryPositions && positionDesc.nonPrimaryPositions.length > 0 && (
                                        <div className="mb-2">
                                            <span className="text-xs text-gray-500 block mb-1">Other</span>
                                            {positionDesc.nonPrimaryPositions.map((p) => (
                                                <span key={p.key} className="text-sm font-bold block">{p.label}</span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Pitch Visual */}
                                <div className="relative w-28 h-36 bg-gray-200 rounded-lg opacity-90 border border-white overflow-hidden shrink-0">
                                    {/* Pitch Lines */}
                                    <div className="absolute inset-x-0 top-0 h-1/6 border-b border-white/50"></div>
                                    <div className="absolute inset-x-0 bottom-0 h-1/6 border-t border-white/50"></div>
                                    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-white/50"></div>
                                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-4/6 h-1/6 border border-white/50 border-t-0 rounded-b-sm bg-gray-200/50"></div>
                                    <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4/6 h-1/6 border border-white/50 border-b-0 rounded-t-sm bg-gray-200/50"></div>
                                    <div className="absolute inset-0 m-auto w-10 h-10 border border-white/50 rounded-full"></div>

                                    {/* Player Dots */}
                                    {positionDesc?.positions?.map((pos, idx) => {
                                        if (!pos?.pitchPositionData) return null;
                                        const isMain = pos.isMainPosition;
                                        // Convert stats coordinates to CSS %
                                        // Their Data: right 0.5, top 0.1 -> CSS right 50%, top 10%
                                        return (
                                            <div
                                                key={idx}
                                                className={`absolute flex items-center justify-center w-6 h-6 rounded-full text-[9px] font-bold shadow-sm z-10 text-white`}
                                                style={{
                                                    left: `${pos.pitchPositionData?.right * 100}%`,
                                                    top: `${pos.pitchPositionData?.top * 100}%`,
                                                    transform: 'translate(-50%, -50%)',
                                                    backgroundColor: isMain ? teamColor : '#9ca3af'
                                                }}
                                            >
                                                {pos.strPosShort?.label}
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        </>
                    )}

                </div>
            </div>
        </>
    );
}

function StatBar({ label, value, total, color }: { label: string, value: number, total: number, color: string }) {
    const percentage = total > 0 ? (value / total) * 100 : 0;

    return (
        <div className="flex items-center text-sm">
            <div className="w-16 text-gray-700">{label}</div>
            <div className="w-8 font-bold text-center mr-3">{value}</div>
            <div className="flex-1 h-3 bg-gray-200 rounded-full overflow-hidden">
                <div
                    className={`h-full ${color} rounded-full transition-all duration-500`}
                    style={{ width: `${percentage}%` }}
                ></div>
            </div>
        </div>
    );
}

function InfoItem({ label, value, sub }: { label: string, value: string, sub?: string }) {
    return (
        <div>
            <div className="font-bold text-sm">{value}</div>
            {sub && <div className="text-xs text-gray-400 mb-0.5">{sub}</div>}
            <div className="text-xs text-gray-500">{label}</div>
        </div>
    )
}
