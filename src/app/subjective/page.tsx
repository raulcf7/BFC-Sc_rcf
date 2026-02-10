"use client";

import { useState } from "react";
import { UserRoundCheck, ClipboardList, Plus, History, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

export default function SubjectivePage() {
    const [view, setView] = useState<"summary" | "evaluate">("summary");

    return (
        <div className="space-y-8 pb-12">
            <section className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">Subjective <span className="text-brentford-red">Ratings</span></h1>
                    <p className="text-gray-500 font-medium">Qualitative analysis and historic player evaluations.</p>
                </div>

                {/* Toggle Buttons */}
                <div className="flex p-1 bg-gray-100 rounded-2xl w-fit">
                    <button
                        onClick={() => setView("summary")}
                        className={cn(
                            "flex items-center gap-2 px-6 py-2 rounded-xl font-bold text-sm transition-all",
                            view === "summary" ? "bg-white text-brentford-red shadow-sm" : "text-gray-500 hover:text-gray-700"
                        )}
                    >
                        <UserRoundCheck size={18} /> Avg Ratings
                    </button>
                    <button
                        onClick={() => setView("evaluate")}
                        className={cn(
                            "flex items-center gap-2 px-6 py-2 rounded-xl font-bold text-sm transition-all",
                            view === "evaluate" ? "bg-white text-brentford-red shadow-sm" : "text-gray-500 hover:text-gray-700"
                        )}
                    >
                        <Plus size={18} /> Evaluate
                    </button>
                </div>
            </section>

            {view === "summary" ? <SummaryView /> : <EvaluateView />}
        </div>
    );
}

function SummaryView() {
    const players = [
        { name: "Bryan Mbeumo", avg: 4.5, count: 12, last: "2024-05-12" },
        { name: "Yoane Wissa", avg: 4.2, count: 8, last: "2024-05-10" },
        { name: "Christian Norgaard", avg: 4.8, count: 15, last: "2024-05-12" },
    ];

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 animate-in fade-in duration-300">
            {players.map((p) => (
                <div key={p.name} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-4">
                        <div className="w-12 h-12 bg-gray-50 rounded-2xl flex items-center justify-center font-bold text-gray-400">{p.name[0]}</div>
                        <div className="flex items-center gap-1 bg-yellow-50 px-3 py-1 rounded-full">
                            <span className="text-brentford-yellow font-black">★</span>
                            <span className="text-brentford-yellow font-bold text-sm">{p.avg}</span>
                        </div>
                    </div>
                    <h3 className="text-xl font-bold text-gray-900">{p.name}</h3>
                    <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mt-1">{p.count} Total Evaluations</p>

                    <div className="mt-6 flex items-center justify-between text-xs font-bold text-gray-500 border-t pt-4">
                        <span className="flex items-center gap-1"><History size={14} /> {p.last}</span>
                        <button className="text-brentford-red hover:underline">View History</button>
                    </div>
                </div>
            ))}
        </div>
    );
}

function EvaluateView() {
    return (
        <div className="max-w-4xl mx-auto bg-white p-8 md:p-12 rounded-[2.5rem] border border-gray-100 shadow-xl animate-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center gap-4 mb-8">
                <div className="w-16 h-16 bg-red-50 text-brentford-red rounded-3xl flex items-center justify-center">
                    <ClipboardList size={32} />
                </div>
                <div>
                    <h2 className="text-2xl font-black text-gray-900">New Evaluation</h2>
                    <p className="text-sm text-gray-500 font-medium">Record subjective sentiment for a specific match.</p>
                </div>
            </div>

            <form className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <label className="text-xs font-black uppercase text-gray-400 ml-1">Player</label>
                        <select className="w-full p-4 bg-gray-50 rounded-2xl border-none ring-1 ring-gray-100 focus:ring-2 focus:ring-brentford-red outline-none font-bold text-gray-700">
                            <option>Select Player...</option>
                            <option>Bryan Mbeumo</option>
                            <option>Christian Norgaard</option>
                        </select>
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-black uppercase text-gray-400 ml-1">Match Context</label>
                        <input type="text" placeholder="e.g. Brentford vs Man City" className="w-full p-4 bg-gray-50 rounded-2xl border-none ring-1 ring-gray-100 focus:ring-2 focus:ring-brentford-red outline-none font-bold text-gray-700" />
                    </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-gray-100">
                    <h3 className="font-bold flex items-center gap-2 italic">
                        <span className="text-brentford-red text-lg">Metrics (1-5)</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {["Creativity (25%)", "Tactical Intel (40%)", "Work Rate (20%)", "Leadership (15%)"].map((m) => (
                            <div key={m} className="flex flex-col gap-2">
                                <span className="text-[10px] font-black uppercase text-gray-400">{m}</span>
                                <input type="range" min="1" max="5" defaultValue="3" className="w-full accent-brentford-red" />
                            </div>
                        ))}
                    </div>
                </div>

                <div className="space-y-2 pt-4 border-t border-gray-100">
                    <label className="text-xs font-black uppercase text-gray-400 ml-1 flex items-center gap-1">
                        <MessageSquare size={14} /> Scouting Comments
                    </label>
                    <textarea
                        rows={4}
                        placeholder="General observations, strengths shown, or specific match incidents..."
                        className="w-full p-4 bg-gray-50 rounded-2xl border-none ring-1 ring-gray-100 focus:ring-2 focus:ring-brentford-red outline-none font-medium text-gray-700"
                    />
                </div>

                <button className="w-full py-4 bg-brentford-red text-white font-black rounded-2xl shadow-xl shadow-red-200 hover:scale-[1.02] transition-transform flex items-center justify-center gap-2">
                    Submit Scouting Report
                </button>
            </form>
        </div>
    );
}
