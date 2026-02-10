"use client";

import { useState } from "react";
import { Search, Filter, Download } from "lucide-react";

const MOCK_PLAYERS = [
    { id: "1", name: "Bryan Mbeumo", team: "Brentford", pos: "FW", goals: 8, assists: 3, xG: 7.2, keyPasses: 15, dribbles: 22 },
    { id: "2", name: "Yoane Wissa", team: "Brentford", pos: "FW", goals: 6, assists: 2, xG: 5.5, keyPasses: 8, dribbles: 12 },
    { id: "3", name: "Christian Norgaard", team: "Brentford", pos: "MF", goals: 1, assists: 1, xG: 0.8, keyPasses: 12, intercep: 25 },
    { id: "4", name: "Ethan Pinnock", team: "Brentford", pos: "DF", goals: 1, assists: 0, xG: 1.2, keyPasses: 2, clearances: 45 },
    { id: "5", name: "Kevin Schade", team: "Brentford", pos: "FW", goals: 2, assists: 1, xG: 2.1, keyPasses: 5, dribbles: 18 },
];

export default function MetricsPage() {
    const [search, setSearch] = useState("");

    return (
        <div className="space-y-8">
            <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-6 w-full">
                <div className="flex-1">
                    <h1 className="text-4xl font-black text-gray-900 tracking-tight">Accumulated <span className="text-brentford-red uppercase">Metrics</span></h1>
                    <p className="text-gray-500 font-bold text-lg">Full eventing and performance data hub.</p>
                </div>
                <div className="flex items-center gap-4">
                    <button className="flex items-center gap-2 px-6 py-3 border-2 border-gray-100 rounded-2xl hover:bg-white hover:border-brentford-yellow hover:shadow-md font-black text-sm transition-all">
                        <Filter size={20} className="text-brentford-yellow" /> FILTERS
                    </button>
                    <button className="flex items-center gap-2 px-6 py-3 bg-brentford-red text-white rounded-2xl hover:bg-brentford-black hover:shadow-xl font-black text-sm shadow-lg shadow-red-200 transition-all">
                        <Download size={20} /> EXPORT CSV
                    </button>
                </div>
            </section>

            {/* Search Bar - Full Width with Bees accent */}
            <div className="relative group">
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-brentford-red transition-colors" size={24} />
                <input
                    type="text"
                    placeholder="Search players by name, team or position..."
                    className="w-full pl-14 pr-6 py-5 bg-white border border-gray-100 rounded-[2rem] shadow-sm focus:ring-4 focus:ring-brentford-red/5 focus:border-brentford-red outline-none transition-all text-lg font-medium"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
                <div className="absolute right-6 top-1/2 -translate-y-1/2 hidden md:flex items-center gap-2">
                    <span className="px-2 py-1 bg-gray-50 text-[10px] font-black text-gray-400 rounded-md border border-gray-100 uppercase tracking-widest">Type to search</span>
                </div>
            </div>

            {/* Metrics Table */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/50 border-b border-gray-100">
                                <th className="p-5 font-black text-xs uppercase tracking-wider text-gray-400">Player</th>
                                <th className="p-5 font-black text-xs uppercase tracking-wider text-gray-400">Team</th>
                                <th className="p-5 font-black text-xs uppercase tracking-wider text-gray-400">Pos</th>
                                <th className="p-5 font-black text-xs uppercase tracking-wider text-gray-400">Goals</th>
                                <th className="p-5 font-black text-xs uppercase tracking-wider text-gray-400">xG</th>
                                <th className="p-5 font-black text-xs uppercase tracking-wider text-gray-400">Assists</th>
                                <th className="p-5 font-black text-xs uppercase tracking-wider text-gray-400">Key Passes</th>
                                <th className="p-5 font-black text-xs uppercase tracking-wider text-gray-400">Other</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {MOCK_PLAYERS.map(player => (
                                <tr key={player.id} className="hover:bg-red-50/30 transition-colors group">
                                    <td className="p-5">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center font-bold text-gray-400 group-hover:bg-white group-hover:text-brentford-red transition-all">
                                                {player.name[0]}
                                            </div>
                                            <span className="font-bold text-gray-900">{player.name}</span>
                                        </div>
                                    </td>
                                    <td className="p-5 text-gray-500 font-medium">{player.team}</td>
                                    <td className="p-5">
                                        <span className="px-2 py-1 bg-gray-100 text-gray-600 text-[10px] font-black rounded uppercase">
                                            {player.pos}
                                        </span>
                                    </td>
                                    <td className="p-5 font-black text-gray-900">{player.goals}</td>
                                    <td className="p-5 text-gray-500 font-mono">{player.xG}</td>
                                    <td className="p-5 font-black text-gray-900">{player.assists}</td>
                                    <td className="p-5 text-gray-500 font-mono">{player.keyPasses}</td>
                                    <td className="p-5">
                                        <span className="text-xs font-bold text-brentford-red">
                                            {player.pos === 'DF' ? `${player.clearances} Clr` : `${player.dribbles || 0} Drb`}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
