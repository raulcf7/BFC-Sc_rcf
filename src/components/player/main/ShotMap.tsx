"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { SafeImage } from "@/components/common/SafeImage";

export interface Shot {
    id: number;
    eventType: 'Goal' | 'AttemptSaved' | 'Miss' | 'Post';
    shotType: 'Header' | 'RightFoot' | 'LeftFoot' | 'OtherBodyPart';
    situation: 'RegularPlay' | 'FromCorner' | 'FreeKick' | 'Penalty' | 'FastBreak' | 'SetPiece';
    x: number;
    y: number;
    expectedGoals: number;
    expectedGoalsOnTarget?: number;
    isOwnGoal: boolean;
    matchDate: string;
    homeTeamName: string;
    awayTeamName: string;
    homeScore: number;
    awayScore: number;
    homeTeamId: number;
    awayTeamId: number;
    playerId?: number;
    onGoalShot?: {
        x: number;
        y: number;
        zoomRatio?: number;
    };
    goalCrossedY?: number;
    goalCrossedZ?: number;
    playerName?: string;
    min?: number;
}

export interface ShotMapProps {
    variant?: 'default' | 'clean';
    shots?: Shot[];
    teamColor?: string;
    isGoalkeeper?: boolean;
}

export function ShotMap({ variant = 'default', shots = [], teamColor = '#000000', isGoalkeeper = false }: ShotMapProps) {
    const [manualSelectedId, setManualSelectedId] = useState<number | null>(null);
    const [activeFilters, setActiveFilters] = useState<string[]>([]);

    // Helper to convert hex to rgba
    const hexToRgba = (hex: string, alpha: number) => {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };

    // ... (rest of logic unchanged until rendering) ...

    // Derived Stats
    const stats = useMemo(() => {
        const totalShots = shots.length;
        const goals = shots.filter(s => s.eventType === 'Goal').length;
        const saves = shots.filter(s => s.eventType === 'AttemptSaved').length; // For GK
        const xG = shots.reduce((acc, curr) => acc + (curr.expectedGoals || 0), 0);
        const xGOT = shots.reduce((acc, curr) => acc + (curr.expectedGoalsOnTarget || 0), 0); // For GK
        const onTarget = shots.filter(s => s.eventType === 'Goal' || s.eventType === 'AttemptSaved').length;
        const onTargetPct = totalShots > 0 ? Math.round((onTarget / totalShots) * 100) : 0;
        const savePct = onTarget > 0 ? Math.round((saves / onTarget) * 100) : 0;

        return { totalShots, goals, saves, xG, xGOT, onTargetPct, savePct };
    }, [shots]);

    // Filter Logic
    const toggleFilter = (filter: string) => {
        setActiveFilters(prev =>
            prev.includes(filter) ? prev.filter(f => f !== filter) : [...prev, filter]
        );
    };

    const filteredShots = useMemo(() => {
        if (activeFilters.length === 0) return shots;

        // Define Categories
        const categories = {
            result: ['Goal', 'Post', 'Miss', 'AttemptSaved'],
            shotType: ['Header', 'RightFoot', 'LeftFoot'],
            situation: ['RegularPlay', 'FreeKick', 'Penalty', 'FastBreak', 'FromCorner', 'SetPiece'],
            zone: ['Shots Inside Box', 'Shots Outside Box']
        };

        const mapFilterToValue = (label: string): string => {
            // Mapping is now 1:1 for most, but kept for consistency if needed or for "Shots Inside Box"
            const map: Record<string, string> = {
                'Goal': 'Goal', 'Post': 'Post', 'Miss': 'Miss', 'AttemptSaved': 'AttemptSaved',
                'Header': 'Header', 'RightFoot': 'RightFoot', 'LeftFoot': 'LeftFoot',
                'RegularPlay': 'RegularPlay', 'FreeKick': 'FreeKick', 'Penalty': 'Penalty',
                'FastBreak': 'FastBreak', 'FromCorner': 'FromCorner', 'SetPiece': 'SetPiece'
            };
            return map[label] || label;
        };

        // Group active filters
        const activeGroups = {
            result: activeFilters.filter(f => categories.result.includes(f)).map(mapFilterToValue),
            shotType: activeFilters.filter(f => categories.shotType.includes(f)).map(mapFilterToValue),
            situation: activeFilters.filter(f => categories.situation.includes(f)).map(mapFilterToValue),
            zone: activeFilters.filter(f => categories.zone.includes(f))
        };

        return shots.filter(shot => {
            // Apply AND logic between groups. Within group, apply OR logic.

            // Result Check
            if (activeGroups.result.length > 0) {
                if (!activeGroups.result.includes(shot.eventType)) return false;
            }

            // ShotType Check
            if (activeGroups.shotType.length > 0) {
                if (!activeGroups.shotType.includes(shot.shotType)) return false;
            }

            // Situation Check
            if (activeGroups.situation.length > 0) {
                if (!activeGroups.situation.includes(shot.situation)) return false;
            }

            // Zone Check
            if (activeGroups.zone.length > 0) {
                const matchesZone = activeGroups.zone.some(z => {
                    // 105m pitch. Last 45m view. Box depth 16.5m.
                    // Box Line X = 105 - 16.5 = 88.5
                    if (z === 'Shots Inside Box') return shot.x >= 88.5;
                    if (z === 'Shots Outside Box') return shot.x < 88.5;
                    return false;
                });
                if (!matchesZone) return false;
            }

            // Coordinate Filter (Global Viewport)
            // Ensure we still respect the view constraint if hardcoded, though filteredShots usually just returns data.
            // Rendering loop handles the 'x < 60' check usually. 
            // But let's leave that to the render loop or include it here if we want counts to match view?
            // Let's keep data logic separate from view logic for now, but the previous code didn't filter by x here.

            return true;
        }).sort((a, b) => a.id - b.id); // Ensure sorted by ID (chronological)
    }, [shots, activeFilters]);

    // Derived Selection Logic
    const selectedShot = useMemo(() => {
        if (filteredShots.length === 0) return null;

        // Try to find the manually selected shot in the current filtered list
        if (manualSelectedId !== null) {
            const found = filteredShots.find(s => s.id === manualSelectedId);
            if (found) return found;
        }

        // Default to the last shot (most recent)
        return filteredShots[filteredShots.length - 1];
    }, [filteredShots, manualSelectedId]);

    // Navigation Handlers
    const handlePrev = () => {
        if (!selectedShot || filteredShots.length === 0) return;
        const index = filteredShots.findIndex(s => s.id === selectedShot.id);
        if (index > 0) {
            setManualSelectedId(filteredShots[index - 1].id);
        }
    };

    const handleNext = () => {
        if (!selectedShot || filteredShots.length === 0) return;
        const index = filteredShots.findIndex(s => s.id === selectedShot.id);
        if (index < filteredShots.length - 1) {
            setManualSelectedId(filteredShots[index + 1].id);
        }
    };

    // Filter Counts
    // Filter Counts
    // We want counts to reflect "Global potential" or "Relative to current"?
    // User asked for chaining. Usually counts show how many items match "If I add this filter".
    // So distinct counts should logic:
    // Count = Count of shots that match (Current Filters + This Filter)
    // BUT if This Filter is in an active group (e.g. Result), it effectively toggles it.
    // Simplifying: Just show global counts for now to avoid confusion, or contextual?
    // Let's stick to global counts for simplicity as per previous implementation, 
    // OR roughly what helps the user. 
    // Actually, usually you want to know "How many Left Foot goals are there?" 
    // so if "Goal" is selected, "Left Foot" count should be 1 (if only 1 goal is left foot).

    const getFilterCount = (filterLabel: string) => {
        // Create a temporary filter state with this label toggled (or just added if we want inclusive count)
        // Actually, efficiently:
        // Filter shots by ALL active categories EXCEPT the category of this label.
        // Then count how many match this label.

        // Quick map logic re-use? 
        // Let's just do a simplified check:
        // How many shots match (Current Context) AND (This specific Label)?
        // If "Goal" is active, and we ask for "Left Foot": Matches = Goal AND Left Foot.

        // Note: If "Left Foot" is ALREADY active, we might want to show what happens if we toggle? 
        // Standard is just showing content count.

        // Let's use the 'filteredShots' logic but we need to bypass the group check for the group this label belongs to.
        // Too complex for inline. 
        // Let's simple check: Count of shots where:
        // 1. It matches the label.
        // 2. It matches currently active constraints of OTHER attributes.

        const categories = {
            result: ['Goal', 'Post', 'Miss', 'AttemptSaved'],
            shotType: ['Header', 'RightFoot', 'LeftFoot'],
            situation: ['RegularPlay', 'FreeKick', 'Penalty', 'FastBreak', 'FromCorner', 'SetPiece'],
            zone: ['Shots Inside Box', 'Shots Outside Box']
        };

        const mapFilterToValue = (label: string): string => {
            const map: Record<string, string> = {
                'Goal': 'Goal', 'Post': 'Post', 'Miss': 'Miss', 'AttemptSaved': 'AttemptSaved',
                'Header': 'Header', 'RightFoot': 'RightFoot', 'LeftFoot': 'LeftFoot',
                'RegularPlay': 'RegularPlay', 'FreeKick': 'FreeKick', 'Penalty': 'Penalty',
                'FastBreak': 'FastBreak', 'FromCorner': 'FromCorner', 'SetPiece': 'SetPiece'
            };
            return map[label] || label;
        };

        // Identify Category of this label
        let labelCategory = '';
        if (categories.result.includes(filterLabel)) labelCategory = 'result';
        else if (categories.shotType.includes(filterLabel)) labelCategory = 'shotType';
        else if (categories.situation.includes(filterLabel)) labelCategory = 'situation';
        else if (categories.zone.includes(filterLabel)) labelCategory = 'zone';

        return shots.filter(shot => {
            // 1. Check if shot matches this specific label
            const mapped = mapFilterToValue(filterLabel);
            let matchesLabel = false;
            if (labelCategory === 'result') matchesLabel = shot.eventType === mapped;
            else if (labelCategory === 'shotType') matchesLabel = shot.shotType === mapped;
            else if (labelCategory === 'situation') matchesLabel = shot.situation === mapped;
            else if (labelCategory === 'zone') {
                if (filterLabel === 'Shots Inside Box') matchesLabel = shot.x >= 88.5;
                else matchesLabel = shot.x < 88.5;
            }

            if (!matchesLabel) return false;

            // 2. Check if shot matches OTHER active categories
            // Iterate restrictions
            // Result Group (if label is NOT result)
            if (labelCategory !== 'result') {
                const activeResults = activeFilters.filter(f => categories.result.includes(f)).map(mapFilterToValue);
                if (activeResults.length > 0 && !activeResults.includes(shot.eventType)) return false;
            }

            // ShotType Group (if label is NOT shotType)
            if (labelCategory !== 'shotType') {
                const activeTypes = activeFilters.filter(f => categories.shotType.includes(f)).map(mapFilterToValue);
                if (activeTypes.length > 0 && !activeTypes.includes(shot.shotType)) return false;
            }

            // Situation
            if (labelCategory !== 'situation') {
                const activeSit = activeFilters.filter(f => categories.situation.includes(f)).map(mapFilterToValue);
                if (activeSit.length > 0 && !activeSit.includes(shot.situation)) return false;
            }

            // Zone
            if (labelCategory !== 'zone') {
                const activeZones = activeFilters.filter(f => categories.zone.includes(f));
                if (activeZones.length > 0) {
                    const matchesZone = activeZones.some(z => {
                        if (z === 'Shots Inside Box') return shot.x >= 88.5;
                        if (z === 'Shots Outside Box') return shot.x < 88.5;
                        return false;
                    });
                    if (!matchesZone) return false;
                }
            }

            return true;
        }).length;
    };


    return (
        <div className={variant === 'default'
            ? "bg-white rounded-xl p-6 shadow-sm border border-gray-100 flex flex-col md:flex-row gap-8"
            : "flex flex-col md:flex-row gap-8 p-6"
        }>
            {/* Left Side: Pitch Visualization */}
            <div className="flex-1 min-w-[300px]">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        {variant === 'default' && <h3 className="font-bold text-lg text-gray-900">{isGoalkeeper ? 'Season Save Map' : 'Season Shot Map'}</h3>}
                        <p className="text-xs text-gray-500">
                            {isGoalkeeper ? 'Save Percentage: ' : 'On Target: '}
                            <span style={{ color: `hsl(${Math.min(Math.max((isGoalkeeper ? stats.savePct : stats.onTargetPct) / 100, 0), 1) * 120}, 70%, 45%)`, fontWeight: 'bold' }}>
                                {isGoalkeeper ? stats.savePct : stats.onTargetPct}%
                            </span>
                        </p>
                    </div>

                </div>

                <div className="w-full aspect-[3/2] relative bg-[#ffffff] border border-gray-200 rounded-xl overflow-hidden">
                    {/* SVG Pitch - Showing Last 45m of 105m Pitch */}
                    {/* SVG Coordinates Y: 0 (Midfield) -> 52.5 (Goal) */}
                    {/* Last 45m starts at 105 - 45 = 60. relative to midfield (52.5) -> 60 - 52.5 = 7.5 */}
                    {/* So ViewBox Y: 7.5 to 52.5. Height 45. */}
                    {/* ViewBox X: 0 to 68 */}
                    <svg width="100%" height="100%" viewBox="0 7.5 68 45" className="absolute inset-0 preserve-3d">
                        {/* Pitch Outline / Halfway Line */}
                        <path d="M 0 0 L 68 0" fill="none" stroke="#e5e7eb" strokeWidth="0.5" />
                        <circle cx="34" cy="0" r="9.15" fill="none" stroke="#e5e7eb" strokeWidth="0.5" />
                        <circle cx="34" cy="0" r="0.4" fill="#e5e7eb" />

                        {/* Penalty Box (16.5m deep, 40.3m wide) */}
                        {/* Top Y: 52.5 - 16.5 = 36 */}
                        {/* X: 13.85 to 54.15 */}
                        <path d="M 13.85 52.5 L 13.85 36 L 54.15 36 L 54.15 52.5" fill="none" stroke="#e5e7eb" strokeWidth="0.5" />

                        {/* Goal Box (5.5m deep, 18.32m wide) */}
                        {/* Top Y: 52.5 - 5.5 = 47 */}
                        {/* X: 24.84 to 43.16 */}
                        <path d="M 24.84 52.5 L 24.84 47 L 43.16 47 L 43.16 52.5" fill="none" stroke="#e5e7eb" strokeWidth="0.5" />

                        {/* Penalty Spot (11m from goal) */}
                        {/* Y: 52.5 - 11 = 41.5 */}
                        <circle cx="34" cy="41.5" r="0.4" fill="#e5e7eb" />

                        {/* Penalty Arc (Radius 9.15m from spot, clipped) */}
                        {/* Intersection with box line (y=36). dy = 5.5. dx = sqrt(9.15^2 - 5.5^2) = 7.31 */}
                        {/* Start X: 34 - 7.31 = 26.69. End X: 34 + 7.31 = 41.31 */}
                        <path d="M 26.69 36 A 9.15 9.15 0 0 1 41.31 36" fill="none" stroke="#e5e7eb" strokeWidth="0.5" />

                        {/* Goal Mouth (7.32m wide) */}
                        {/* X: 30.34 to 37.66 */}
                        <path d="M 30.34 52.8 L 37.66 52.8" stroke="#cbd5e1" strokeWidth="1" />

                        {/* Shot Trajectories */}
                        {filteredShots.map(shot => {
                            if (shot.x < 60) return null;
                            if (shot.goalCrossedY === undefined) return null;

                            const isSelected = selectedShot?.id === shot.id;
                            const isGoal = shot.eventType === 'Goal';

                            // Coordinate Transformation
                            // Pitch: X (0-105 Length), Y (0-68 Width)
                            // SVG: ViewBox 0 7.5 68 45. 
                            // SVG X = Pitch Y (0-68)
                            // SVG Y = Pitch X - 52.5 (105 -> 52.5, 60 -> 7.5)

                            const x1 = shot.y;
                            const y1 = shot.x - 52.5;
                            const x2 = shot.goalCrossedY;
                            const y2 = 52.5; // Goal Line in SVG Y

                            return (
                                <line
                                    key={`line-${shot.id}`}
                                    x1={x1} y1={y1}
                                    x2={x2} y2={y2}
                                    stroke={isSelected ? (isGoal ? '#16a34a' : teamColor) : '#94a3b8'}
                                    strokeWidth={isSelected ? 0.5 : 0.15}
                                    opacity={isSelected ? 1 : 0.2}
                                    strokeLinecap="round"
                                    className="transition-all duration-300"
                                />
                            );
                        })}
                    </svg>

                    {/* Render Shots */}
                    {filteredShots.map((shot) => {
                        // Coordinate Mapping (105x68)
                        // X: 0-105 (Length). Midfield ~52.5. Goal ~105.
                        // Y: 0-68 (Width). Left ~0. Right ~68.

                        // Filter out shots outside the last 45m (x < 60)
                        if (shot.x < 60) return null;

                        const isGoal = shot.eventType === 'Goal';
                        const isSaved = shot.eventType === 'AttemptSaved';
                        const isMiss = shot.eventType === 'Miss';
                        const isSelected = selectedShot?.id === shot.id;

                        // Calculate positions as percentages
                        // Left: shot.y / 68 (width)
                        // Bottom: (105 - shot.x) / 45 (length of view, 45m)
                        const leftPos = (shot.y / 68) * 100;
                        // Map x relative to 45m view. Goal (105) is bottom (0%). Start (60) is top (100%).
                        const bottomPos = ((105 - shot.x) / 45) * 100;

                        return (
                            <div
                                key={shot.id}
                                className={cn(
                                    "absolute cursor-pointer transition-transform hover:scale-125 flex items-center justify-center",
                                    isSelected ? "z-20 scale-125" : "z-10"
                                )}
                                style={{
                                    left: `${leftPos}%`,
                                    bottom: `${bottomPos}%`,
                                    transform: 'translate(-50%, 50%)' // Center the dot
                                }}
                                onClick={() => setManualSelectedId(shot.id)}
                            >
                                {isGoal ? (
                                    <div className={cn("relative w-4 h-4", isSelected && "drop-shadow-md")}>
                                        {/* Soccer Ball Icon */}
                                        <svg viewBox="0 0 24 24" fill="white" className="w-full h-full">
                                            <circle cx="12" cy="12" r="11" stroke="black" strokeWidth="2" />
                                            <path d="M12 2L15 8L21 9L17 14L18 20L12 17L6 20L7 14L3 9L9 8Z" fill="black" />
                                        </svg>
                                        {isSelected && <div className="absolute inset-0 rounded-full ring-2 ring-red-500 ring-offset-1"></div>}
                                    </div>
                                ) : (
                                    <div
                                        className={cn(
                                            "w-3 h-3 rounded-full border-2",
                                            isSelected && "ring-2 ring-red-500 ring-offset-1 scale-110",
                                            shot.eventType === 'Post' && "border-yellow-500 bg-yellow-50/20"
                                        )}
                                        style={!isGoal && shot.eventType !== 'Post' ? {
                                            backgroundColor: isSaved ? hexToRgba(teamColor, 0.6) : 'transparent',
                                            borderColor: isMiss ? hexToRgba(teamColor, 0.6) : teamColor,
                                        } : {}}
                                    />
                                )}


                            </div>
                        );
                    })}
                </div>

                {/* Legend / Stats */}
                <div className="flex justify-around mt-4 text-center">
                    <div>
                        <div className="font-bold text-gray-900 text-lg">{stats.totalShots}</div>
                        <div className="text-xs text-gray-500 font-medium">{isGoalkeeper ? 'Shots Faced' : 'Shots'}</div>
                    </div>
                    {isGoalkeeper ? (
                        <div>
                            <div className="font-bold text-gray-900 text-lg">{stats.goals}</div>
                            <div className="text-xs text-gray-500 font-medium">Goals</div>
                        </div>
                    ) : (
                        <div>
                            <div className="font-bold text-gray-900 text-lg">{stats.goals}</div>
                            <div className="text-xs text-gray-500 font-medium">Goals</div>
                        </div>
                    )}
                    <div>
                        <div className="font-bold text-gray-900 text-lg">{isGoalkeeper ? stats.xGOT.toFixed(2).replace('.', ',') : stats.xG.toFixed(2).replace('.', ',')}</div>
                        <div className="text-xs text-gray-500 font-medium">{isGoalkeeper ? 'xGOT Received' : 'xG'}</div>
                    </div>
                </div>

                {/* Goal Mouth Visualization - Moved here */}
                {selectedShot && (
                    <div className="flex flex-col items-center mt-6">
                        {/* Goal Container - White background for clean look */}
                        <div className="relative rounded-lg overflow-hidden flex items-center justify-center bg-white border border-gray-200 shadow-sm" style={{ width: '300px', height: '140px' }}>

                            {/* Perspective Net & Frame */}
                            <div className="absolute inset-0 flex items-center justify-center">
                                <svg width="280" height="120" viewBox="0 0 280 120" className="overflow-visible">
                                    <defs>
                                        <pattern id="netPattern" width="6" height="6" patternUnits="userSpaceOnUse">
                                            <path d="M 6 0 L 0 6" stroke="#e2e8f0" strokeWidth="0.5" />
                                            <path d="M 0 0 L 6 6" stroke="#e2e8f0" strokeWidth="0.5" />
                                        </pattern>
                                        <pattern id="netGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                                            <path d="M 10 0 L 0 0 M 0 0 L 0 10" fill="none" stroke="#e2e8f0" strokeWidth="0.5" />
                                        </pattern>
                                    </defs>

                                    {/* Netting (Back Layer) */}
                                    {/* Back Wall */}
                                    <path d="M 40 35 L 240 35 L 240 100 L 40 100 Z" fill="url(#netGrid)" />
                                    {/* Left Wall */}
                                    <path d="M 20 20 L 40 35 L 40 100 L 20 100 Z" fill="url(#netGrid)" />
                                    {/* Right Wall */}
                                    <path d="M 260 20 L 240 35 L 240 100 L 260 100 Z" fill="url(#netGrid)" />
                                    {/* Top Wall (Roof) */}
                                    <path d="M 20 20 L 260 20 L 240 35 L 40 35 Z" fill="url(#netGrid)" />

                                    {/* Back Structure Support Lines (Grey) */}
                                    <path d="M 40 100 L 40 35 L 240 35 L 240 100" fill="none" stroke="#cbd5e1" strokeWidth="2" />

                                    {/* Floor Support */}
                                    <path d="M 20 100 L 40 100" stroke="#cbd5e1" strokeWidth="2" />
                                    <path d="M 260 100 L 240 100" stroke="#cbd5e1" strokeWidth="2" />
                                </svg>
                            </div>

                            {/* Shots Layer */}
                            <div
                                className="absolute"
                                style={{
                                    left: '30px',
                                    top: '30px',
                                    width: '240px',
                                    height: '80px',
                                    zIndex: 10
                                }}
                            >
                                {/* Render All Filtered Shots on Goal */}
                                {filteredShots.map((shot) => {
                                    // ... Visibility & Filtering Logic ...
                                    const isSelectedPenalty = selectedShot?.situation === 'Penalty';

                                    if (isSelectedPenalty) {
                                        if (shot.situation !== 'Penalty') return null;
                                    } else {
                                        if (shot.id !== selectedShot?.id) return null;
                                    }

                                    if (!shot.onGoalShot && (!shot.goalCrossedY || !shot.goalCrossedZ)) return null;

                                    let left = 0;
                                    let top = 0;

                                    if (shot.goalCrossedY && shot.goalCrossedZ) {
                                        const goalWidth = 7.32;
                                        const minGoalY = 34 - (goalWidth / 2); // 30.34
                                        const relativeY = shot.goalCrossedY - minGoalY;
                                        left = 100 - ((relativeY / goalWidth) * 100);

                                        const goalHeight = 2.44;
                                        top = 100 - ((shot.goalCrossedZ / goalHeight) * 100);
                                    } else if (shot.onGoalShot) {
                                        if (!shot.goalCrossedY) return null;
                                    }

                                    const isSelected = selectedShot?.id === shot.id;
                                    const isGoal = shot.eventType === 'Goal';

                                    const isSaved = shot.eventType === 'AttemptSaved';
                                    const isMiss = shot.eventType === 'Miss';

                                    return (
                                        <div
                                            key={shot.id}
                                            className={cn(
                                                "absolute transition-transform hover:scale-125 hover:z-30 cursor-pointer flex items-center justify-center w-3 h-3",
                                                isSelected ? "z-20 scale-125" : "z-10 opacity-90"
                                            )}
                                            style={{
                                                left: `${left}%`,
                                                top: `${top}%`,
                                                transform: 'translate(-50%, -50%)',
                                            }}
                                            onClick={() => setManualSelectedId(shot.id)}
                                        >
                                            {isGoal ? (
                                                <div className="relative w-full h-full">
                                                    <svg viewBox="0 0 24 24" fill="white" className="w-full h-full drop-shadow-md">
                                                        <circle cx="12" cy="12" r="11" stroke="black" strokeWidth="2" />
                                                        <path d="M12 2L15 8L21 9L17 14L18 20L12 17L6 20L7 14L3 9L9 8Z" fill="black" />
                                                    </svg>
                                                    {isSelected && <div className="absolute inset-[-4px] rounded-full ring-2 ring-red-500"></div>}
                                                </div>
                                            ) : (
                                                <div
                                                    className={cn(
                                                        "w-2.5 h-2.5 rounded-full shadow-sm border box-content",
                                                        shot.eventType === 'Post' ? "bg-yellow-500 border-yellow-200" : "bg-white",
                                                        isSelected && "ring-2 ring-red-500 ring-offset-1 scale-110"
                                                    )}
                                                    style={!isGoal && shot.eventType !== 'Post' ? {
                                                        backgroundColor: isSaved ? hexToRgba(teamColor, 0.6) : 'transparent',
                                                        borderColor: isMiss ? hexToRgba(teamColor, 0.6) : teamColor,
                                                    } : {}}
                                                />
                                            )}
                                        </div>
                                    )
                                })}

                                {/* No Data Msg */}
                                {filteredShots.filter(s => s.goalCrossedY && s.goalCrossedZ).length === 0 && (
                                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-xs text-gray-400 font-medium">No goal data</div>
                                )}
                            </div>

                            {/* Front Posts Layer (Top Layer) - SVG */}
                            <div className="absolute pointer-events-none inset-0 flex items-center justify-center">
                                <svg width="280" height="120" viewBox="0 0 280 120" className="overflow-visible">
                                    {/* Front Frame: Grey Posts */}
                                    {/* Using '#94a3b8' (slate-400) */}
                                    <path
                                        d="M 20 100 L 20 20 L 260 20 L 260 100"
                                        fill="none"
                                        stroke="#94a3b8"
                                        strokeWidth="5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className="drop-shadow-lg"
                                    />
                                    {/* Ground Line Ref? */}
                                    <path d="M 15 100 L 265 100" stroke="#e2e8f0" strokeWidth="1" />
                                </svg>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Right Side: Filters & Details */}
            <div className="w-full md:w-5/12 space-y-6">

                {/* Details Panel - Changes based on selection */}
                {selectedShot ? (
                    <div className="space-y-4">
                        {/* Header with Nav */}
                        <div className="flex items-center justify-between">
                            <button
                                onClick={handlePrev}
                                disabled={!selectedShot || filteredShots.findIndex(s => s.id === selectedShot?.id) === 0}
                                className="w-8 h-8 rounded-full bg-gray-50 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
                                title="Previous"
                            >
                                <ChevronLeft size={18} className="text-gray-600" />
                            </button>

                            <div className="flex items-center gap-2">
                                <Link href={`/team/${selectedShot.homeTeamId}`} className="hover:opacity-80 transition-opacity">
                                    <SafeImage src={`https://images.fotmob.com/image_resources/logo/teamlogo/${selectedShot.homeTeamId}.png`} className="w-6 h-6 object-contain" fallbackSrc="/placeholder-team.png" />
                                </Link>
                                <span className="font-bold text-gray-900 text-sm">{selectedShot.homeScore} - {selectedShot.awayScore}</span>
                                <Link href={`/team/${selectedShot.awayTeamId}`} className="hover:opacity-80 transition-opacity">
                                    <SafeImage src={`https://images.fotmob.com/image_resources/logo/teamlogo/${selectedShot.awayTeamId}.png`} className="w-6 h-6 object-contain" fallbackSrc="/placeholder-team.png" />
                                </Link>
                            </div>

                            <button
                                onClick={handleNext}
                                disabled={!selectedShot || filteredShots.findIndex(s => s.id === selectedShot?.id) === filteredShots.length - 1}
                                className="w-8 h-8 rounded-full bg-gray-50 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
                                title="Next"
                            >
                                <ChevronRight size={18} className="text-gray-600" />
                            </button>
                        </div>

                        {/* Info Grid */}
                        <div className="grid grid-cols-[1fr_auto] gap-y-3 text-sm border-t border-b border-gray-100 py-4">
                            <div className="text-gray-500">Shot Type</div>
                            <div className="font-bold text-gray-900 text-right">{selectedShot.shotType}</div>

                            <div className="text-gray-500">Situation</div>
                            <div className="font-bold text-gray-900 text-right">{selectedShot.situation}</div>

                            <div className="text-gray-500">Result</div>
                            <div className={cn("font-bold text-right", selectedShot.eventType === 'Goal' ? (isGoalkeeper ? "text-red-600" : "text-green-600") : "text-gray-900")}>
                                {isGoalkeeper && selectedShot.eventType === 'AttemptSaved' ? 'Save' : (isGoalkeeper && selectedShot.eventType === 'Goal' ? 'Goal Conceded' : selectedShot.eventType)}
                            </div>

                            {isGoalkeeper && selectedShot.playerName && (
                                <>
                                    <div className="text-gray-500">Shooter</div>
                                    <div className="flex items-center justify-end gap-2 text-right">
                                        <div className="w-5 h-5 rounded-full overflow-hidden bg-gray-100 flex-shrink-0">
                                            <SafeImage
                                                src={`https://images.fotmob.com/image_resources/playerimages/${selectedShot.playerId}.png`}
                                                className="w-full h-full object-cover"
                                                fallbackSrc="/placeholder-player.png"
                                            />
                                        </div>
                                        <div className="font-bold text-gray-900">{selectedShot.playerName}</div>
                                    </div>
                                </>
                            )}
                            {selectedShot.min !== undefined && (
                                <>
                                    <div className="text-gray-500">Minute</div>
                                    <div className="font-bold text-gray-900 text-right">{selectedShot.min}&apos;</div>
                                </>
                            )}

                            {/* xG Row with xGOT */}
                            <div className="col-span-2 flex justify-center gap-6 mt-1">
                                <div className="text-center">
                                    <div
                                        className="font-bold"
                                        style={{ color: `hsl(${Math.min(Math.max(selectedShot.expectedGoals, 0), 1) * 120}, 70%, 45%)` }}
                                    >
                                        {selectedShot.expectedGoals.toFixed(2).replace('.', ',')}
                                    </div>
                                    <div className="text-xs text-gray-400">xG</div>
                                </div>
                                <div className="text-center">
                                    {selectedShot.expectedGoalsOnTarget ? (
                                        <>
                                            <div
                                                className="font-bold"
                                                style={{ color: `hsl(${Math.min(Math.max(selectedShot.expectedGoalsOnTarget, 0), 1) * 120}, 70%, 45%)` }}
                                            >
                                                {selectedShot.expectedGoalsOnTarget.toFixed(2).replace('.', ',')}
                                            </div>
                                            <div className="text-xs text-gray-400">xGOT</div>
                                        </>
                                    ) : (
                                        <>
                                            <div className="font-bold text-gray-900">-</div>
                                            <div className="text-xs text-gray-400">xGOT</div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="bg-gray-50 p-6 rounded-xl border border-gray-100 flex flex-col items-center justify-center text-gray-400 h-[280px]">
                        <div className="w-12 h-12 bg-white rounded-full mb-3 shadow-sm"></div>
                        <span className="text-sm italic">Select a shot to view details</span>
                    </div>
                )}

                {/* Filters */}
                <div>
                    <h4 className="font-bold text-sm text-gray-900 mb-3">Filters</h4>
                    <div className="flex flex-wrap gap-2">
                        {/* Common Filters */}
                        <FilterTag label="Goal" count={getFilterCount('Goal')} active={activeFilters.includes('Goal')} onClick={() => toggleFilter('Goal')} />
                        <FilterTag label="Regular Play" count={getFilterCount('RegularPlay')} active={activeFilters.includes('RegularPlay')} onClick={() => toggleFilter('RegularPlay')} />
                        <FilterTag label="Fast Break" count={getFilterCount('FastBreak')} active={activeFilters.includes('FastBreak')} onClick={() => toggleFilter('FastBreak')} />
                        <FilterTag label="Penalty" count={getFilterCount('Penalty')} active={activeFilters.includes('Penalty')} onClick={() => toggleFilter('Penalty')} />
                        <FilterTag label="From Corner" count={getFilterCount('FromCorner')} active={activeFilters.includes('FromCorner')} onClick={() => toggleFilter('FromCorner')} />
                        <FilterTag label="Free Kick" count={getFilterCount('FreeKick')} active={activeFilters.includes('FreeKick')} onClick={() => toggleFilter('FreeKick')} />

                        <div className="w-full h-px bg-gray-100 my-1"></div>

                        <FilterTag label="Right Foot" count={getFilterCount('RightFoot')} active={activeFilters.includes('RightFoot')} onClick={() => toggleFilter('RightFoot')} />
                        <FilterTag label="Left Foot" count={getFilterCount('LeftFoot')} active={activeFilters.includes('LeftFoot')} onClick={() => toggleFilter('LeftFoot')} />
                        <FilterTag label="Header" count={getFilterCount('Header')} active={activeFilters.includes('Header')} onClick={() => toggleFilter('Header')} />

                        <div className="w-full h-px bg-gray-100 my-1"></div>

                        <FilterTag label="Shots Inside Box" count={getFilterCount('Shots Inside Box')} active={activeFilters.includes('Shots Inside Box')} onClick={() => toggleFilter('Shots Inside Box')} />
                        <FilterTag label="Shots Outside Box" count={getFilterCount('Shots Outside Box')} active={activeFilters.includes('Shots Outside Box')} onClick={() => toggleFilter('Shots Outside Box')} />
                    </div>
                </div>

            </div>
        </div>
    );
}

function FilterTag({ label, count, active, onClick }: { label: string, count: number, active: boolean, onClick: () => void }) {
    if (count === 0) return null; // Hide empty filters? Or Keep them disabled?

    return (
        <button
            onClick={onClick}
            className={cn(
                "px-3 py-1.5 border rounded-full text-xs font-semibold transition-all shadow-sm",
                active
                    ? "bg-gray-900 text-white border-gray-900"
                    : "bg-white text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-50"
            )}
        >
            {label} <span className={cn("ml-1 font-normal opacity-80", active ? "text-gray-300" : "text-gray-500")}>{count}</span>
        </button>
    )
}
