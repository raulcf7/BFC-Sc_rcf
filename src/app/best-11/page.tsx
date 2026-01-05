"use client";

import { useState } from "react";
import { FootballPitch } from "@/components/scouting/FootballPitch";
import { Trophy, UserPlus, Settings2, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function Best11Page() {
    const [mode, setMode] = useState<"auto" | "custom">("auto");
    const [currentMonth, setCurrentMonth] = useState(11); // December

    // Mock Best 11 Data (11 positions, each with 1 starter and 2 reserves)
    const best11 = [
        { pos: "GK", starter: "Flekken (8.8)", reserves: ["Sanchez (8.1)", "Raya (7.9)"], x: 50, y: 90 },
        { pos: "LB", starter: "Grimaldo (9.2)", reserves: ["Theo (8.5)", "Udogie (8.2)"], x: 15, y: 65 },
        { pos: "CB1", starter: "Saliba (9.5)", reserves: ["Gabriel (8.9)", "Stones (8.7)"], x: 35, y: 75 },
        { pos: "CB2", starter: "Van Dijk (9.4)", reserves: ["Konate (8.8)", "Dias (8.6)"], x: 65, y: 75 },
        { pos: "RB", starter: "Porro (8.9)", reserves: ["White (8.4)", "Walker (8.2)"], x: 85, y: 65 },
        { pos: "CDM", starter: "Rodri (9.8)", reserves: ["Rice (9.1)", "Palhinha (8.9)"], x: 50, y: 55 },
        { pos: "CM1", starter: "Odegaard (9.3)", reserves: ["De Bruyne (9.0)", "Bellingham (8.8)"], x: 30, y: 40 },
        { pos: "CM2", starter: "Palmer (9.4)", reserves: ["Foden (9.1)", "Saka (8.9)"], x: 70, y: 40 },
        { pos: "LW", starter: "Vinicius (9.7)", reserves: ["Diaz (8.6)", "Leao (8.4)"], x: 20, y: 20 },
        { pos: "RW", starter: "Salah (9.6)", reserves: ["Bowen (8.5)", "Kudus (8.3)"], x: 80, y: 20 },
        { pos: "ST", starter: "Haaland (9.9)", reserves: ["Watkins (8.7)", "Isak (8.5)"], x: 50, y: 15 },
    ];

    const pitchPlayers = best11.map(p => ({
        id: p.pos,
        name: p.starter,
        x: p.x,
        y: p.y,
        number: p.pos === "ST" ? "9" : p.pos.includes("GK") ? "1" : "",
        isCustom: mode === "custom"
    }));

    return (
        <div className="space-y-8 pb-12">
            {/* Header & Controls */}
            <motion.section
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col xl:flex-row xl:items-center justify-between gap-6"
            >
                <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-brentford-yellow text-brentford-black rounded-3xl flex items-center justify-center shadow-lg shadow-yellow-100">
                        <Trophy size={32} />
                    </div>
                    <div>
                        <h1 className="text-3xl font-black text-gray-900">Monthly <span className="text-brentford-red">Best 11</span></h1>
                        <p className="text-gray-500 font-medium">Top performers of {MONTHS[currentMonth]} 2026</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-1 bg-white border border-gray-100 rounded-2xl p-1 shadow-sm">
                        <button onClick={() => setCurrentMonth(m => (m === 0 ? 11 : m - 1))} className="p-2 hover:bg-gray-50 rounded-xl transition-colors"><ChevronLeft size={18} /></button>
                        <span className="px-4 font-black text-xs uppercase tracking-widest min-w-[100px] text-center">{MONTHS[currentMonth]}</span>
                        <button onClick={() => setCurrentMonth(m => (m === 11 ? 0 : m + 1))} className="p-2 hover:bg-gray-50 rounded-xl transition-colors"><ChevronRight size={18} /></button>
                    </div>

                    <div className="flex p-1 bg-gray-100 rounded-2xl">
                        <button
                            onClick={() => setMode("auto")}
                            className={cn(
                                "flex items-center gap-2 px-6 py-2 rounded-xl font-bold text-sm transition-all",
                                mode === "auto" ? "bg-white text-brentford-red shadow-sm" : "text-gray-500 hover:text-gray-700"
                            )}
                        >
                            <Settings2 size={18} /> Auto 11
                        </button>
                        <button
                            onClick={() => setMode("custom")}
                            className={cn(
                                "flex items-center gap-2 px-6 py-2 rounded-xl font-bold text-sm transition-all",
                                mode === "custom" ? "bg-white text-brentford-red shadow-sm" : "text-gray-500 hover:text-gray-700"
                            )}
                        >
                            <UserPlus size={18} /> Custom 11
                        </button>
                    </div>
                </div>
            </motion.section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-7 xl:col-span-8">
                    <div className="bg-white p-8 rounded-[3rem] border border-gray-100 shadow-2xl relative overflow-hidden">
                        <FootballPitch players={pitchPlayers} />
                    </div>
                </div>

                <div className="lg:col-span-5 xl:col-span-4 space-y-6">
                    <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl overflow-hidden relative">
                        <h2 className="text-xl font-black mb-6 flex items-center justify-between">
                            Depth Chart
                            <span className="text-[10px] font-black uppercase text-gray-400">3 Players Per Pos</span>
                        </h2>

                        <div className="space-y-6 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                            {best11.map((pos) => (
                                <div key={pos.pos} className="space-y-2 group">
                                    <div className="flex justify-between items-center">
                                        <span className="text-[10px] font-black text-white bg-brentford-black px-2 py-0.5 rounded uppercase tracking-tighter">{pos.pos}</span>
                                        {mode === "custom" && <button className="text-[10px] font-bold text-brentford-red hover:underline">Change</button>}
                                    </div>
                                    <div className="p-4 bg-gray-50 rounded-2xl group-hover:bg-red-50/50 transition-colors border-2 border-transparent group-hover:border-brentford-red/10">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center font-bold text-xs text-brentford-red border border-gray-100">ST</div>
                                            <span className="font-bold text-sm text-gray-900">{pos.starter}</span>
                                        </div>
                                        <div className="mt-3 pt-3 border-t border-gray-200/50 flex flex-col gap-1.5">
                                            {pos.reserves.map((r, ri) => (
                                                <div key={ri} className="flex items-center gap-2 text-[10px] font-bold text-gray-400">
                                                    <div className="w-4 h-4 rounded-full bg-gray-200 flex items-center justify-center text-white text-[8px]">{ri + 1}</div>
                                                    <span className="truncate">{r}</span>
                                                </div>
                                            ))}
                                        </div>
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
