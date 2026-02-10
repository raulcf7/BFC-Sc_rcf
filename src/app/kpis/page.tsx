"use client";

import { motion } from "framer-motion";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer } from "recharts";
import { Shield, Zap, Target, Brain } from "lucide-react";

const POSITIONS = [
    {
        id: "cb",
        title: "Central Defender",
        style: "Ball Playing",
        icon: Shield,
        kpis: [
            { subject: "Dribbling", A: 65, fullMark: 100 },
            { subject: "Passing", A: 90, fullMark: 100 },
            { subject: "Defense", A: 85, fullMark: 100 },
            { subject: "Speed", A: 70, fullMark: 100 },
            { subject: "Heading", A: 88, fullMark: 100 },
        ]
    },
    {
        id: "dm",
        title: "Defensive Mid",
        style: "The Destroyer",
        icon: Zap,
        kpis: [
            { subject: "Intercept", A: 95, fullMark: 100 },
            { subject: "Tackle", A: 92, fullMark: 100 },
            { subject: "Pass Acc", A: 85, fullMark: 100 },
            { subject: "Stamina", A: 90, fullMark: 100 },
            { subject: "Visions", A: 75, fullMark: 100 },
        ]
    },
    {
        id: "fw",
        title: "Center Forward",
        style: "Target Man",
        icon: Target,
        kpis: [
            { subject: "Finishing", A: 92, fullMark: 100 },
            { subject: "Headers", A: 95, fullMark: 100 },
            { subject: "Strength", A: 90, fullMark: 100 },
            { subject: "Pressing", A: 75, fullMark: 100 },
            { subject: "Speed", A: 65, fullMark: 100 },
        ]
    }
];

export default function KPIsPage() {
    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-3xl font-black text-gray-900">Position <span className="text-brentford-red">KPI Cards</span></h1>
                <p className="text-gray-500 font-medium">Style-specific analytics mapped to each position.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-8">
                {POSITIONS.map((pos) => (
                    <motion.div
                        key={pos.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        whileHover={{ y: -8 }}
                        className="bg-white rounded-[2rem] border border-gray-100 shadow-xl overflow-hidden group"
                    >
                        {/* Card Header */}
                        <div className="p-8 pb-0 flex items-start justify-between">
                            <div>
                                <span className="px-3 py-1 bg-red-50 text-brentford-red text-[10px] font-black uppercase tracking-widest rounded-full">
                                    {pos.style}
                                </span>
                                <h3 className="text-2xl font-black text-gray-900 mt-2">{pos.title}</h3>
                            </div>
                            <div className="w-12 h-12 bg-gray-50 rounded-2xl flex items-center justify-center text-gray-400 group-hover:bg-brentford-red group-hover:text-white transition-all">
                                <pos.icon size={24} />
                            </div>
                        </div>

                        {/* Radar Chart */}
                        <div className="h-64 w-full mt-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <RadarChart cx="50%" cy="50%" outerRadius="80%" data={pos.kpis}>
                                    <PolarGrid stroke="#f1f1f1" />
                                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fontWeight: 700, fill: '#9ca3af' }} />
                                    <Radar
                                        name="Rating"
                                        dataKey="A"
                                        stroke="#e30613"
                                        fill="#e30613"
                                        fillOpacity={0.6}
                                    />
                                </RadarChart>
                            </ResponsiveContainer>
                        </div>

                        {/* Overall Rating */}
                        <div className="p-8 pt-0 bg-gray-50 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold text-gray-400 uppercase tracking-tighter">Objective Rating</p>
                                <p className="text-3xl font-black text-gray-900">88<span className="text-gray-300">.4</span></p>
                            </div>
                            <button className="px-5 py-2 bg-white border border-gray-200 rounded-xl font-black text-xs hover:border-brentford-red hover:text-brentford-red transition-all">
                                VIEW POOL
                            </button>
                        </div>
                    </motion.div>
                ))}
            </div>
        </div>
    );
}
