"use client";

import { useParams } from "next/navigation";
import { FootballPitch } from "@/components/scouting/FootballPitch";
import { Users, Info, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";

export default function TeamDetailPage() {
    const { id } = useParams();

    // Mock Team Data
    const team = {
        id,
        name: "Brentford FC",
        logo: "/teams/brentford.png",
        league: "Premier League",
        lastXI: [
            { id: "1", name: "Flekken", x: 50, y: 92, number: "1" },
            { id: "2", name: "Collins", x: 30, y: 75, number: "22" },
            { id: "3", name: "Pinnock", x: 50, y: 75, number: "5" },
            { id: "4", name: "Van den Berg", x: 70, y: 75, number: "4" },
            { id: "5", name: "Ajer", x: 15, y: 60, number: "20" },
            { id: "6", name: "Roerslev", x: 85, y: 60, number: "30" },
            { id: "7", name: "Norgaard", x: 40, y: 45, number: "6" },
            { id: "8", name: "Janelt", x: 60, y: 45, number: "27" },
            { id: "9", name: "Damsgaard", x: 50, y: 30, number: "24" },
            { id: "10", name: "Mbeumo", x: 30, y: 15, number: "19" },
            { id: "11", name: "Wissa", x: 70, y: 15, number: "11" },
        ]
    };

    return (
        <div className="space-y-8 pb-12">
            {/* Team Header */}
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col md:flex-row items-center justify-between gap-6 p-8 bg-white rounded-3xl border border-gray-100 shadow-xl overflow-hidden relative"
            >
                <div className="absolute top-0 right-0 w-64 h-64 bg-red-50 -mr-20 -mt-20 rounded-full opacity-50" />

                <div className="flex items-center gap-8 relative z-10">
                    <div className="w-24 h-24 bg-white rounded-2xl flex items-center justify-center border border-gray-100 shadow-sm">
                        <div className="w-16 h-16 bg-brentford-red rounded-full flex items-center justify-center text-white font-bold text-2xl">BFC</div>
                    </div>
                    <div>
                        <h1 className="text-5xl font-black text-gray-900 leading-tight">Brentford <span className="text-brentford-red">FC</span></h1>
                        <p className="text-gray-500 font-bold uppercase tracking-widest text-sm mt-1">{team.league}</p>
                    </div>
                </div>

                <div className="flex gap-4 relative z-10">
                    <button className="px-6 py-3 bg-brentford-red text-white font-bold rounded-xl shadow-lg shadow-red-200 hover:scale-105 transition-transform">
                        Add to Report
                    </button>
                </div>
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left Column: Tactical View */}
                <div className="lg:col-span-5 space-y-6">
                    <section className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold flex items-center gap-2">
                                <TrendingUp className="text-brentford-red" size={20} />
                                Last Starting XI
                            </h2>
                            <span className="text-xs font-bold text-gray-400">4-3-3 System</span>
                        </div>
                        <FootballPitch players={team.lastXI} />
                    </section>
                </div>

                {/* Right Column: Roster & Details */}
                <div className="lg:col-span-7 space-y-6">
                    <section className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold flex items-center gap-2">
                                <Users className="text-brentford-red" size={20} />
                                Full Roster Tracking
                            </h2>
                            <div className="flex gap-2">
                                {["All", "GK", "DF", "MF", "FW"].map(t => (
                                    <button key={t} className="px-3 py-1 text-xs font-bold rounded-lg border border-gray-100 hover:bg-gray-50">{t}</button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-4">
                            {team.lastXI.slice(0, 6).map((player) => (
                                <div key={player.id} className="flex items-center justify-between p-4 hover:bg-gray-50 rounded-2xl border border-transparent hover:border-gray-100 transition-all group">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center font-bold text-gray-400">#{player.number}</div>
                                        <div>
                                            <p className="font-bold group-hover:text-brentford-red transition-colors">{player.name}</p>
                                            <p className="text-xs text-gray-400 font-medium">Scouted 4 days ago</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <span className="px-2 py-1 bg-green-50 text-green-600 text-[10px] font-black rounded-md">8.4 KPI</span>
                                        <button className="text-gray-300 hover:text-brentford-red"><Info size={16} /></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}
