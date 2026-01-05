"use client";

import { useState } from "react";
import { Percent, TrendingUp, Info } from "lucide-react";
import { motion } from "framer-motion";

export default function HybridPage() {
    const [objWeight, setObjWeight] = useState(40);
    const subjWeight = 100 - objWeight;

    const players = [
        { name: "Christian Norgaard", obj: 88.4, subj: 4.8, total: 0 },
        { name: "Bryan Mbeumo", obj: 85.2, subj: 4.5, total: 0 },
        { name: "Ethan Pinnock", obj: 82.1, subj: 4.2, total: 0 },
        { name: "Yoane Wissa", obj: 78.5, subj: 4.1, total: 0 },
    ].map(p => ({
        ...p,
        total: ((p.obj * (objWeight / 100)) + ((p.subj * 20) * (subjWeight / 100))).toFixed(1)
    })).sort((a, b) => Number(b.total) - Number(a.total));

    return (
        <div className="space-y-8 pb-12">
            <section className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">Hybrid <span className="text-brentford-red">Intelligence</span></h1>
                    <p className="text-gray-500 font-medium">Balance objective KPIs with qualitative human scouting.</p>
                </div>
                <div className="p-4 bg-white rounded-3xl border border-gray-100 shadow-sm flex items-center gap-4">
                    <div className="flex flex-col items-end">
                        <span className="text-[10px] font-black uppercase text-gray-400">Current Model</span>
                        <span className="font-bold text-gray-800 italic">{objWeight}/{subjWeight} weighted</span>
                    </div>
                    <div className="w-10 h-10 bg-brentford-yellow rounded-xl flex items-center justify-center text-brentford-black">
                        <Percent size={20} />
                    </div>
                </div>
            </section>

            {/* Weights Dashboard */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl space-y-8">
                    <h2 className="text-xl font-bold border-b pb-4 mb-2">Configure Model</h2>

                    <div className="space-y-6">
                        <div className="space-y-4">
                            <div className="flex justify-between font-black text-xs uppercase tracking-wider">
                                <span className="text-brentford-red">Objective (KPIs)</span>
                                <span className="text-gray-900">{objWeight}%</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="100"
                                value={objWeight}
                                onChange={(e) => setObjWeight(Number(e.target.value))}
                                className="w-full h-3 bg-gray-100 rounded-full appearance-none cursor-pointer accent-brentford-red"
                            />
                        </div>

                        <div className="p-6 bg-gray-50 rounded-3xl space-y-3">
                            <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
                                <Info size={14} className="text-brentford-red" />
                                How it works
                            </div>
                            <p className="text-xs text-gray-600 leading-relaxed font-medium">
                                The rating is calculated by combining normalized KPI metrics ({objWeight}%) and scaled subjective reports ({subjWeight}%).
                            </p>
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-2 bg-white rounded-[2.5rem] border border-gray-100 shadow-xl overflow-hidden">
                    <div className="p-8 border-b border-gray-50 flex items-center justify-between">
                        <h2 className="text-xl font-black flex items-center gap-2">
                            <TrendingUp size={20} className="text-brentford-red" />
                            Dynamic Rankings
                        </h2>
                    </div>

                    <div className="p-8 space-y-4">
                        {players.map((p, i) => (
                            <motion.div
                                layout
                                key={p.name}
                                className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl hover:bg-white hover:shadow-md transition-all border border-transparent hover:border-gray-100 group"
                            >
                                <div className="flex items-center gap-4">
                                    <span className="w-6 font-black text-gray-300">#{i + 1}</span>
                                    <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center font-bold text-gray-400 group-hover:text-brentford-red transition-colors">
                                        {p.name[0]}
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-900">{p.name}</p>
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Calculated Rank</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-6">
                                    <div className="text-right hidden sm:block">
                                        <p className="text-[10px] font-black uppercase text-gray-400">Mix</p>
                                        <p className="text-xs font-bold text-gray-500 italic">{p.obj}/{p.subj}</p>
                                    </div>
                                    <div className="w-20 h-14 bg-white rounded-xl flex flex-col items-center justify-center border border-gray-100 shadow-sm">
                                        <span className="text-[10px] font-black text-gray-400 leading-none mb-1">TOTAL</span>
                                        <span className="text-xl font-black text-brentford-red leading-none">{p.total}</span>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
