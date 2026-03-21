"use client";

import { ArrowRight, Trophy } from "lucide-react";
import Link from "next/link";
import { SafeImage } from "@/components/common/SafeImage";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer, PolarRadiusAxis } from 'recharts';

interface PlayerSummaryProps {
    player: any;
    id: string;
}

export function PlayerSummary({ player, id }: PlayerSummaryProps) {
    const mainStats = player.mainLeague?.stats || [];
    const recentMatches = player.recentMatches || [];
    const career = player.careerHistory?.careerItems?.senior?.teamEntries || [];
    const trophies = player.trophies?.playerTrophies || [];

    // Helper to get stats
    const getStat = (id: string) => {
        const s = mainStats.find((ms: any) => ms.localizedTitleId === id);
        return s ? s.value : 0;
    };

    // Mock Data for Radar Chart (normalized to 0-100 for visualization if real data is missing)
    // In a real app, this would come from the API/JSON.
    const radarData = [
        { subject: 'Toques', A: 57, fullMark: 100 },
        { subject: 'Oportunidades', A: 53, fullMark: 100 },
        { subject: 'Aéreo ganado', A: 25, fullMark: 100 },
        { subject: 'Acciones def.', A: 2, fullMark: 100 }, // Low percentile compared to others? Or specific stat.
        { subject: 'Goles', A: 45, fullMark: 100 },
        { subject: 'Disparos', A: 74, fullMark: 100 },
    ];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column (Main Content) */}
            <div className="lg:col-span-8 space-y-6">

                {/* Season Stats Cards */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                    <div className="flex items-center gap-2 mb-6 border-b border-gray-100 pb-4">
                        <SafeImage
                            src={`https://images.fotmob.com/image_resources/logo/leaguelogo/${player.mainLeague?.leagueId}.png`}
                            className="w-6 h-6"
                            fallbackSrc="/placeholder-logo.png"
                        />
                        <h2 className="font-bold text-lg text-red-600">{player.mainLeague?.leagueName} {player.mainLeague?.season}</h2>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center bg-gray-50/50 p-6 rounded-xl">
                        <div className="space-y-1">
                            <div className="text-3xl font-black text-gray-900">{getStat("goals")}</div>
                            <div className="text-xs text-gray-500 font-bold uppercase">Goles</div>
                        </div>
                        <div className="space-y-1">
                            <div className="text-3xl font-black text-gray-900">{getStat("assists")}</div>
                            <div className="text-xs text-gray-500 font-bold uppercase">Asistencias</div>
                        </div>
                        <div className="space-y-1">
                            <div className="text-3xl font-black text-gray-900">{getStat("started")}</div>
                            <div className="text-xs text-gray-500 font-bold uppercase">Comenzado</div>
                        </div>
                        <div className="space-y-1">
                            <div className="text-3xl font-black text-gray-900">{getStat("matches_uppercase")}</div>
                            <div className="text-xs text-gray-500 font-bold uppercase">Partidos</div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center mt-8">
                        <div className="space-y-1">
                            <div className="text-xl font-bold text-gray-900">{getStat("minutes_played")}</div>
                            <div className="text-xs text-gray-400 font-bold uppercase">Minutos</div>
                        </div>
                        <div className="space-y-1">
                            <div className="text-xl font-bold text-white bg-green-500 px-2 py-0.5 rounded inline-block">{getStat("rating")}</div>
                            <div className="text-xs text-gray-400 font-bold uppercase mt-1">Puntuación</div>
                        </div>
                        <div className="space-y-1">
                            <div className="text-xl font-bold text-yellow-500 flex items-center justify-center gap-1">
                                <span className="w-3 h-4 bg-yellow-400 rounded-sm inline-block"></span>
                                {getStat("yellow_cards")}
                            </div>
                            <div className="text-xs text-gray-400 font-bold uppercase">Amarillas</div>
                        </div>
                        <div className="space-y-1">
                            <div className="text-xl font-bold text-red-500 flex items-center justify-center gap-1">
                                <span className="w-3 h-4 bg-red-500 rounded-sm inline-block"></span>
                                {getStat("red_cards")}
                            </div>
                            <div className="text-xs text-gray-400 font-bold uppercase">Rojas</div>
                        </div>
                    </div>
                </div>

                {/* Match Stats (Last 5 Games) */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="font-bold text-lg">Estadísticas partidos</h3>
                        <div className="flex items-center gap-2 text-sm font-bold text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                            <Trophy size={12} /> Todas las ligas
                        </div>
                    </div>

                    <div className="space-y-1">
                        {recentMatches.slice(0, 5).map((match: any) => (
                            <MatchRow key={match.id} match={match} />
                        ))}
                    </div>

                    <button className="w-full mt-4 py-3 text-sm font-bold text-gray-500 hover:bg-gray-50 rounded-xl transition-colors flex items-center justify-center gap-2 group">
                        Mostrar más partidos <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                    </button>
                </div>

            </div>

            {/* Right Column (Sidebar Widgets) */}
            <div className="lg:col-span-4 space-y-6">

                {/* Player Traits Radar */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 h-[400px]">
                    <h3 className="font-bold text-lg mb-1">Rasgos del jugador</h3>
                    <p className="text-xs text-gray-400 mb-4">Estadísticas comparadas con otros centrales</p>

                    <div className="w-full h-[300px] relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                                <PolarGrid stroke="#e5e7eb" />
                                <PolarAngleAxis dataKey="subject" tick={{ fill: '#6b7280', fontSize: 10, fontWeight: 'bold' }} />
                                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                                <Radar
                                    name="Player"
                                    dataKey="A"
                                    stroke="#3b82f6"
                                    fill="#3b82f6"
                                    fillOpacity={0.6}
                                />
                            </RadarChart>
                        </ResponsiveContainer>

                        {/* Center Value Overlay (Optional, visually similar to Fotmob) */}
                        {/* <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <span className="text-2xl font-black text-blue-600/20">7.2</span>
                        </div> */}
                    </div>
                </div>

                {/* Career Path */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                    <h3 className="font-bold text-lg mb-4">Trayectoria</h3>

                    <div className="flex justify-between text-xs text-gray-400 font-bold mb-3 border-b border-gray-100 pb-2">
                        <span>Club</span>
                        <span>Temporada</span>
                    </div>

                    <div className="space-y-6">
                        {career.slice(0, 4).map((entry: any, i: number) => (
                            <div key={i} className="flex items-start gap-3 text-sm group">
                                <SafeImage
                                    src={`https://images.fotmob.com/image_resources/logo/teamlogo/${entry.teamId}.png`}
                                    className="w-10 h-10 object-contain p-1 bg-gray-50 rounded-lg" fallbackSrc="/placeholder-team.png"
                                />
                                <div className="flex-1">
                                    <div className="font-bold text-gray-900 group-hover:text-blue-600 transition-colors">{entry.team}</div>
                                    <div className="text-gray-500 text-xs">
                                        {entry.transferType?.text && <span className="text-gray-400">({entry.transferType.text})</span>}
                                    </div>
                                    <div className="text-gray-400 text-xs mt-0.5">
                                        {entry.startDate ? new Date(entry.startDate).toLocaleDateString('es-ES', { month: 'short', year: 'numeric' }) : ''} - {entry.endDate ? new Date(entry.endDate).toLocaleDateString('es-ES', { month: 'short', year: 'numeric' }) : 'ahora'}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="font-bold text-gray-900">{entry.appearances}</div>
                                    <div className="text-xs text-gray-400 md:hidden xl:block">{entry.goals} G</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Trophies */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                    <h3 className="font-bold text-lg mb-6">Trofeos</h3>
                    <div className="space-y-6">
                        {trophies.slice(0, 3).map((t: any, idx: number) => (
                            <div key={idx} className="space-y-3">
                                <div className="flex items-center gap-2 mb-2">
                                    <SafeImage
                                        src={`https://images.fotmob.com/image_resources/logo/teamlogo/${t.teamId}.png`}
                                        className="w-5 h-5 object-contain" fallbackSrc=""
                                    />
                                    <span className="text-xs font-bold text-gray-500 uppercase">{t.teamName}</span>
                                </div>
                                {t.tournaments.slice(0, 2).map((tour: any) => (
                                    <div key={tour.leagueName} className="flex items-start gap-4">
                                        <div className="w-8 h-8 rounded-full bg-yellow-50 flex items-center justify-center text-yellow-600 shrink-0">
                                            <Trophy size={14} />
                                        </div>
                                        <div>
                                            <div className="font-bold text-sm text-gray-900">{tour.leagueName}</div>
                                            <div className="text-xs text-gray-400">
                                                {tour.seasonsWon.map((s: string) => s.replace('/20', '/').replace(/^20/, '')).join(', ')}
                                            </div>
                                        </div>
                                        <div className="ml-auto font-black text-gray-200 text-lg">
                                            {tour.seasonsWon.length}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>

            </div>
        </div>
    );
}

function MatchRow({ match }: { match: any }) {
    const date = new Date(match.matchDate.utcTime);
    const dateStr = date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

    // Rating Color Logic
    const rating = parseFloat(match.ratingProps?.rating || 0);
    const ratingColor = rating >= 8 ? 'bg-[#0e2c5e] text-white' :
        rating >= 7 ? 'bg-[#15803d] text-white' :
            rating >= 6 ? 'bg-[#f59e0b] text-white' : 'bg-[#ef4444] text-white';

    return (
        <div className="flex items-center justify-between py-4 border-b border-gray-50 last:border-0 hover:bg-gray-50 px-2 rounded-xl transition-colors cursor-pointer group">

            {/* Date & Opponent */}
            <div className="flex items-center gap-4 w-5/12">
                <div className="text-xs font-medium text-gray-400 w-8">{dateStr}</div>
                <div className="flex items-center gap-3 overflow-hidden">
                    <SafeImage
                        src={`https://images.fotmob.com/image_resources/logo/teamlogo/${match.opponentTeamId}.png`}
                        className="w-6 h-6 object-contain" fallbackSrc="/placeholder-team.png"
                    />
                    <span className="text-sm font-bold text-gray-900 truncate group-hover:text-blue-600 transition-colors">{match.opponentTeamName}</span>
                </div>
            </div>

            {/* Score */}
            <div className="flex items-center gap-3 justify-center w-3/12">
                <span className={`text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full ${match.homeScore > match.awayScore ? 'bg-green-100 text-green-700' : match.homeScore < match.awayScore ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
                    {match.isHomeTeam ? 'L' : 'V'}
                </span>
                <span className="font-bold text-sm text-gray-900 tabular-nums tracking-tight">
                    {match.homeScore} - {match.awayScore}
                </span>
            </div>

            {/* Stats (simplified) */}
            <div className="flex gap-4 text-xs font-medium text-gray-400 w-2/12 justify-center">
                <span className={match.goals > 0 ? "text-gray-900 font-bold" : ""}>{match.goals}</span>
                <span className={match.assists > 0 ? "text-gray-900 font-bold" : ""}>{match.assists}</span>
                <span className={match.yellowCards > 0 ? "text-yellow-600 font-bold" : ""}>{match.yellowCards}</span>
            </div>

            {/* Rating */}
            <div className={`w-9 h-7 flex items-center justify-center rounded-lg text-xs font-bold shadow-sm ${ratingColor}`}>
                {rating > 0 ? rating.toFixed(1) : '-'}
            </div>
        </div>
    );
}
