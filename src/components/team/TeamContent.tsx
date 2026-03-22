'use client';

import { useState, useEffect } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { TeamHeader } from "./TeamHeader";
import { TeamTabs, TeamTab } from "./TeamTabs";
import { TeamOverview } from "./TeamOverview";
import { TeamSquad } from "./TeamSquad";
import { TeamFixtures } from "./TeamFixtures";
import { TeamStats } from "./TeamStats";
import { TeamTransfers } from "./TeamTransfers";
import { TeamHistory } from "./TeamHistory";
import { TeamPlayingStyle } from "./TeamPlayingStyle";
import { motion, AnimatePresence } from "framer-motion";

interface TeamContentProps {
    teamData: any;
    leagueId: string;
    teamColorMapping?: Record<number, any>;
    styleKpis?: any;
    allStyleKpis?: any;
}

export function TeamContent({ teamData, leagueId, teamColorMapping = {}, styleKpis, allStyleKpis }: TeamContentProps) {
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();

    const activeTab = (searchParams.get('tab') as TeamTab) || 'overview';

    const handleTabChange = (tab: TeamTab) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('tab', tab);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    };

    const teamColor = teamData.teamColors?.lightMode || teamData.teamColors?.darkMode || '#1a1a1a';

    const renderTabContent = () => {
        switch (activeTab) {
            case 'overview':
                return <TeamOverview team={teamData} leagueId={leagueId} teamColor={teamColor} />;
            case 'squad':
                return <TeamSquad team={teamData} leagueId={leagueId} teamColor={teamColor} />;
            case 'fixtures':
                return <TeamFixtures team={teamData} teamColor={teamColor} leagueId={leagueId} teamColorMapping={teamColorMapping} />;
            case 'stats':
                return <TeamStats team={teamData} teamColor={teamColor} />;
            case 'transfers':
                return <TeamTransfers team={teamData} teamColor={teamColor} leagueId={leagueId} />;
            case 'history':
                return <TeamHistory team={teamData} teamColor={teamColor} />;
            case 'style':
                return <TeamPlayingStyle team={teamData} teamColor={teamColor} leagueId={leagueId} styleKpis={styleKpis} allStyleKpis={allStyleKpis} />;
            default:
                return <TeamOverview team={teamData} leagueId={leagueId} teamColor={teamColor} />;
        }
    };

    return (
        <div className="space-y-6">
            <TeamHeader team={teamData} leagueId={leagueId} teamColor={teamColor} />
            <TeamTabs activeTab={activeTab} onTabChange={handleTabChange} teamColor={teamColor} />

            <AnimatePresence mode="wait">
                <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                >
                    {renderTabContent()}
                </motion.div>
            </AnimatePresence>
        </div>
    );
}
