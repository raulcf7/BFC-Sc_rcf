"use client";

import { LEAGUES } from "@/constants/leagues";
import { useParams } from "next/navigation";
import { Trophy, Users, Calendar } from "lucide-react";
import { motion } from "framer-motion";

export default function LeagueDetailPage() {
    const { id } = useParams();
    const league = LEAGUES.find(l => l.id === id);

    if (!league) return <div>League not found</div>;

    return (
        <div className="space-y-8">
            {/* League Header */}
            <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-6 p-6 bg-white rounded-2xl border border-gray-100 shadow-sm"
            >
                <div className="w-20 h-20 bg-gray-50 rounded-2xl flex items-center justify-center border border-gray-100">
                    <span className="text-5xl">{league.flag}</span>
                </div>
                <div>
                    <h1 className="text-4xl font-black text-gray-900">{league.name}</h1>
                    <p className="text-gray-500 font-semibold uppercase tracking-widest text-sm flex items-center gap-2 mt-1">
                        {league.country} <span className="h-1 w-1 bg-gray-300 rounded-full" /> Scouting Phase: Active
                    </p>
                </div>
            </motion.div>

            {/* Stats Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatCard icon={Trophy} label="Standings" value="View Table" color="text-yellow-600" bg="bg-yellow-50" />
                <StatCard icon={Users} label="Top Scorers" value="12 Players Tracked" color="text-brentford-red" bg="bg-red-50" />
                <StatCard icon={Calendar} label="Next Fixture" value="Today 20:45" color="text-blue-600" bg="bg-blue-50" />
            </div>

            {/* Main Content Areas */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                    <section className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                        <h2 className="text-xl font-bold mb-4">League Classification</h2>
                        <div className="space-y-3">
                            {[1, 2, 3, 4, 5].map((i) => (
                                <div key={i} className="flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg transition-colors border-b border-gray-50 last:border-0">
                                    <div className="flex items-center gap-4">
                                        <span className="w-6 font-bold text-gray-400">{i}</span>
                                        <div className="w-8 h-8 bg-gray-200 rounded-full" />
                                        <span className="font-semibold text-gray-700">Team Name {i}</span>
                                    </div>
                                    <div className="flex gap-6 font-mono text-sm">
                                        <span className="font-bold">{(6 - i) * 3} Pts</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>

                <aside className="space-y-6">
                    <section className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                        <h2 className="text-xl font-bold mb-4">Top Scorers</h2>
                        <div className="space-y-4">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center text-gray-400">
                                        <Users size={20} />
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-bold text-sm">Player Name {i}</p>
                                        <p className="text-xs text-muted-foreground">Team {i}</p>
                                    </div>
                                    <span className="font-black text-brentford-red">{10 - i}</span>
                                </div>
                            ))}
                        </div>
                    </section>
                </aside>
            </div>
        </div>
    );
}

function StatCard({ icon: Icon, label, value, color, bg }: any) {
    return (
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
            <div className={`${bg} ${color} p-3 rounded-xl`}>
                <Icon size={24} />
            </div>
            <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-tighter">{label}</p>
                <p className="text-lg font-black text-gray-800">{value}</p>
            </div>
        </div>
    );
}
