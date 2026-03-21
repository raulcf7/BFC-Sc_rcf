"use client";

import { useState } from "react";
import { MatchList, Match } from "./MatchList";
import { ShotMap, Shot } from "./ShotMap";
import { List, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

interface MatchStatsTabsProps {
    matches: Match[];
    shots?: Shot[];
    teamColor: string;
    isGoalkeeper?: boolean;
    isCoach?: boolean;
}

export function MatchStatsTabs({ matches, shots = [], teamColor, isGoalkeeper = false, isCoach = false }: MatchStatsTabsProps) {
    const [activeTab, setActiveTab] = useState<"matches" | "shotmap">("matches");

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-6">
            <div className="flex border-b border-gray-100 bg-white">
                <button
                    onClick={() => setActiveTab("matches")}
                    className={cn(
                        "flex-1 py-4 text-sm font-bold flex items-center justify-center gap-2 transition-colors relative",
                        activeTab === "matches" ? "text-gray-900" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                    )}
                    style={{ color: activeTab === "matches" ? teamColor : undefined }}
                >
                    <List size={16} />
                    Match stats
                    {activeTab === "matches" && (
                        <motion.div
                            layoutId="activeTab"
                            className="absolute bottom-0 left-0 right-0 h-0.5"
                            style={{ backgroundColor: teamColor }}
                        />
                    )}
                </button>

                {!isCoach && (
                    <>
                        <div className="w-px bg-gray-100" />
                        <button
                            onClick={() => setActiveTab("shotmap")}
                            className={cn(
                                "flex-1 py-4 text-sm font-bold flex items-center justify-center gap-2 transition-colors relative",
                                activeTab === "shotmap" ? "text-gray-900" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                            )}
                            style={{ color: activeTab === "shotmap" ? teamColor : undefined }}
                        >
                            <Target size={16} />
                            {isGoalkeeper ? "Save map" : "Shot map"}
                            {activeTab === "shotmap" && (
                                <motion.div
                                    layoutId="activeTab"
                                    className="absolute bottom-0 left-0 right-0 h-0.5"
                                    style={{ backgroundColor: teamColor }}
                                />
                            )}
                        </button>
                    </>
                )}
            </div>

            <div className="relative bg-white" style={{ minHeight: "500px" }}>
                <AnimatePresence mode="wait">
                    {activeTab === "matches" ? (
                        <motion.div
                            key="matches"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            transition={{ duration: 0.2 }}
                        >
                            <MatchList matches={matches} variant="clean" teamColor={teamColor} isCoach={isCoach} />
                        </motion.div>
                    ) : (
                        <motion.div
                            key="shotmap"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.2 }}
                        >
                            <ShotMap variant="clean" shots={shots} teamColor={teamColor} isGoalkeeper={isGoalkeeper} />
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}
