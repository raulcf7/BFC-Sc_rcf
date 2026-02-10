import { getPlayerStats } from "@/lib/data";
import { getPlayerPhoto, getTeamCrest } from "@/utils/assets";
import {
    Calendar,
    User,
    TrendingUp,
    Award,
    MapPin,
    Trophy,
    Activity,
    Circle,
    ArrowUpRight,
    Star
} from "lucide-react";
import Link from "next/link";
import { SafeImage } from "@/components/common/SafeImage";

interface PageProps {
    params: Promise<{ id: string }>;
}

export default async function PlayerDetailPage({ params }: PageProps) {
    const { id } = await params;
    const player = await getPlayerStats(id);

    if (!player) {
        return (
            <div className="p-20 text-center space-y-4">
                <div className="text-6xl text-gray-200 font-black">404</div>
                <h1 className="text-2xl font-black text-gray-900">Player Profile Not Found</h1>
                <p className="text-gray-500 font-medium">This athlete's stats haven't been indexed by the scout yet.</p>
                <Link href="/" className="inline-block px-8 py-3 bg-brentford-red text-white font-black rounded-2xl shadow-xl shadow-red-100 hover:scale-105 transition-all">
                    Return to Hub
                </Link>
            </div>
        );
    }

    const info = player.playerInformation || [];
    const mainStats = player.mainLeague?.stats || [];
    const team = player.primaryTeam;
    const pos = player.positionDescription?.primaryPosition?.label;

    return (
        <div className="space-y-8 pb-12 animate-in fade-in duration-700">
            {/* Player Hero Section */}
            <div className="relative p-10 bg-white rounded-[2.5rem] border border-gray-100 shadow-2xl overflow-hidden flex flex-col md:flex-row items-center gap-12 group">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-gray-50 -mr-48 -mt-48 rounded-full opacity-30" />

                {/* Photo with Team Background */}
                <div className="relative z-10">
                    <div className="w-56 h-56 bg-gray-50 rounded-[3rem] border-4 border-white shadow-2xl overflow-hidden relative">
                        <SafeImage
                            src={getPlayerPhoto("", team?.teamName || "", team?.teamId?.toString() || "", player.name, id)}
                            fallbackSrc={`https://images.fotmob.com/image_resources/playerimages/${id}.png`}
                            className="w-full h-full object-cover transform scale-110 group-hover:scale-125 transition-transform duration-700"
                            alt={player.name}
                        />
                        <div className="absolute bottom-4 right-4 w-12 h-12 bg-white rounded-2xl border border-gray-100 shadow-xl flex items-center justify-center p-2">
                            <SafeImage
                                src={getTeamCrest("", team?.teamName || "", team?.id?.toString() || "")}
                                fallbackSrc={`https://images.fotmob.com/image_resources/logo/teamlogo/${team?.teamId}.png`}
                                className="w-full h-full object-contain"
                                alt=""
                            />
                        </div>
                    </div>
                </div>

                {/* Info */}
                <div className="relative z-10 text-center md:text-left flex-1">
                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mb-4">
                        <span className="px-4 py-1.5 bg-brentford-red text-white text-[10px] font-black rounded-full uppercase tracking-[0.2em] shadow-lg shadow-red-100 italic">
                            PRO SCOUTED
                        </span>
                        <div className="flex items-center gap-2 text-gray-400 font-bold text-xs uppercase tracking-widest">
                            <MapPin size={14} className="text-brentford-yellow" />
                            {getValueByTitle(info, "Country")}
                        </div>
                    </div>

                    <div className="mb-6">
                        <h1 className="text-7xl font-black text-gray-900 tracking-tighter leading-none mb-2">
                            {player.name}
                        </h1>
                        <p className="text-2xl font-extrabold text-gray-400 tracking-tight">
                            {pos} <span className="mx-2 opacity-30">/</span> {team?.teamName}
                        </p>
                    </div>

                    <div className="flex flex-wrap justify-center md:justify-start gap-8">
                        <HeroStat label="RATING" value={mainStats.find((s: any) => s.localizedTitleId === "rating")?.value.toString() || "N/A"} color="text-yellow-500" />
                        <HeroStat label="VALUE" value={getValueByTitle(info, "Market value")} color="text-green-600" />
                        <HeroStat label="AGE" value={getValueByTitle(info, "Age")} color="text-gray-900" />
                    </div>
                </div>

                <div className="absolute bottom-6 right-10 flex gap-4">
                    <button className="flex items-center gap-2 px-6 py-3 bg-gray-900 text-white font-black rounded-2xl hover:bg-black transition-all active:scale-95 text-xs shadow-xl">
                        GENERATE PDF <ArrowUpRight size={16} />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left Column: Stats & Performance */}
                <div className="lg:col-span-8 space-y-8">
                    {/* Core Performance Grid */}
                    <section className="bg-white p-10 rounded-[2.5rem] border border-gray-100 shadow-xl">
                        <div className="flex items-center justify-between mb-10">
                            <h2 className="text-3xl font-black flex items-center gap-4">
                                <TrendingUp className="text-brentford-red" size={32} />
                                Season Analytics
                            </h2>
                            <div className="text-right">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{player.mainLeague?.leagueName}</p>
                                <p className="text-sm font-bold text-gray-900">{player.mainLeague?.season}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
                            {mainStats.map((stat: any) => (
                                <div key={stat.title} className="p-6 bg-gray-50 rounded-3xl border border-gray-50 hover:border-brentford-yellow transition-all group">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 group-hover:text-gray-600">
                                        {stat.title}
                                    </p>
                                    <p className="text-3xl font-black text-gray-900 tracking-tight">
                                        {stat.value}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Trophies Cabinet */}
                    <section className="bg-white p-10 rounded-[2.5rem] border border-gray-100 shadow-xl overflow-hidden relative">
                        <div className="absolute top-0 right-0 p-8 text-gray-50 opacity-10">
                            <Trophy size={140} />
                        </div>
                        <h2 className="text-2xl font-black flex items-center gap-4 mb-10 relative z-10">
                            <Award className="text-brentford-red" size={28} />
                            Trophy Cabinet
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
                            {(player.trophies?.playerTrophies || []).map((t: any, idx: number) => (
                                <div key={idx} className="space-y-4">
                                    <p className="text-xs font-black text-gray-400 uppercase tracking-widest border-b border-gray-100 pb-2">{t.teamName}</p>
                                    <div className="space-y-3">
                                        {t.tournaments.map((tour: any) => (
                                            <div key={tour.leagueName} className="flex items-center gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-50">
                                                <div className="w-10 h-10 bg-white rounded-xl border border-gray-100 flex items-center justify-center p-2 text-yellow-600 shadow-sm">
                                                    <Trophy size={20} />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900 text-sm">{tour.leagueName}</p>
                                                    <p className="text-[10px] text-gray-400 font-bold">
                                                        {tour.seasonsWon.length} Titles: {tour.seasonsWon.join(', ')}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>

                {/* Right Column: Profile & Details */}
                <aside className="lg:col-span-4 space-y-8">
                    {/* Bio Sheet */}
                    <section className="bg-white p-10 rounded-[2.5rem] border border-gray-100 shadow-sm">
                        <h2 className="text-xl font-black mb-8 flex items-center gap-3">
                            <User className="text-brentford-red" size={24} />
                            Athlete Profile
                        </h2>
                        <div className="space-y-6">
                            {info.map((i: any) => (
                                <div key={i.title} className="flex items-center justify-between group cursor-help">
                                    <div className="flex items-center gap-3">
                                        <div className="w-1.5 h-1.5 bg-gray-200 rounded-full group-hover:bg-brentford-yellow transition-colors" />
                                        <span className="text-xs font-bold text-gray-400 uppercase tracking-widest group-hover:text-gray-600 transition-colors">
                                            {i.title}
                                        </span>
                                    </div>
                                    <span className="font-black text-gray-900 text-sm text-right">
                                        {renderValue(i.value?.fallback)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Form Tracker */}
                    <section className="bg-gradient-to-br from-gray-900 to-black p-10 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-brentford-red rounded-full -mr-16 -mt-16 opacity-20 pointer-events-none group-hover:scale-150 transition-transform duration-1000" />

                        <h2 className="text-xl font-black mb-8 flex items-center gap-3">
                            <Activity className="text-brentford-red" size={24} />
                            Recent Form
                        </h2>

                        <div className="space-y-6">
                            {(player.recentMatches || []).slice(0, 5).map((match: any, idx: number) => (
                                <div key={match.id} className="flex items-center justify-between group/match">
                                    <div className="flex items-center gap-4">
                                        <div className="text-center min-w-[40px]">
                                            <p className="text-[8px] font-black text-gray-500 uppercase">FEB</p>
                                            <p className="text-sm font-black text-white">{idx + 1}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-black text-white group-hover/match:text-brentford-red transition-colors capitalize">
                                                vs {match.opponentTeamName}
                                            </p>
                                            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tight">
                                                {match.isHomeTeam ? 'Home' : 'Away'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className={`px-2 py-1 rounded-lg text-xs font-black border ${(match.rating || 0) > 7.5 ? 'bg-green-500/10 border-green-500/50 text-green-500' :
                                        (match.rating || 0) > 6.5 ? 'bg-yellow-500/10 border-yellow-500/50 text-yellow-500' :
                                            'bg-gray-500/10 border-gray-500/50 text-gray-500'
                                        }`}>
                                        {match.rating || '6.0'}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* KPI Widget */}
                    <section className="bg-brentford-yellow p-10 rounded-[2.5rem] shadow-xl relative overflow-hidden">
                        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-black/5 rounded-full" />
                        <div className="relative z-10">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-black/40 text-center">OVERALL POTENTIAL</p>
                            <p className="text-6xl font-black text-center text-black tracking-tighter">A+</p>
                            <p className="text-[10px] font-black text-center mt-4 text-black/60 uppercase">Elite Recruitment Priority</p>
                        </div>
                    </section>
                </aside>
            </div>
        </div>
    );
}

function HeroStat({ label, value, color }: { label: string, value: string, color: string }) {
    return (
        <div className="text-center md:text-left">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{label}</p>
            <p className={`text-2xl font-black tracking-tight ${color}`}>{value}</p>
        </div>
    );
}

function renderValue(val: any): string {
    if (!val) return "N/A";
    if (typeof val === 'object') {
        if (val.utcTime) return new Date(val.utcTime).toLocaleDateString();
        if (val.fallback) return renderValue(val.fallback);
        return JSON.stringify(val);
    }
    return val.toString();
}

function getValueByTitle(info: any[], title: string) {
    const item = info.find(i => i.title === title);
    return renderValue(item?.value?.fallback);
}
