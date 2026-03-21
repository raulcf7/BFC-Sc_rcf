'use client';

import { motion } from "framer-motion";
import { LayoutDashboard, Calendar, Users, BarChart3, Repeat, History } from "lucide-react";

export type TeamTab = 'overview' | 'fixtures' | 'squad' | 'stats' | 'transfers' | 'history' | 'style';

interface TeamTabsProps {
    activeTab: TeamTab;
    onTabChange: (tab: TeamTab) => void;
    teamColor: string;
}

export function TeamTabs({ activeTab, onTabChange, teamColor }: TeamTabsProps) {
    const tabs: { id: TeamTab; label: string }[] = [
        { id: 'overview', label: 'Overview' },
        { id: 'fixtures', label: 'Fixtures' },
        { id: 'squad', label: 'Squad' },
        { id: 'stats', label: 'Stats' },
        { id: 'style', label: 'Playing Style' },
        { id: 'transfers', label: 'Transfers' },
        { id: 'history', label: 'History' },
    ];

    return (
        <div className="flex gap-8 mb-6 border-b border-gray-100 overflow-x-auto no-scrollbar pt-2 px-1">
            {tabs.map((tab) => {
                const isActive = activeTab === tab.id;

                return (
                    <button
                        key={tab.id}
                        onClick={() => onTabChange(tab.id)}
                        className={`
                            pb-4 px-1 text-sm font-bold transition-all relative whitespace-nowrap
                            ${isActive ? 'text-gray-900 border-b-2' : 'text-gray-400 hover:text-gray-600'}
                        `}
                        style={{ borderBottomColor: isActive ? teamColor : 'transparent' }}
                    >
                        {tab.label}
                    </button>
                );
            })}
        </div>
    );
}
