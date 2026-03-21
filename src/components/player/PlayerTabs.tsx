"use client";

import { useState } from "react";
import { PlayerSummary } from "./tabs/PlayerSummary";
import { PlayerMatches } from "./tabs/PlayerMatches";
import { cn } from "@/lib/utils";

interface PlayerTabsProps {
    player: any;
    id: string;
}

export function PlayerTabs({ player, id }: PlayerTabsProps) {
    const [activeTab, setActiveTab] = useState("overview");

    const tabs = [
        { id: "overview", label: "Resumen" },
        { id: "matches", label: "Partidos" },
        { id: "stats", label: "Estadísticas" },
        { id: "transfers", label: "Traspasos" },
        { id: "profile", label: "Perfil" },
    ];

    return (
        <div>
            {/* Tab Navigation */}
            <div className="flex items-center gap-8 border-b border-gray-200 mb-6 overflow-x-auto no-scrollbar">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                            "pb-4 text-sm font-bold border-b-2 transition-colors whitespace-nowrap",
                            activeTab === tab.id
                                ? "border-black text-black"
                                : "border-transparent text-gray-400 hover:text-gray-600"
                        )}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Content Area */}
            <div className="min-h-[400px]">
                {activeTab === "overview" && <PlayerSummary player={player} id={id} />}
                {activeTab === "matches" && <PlayerMatches player={player} />}
                {activeTab === "stats" && <div className="p-10 text-center text-gray-500">Stats content coming soon...</div>}
                {activeTab === "transfers" && <div className="p-10 text-center text-gray-500">Transfers content coming soon...</div>}
                {activeTab === "profile" && <div className="p-10 text-center text-gray-500">Profile content coming soon...</div>}
            </div>
        </div>
    );
}
