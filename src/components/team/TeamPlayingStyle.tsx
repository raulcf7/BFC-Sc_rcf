'use client';

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import Link from "next/link";

// ─── Types ───────────────────────────────────────────────────────────
interface TeamKpis {
    matches_analyzed: number;
    direct_speed: number;
    passes_per_sequence: number;
    long_ball_pct: number;
    progressive_pass_pct: number;
    lateral_back_pct: number;
    ppda: number;
    defensive_height: number;
    high_recoveries: number;
    high_recoveries_to_shot: number;
    field_tilt: number;
    xg_per_shot: number;
    xt_total: number;
    attack_lanes: { far_left: number; left: number; center: number; right: number; far_right: number };
    deep_completions_cross_pct: number;
    deep_completions_open_play_pct: number;
    deep_completions_set_piece_pct: number;
}

interface StyleKpisData {
    league: string;
    season: string;
    teams: Record<string, TeamKpis>;
}

interface TeamPlayingStyleProps {
    team: any;
    teamColor: string;
    leagueId: string;
    styleKpis: StyleKpisData | null;
}

// ─── Radar Chart Config ──────────────────────────────────────────────
const RADAR_AXES = [
    { key: 'passes_per_sequence', label: 'Pases/Seq', inverse: false },
    { key: 'progressive_pass_pct', label: 'Prog. Pass %', inverse: false },
    { key: 'direct_speed', label: 'Direct Speed', inverse: false },
    { key: 'field_tilt', label: 'Field Tilt', inverse: false },
    { key: 'xt_total', label: 'xT Total', inverse: false },
    { key: 'xg_per_shot', label: 'xG/Shot', inverse: false },
    { key: 'high_recoveries', label: 'High Rec.', inverse: false },
    { key: 'ppda', label: 'Pressing (PPDA)', inverse: true },
] as const;

// ─── Helpers ─────────────────────────────────────────────────────────

function normalizeTeamName(name: string): string {
    return name
        .toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove accents
        .replace(/\b(fc|cf|ud|cd|rc|afc|deportivo|club|united|city|real|sporting)\b/g, '') // remove common words
        .replace(/[^a-z0-9]/g, '');
}

function findMatchingTeamKey(targetName: string, availableKeys: string[]): string | null {
    if (availableKeys.includes(targetName)) return targetName;
    
    const targetLower = targetName.toLowerCase();
    const exactCaseInsensitive = availableKeys.find(k => k.toLowerCase() === targetLower);
    if (exactCaseInsensitive) return exactCaseInsensitive;

    const targetNorm = normalizeTeamName(targetName);
    
    for (const key of availableKeys) {
        if (targetNorm === normalizeTeamName(key)) return key;
    }
    
    // Partial Match
    for (const key of availableKeys) {
        const keyNorm = normalizeTeamName(key);
        if (keyNorm.length > 4 && targetNorm.includes(keyNorm)) return key;
        if (targetNorm.length > 4 && keyNorm.includes(targetNorm)) return key;
    }
    return null;
}

function normalizeValue(value: number, allValues: number[], inverse: boolean): number {
    const min = Math.min(...allValues);
    const max = Math.max(...allValues);
    if (max === min) return 50;
    let norm = ((value - min) / (max - min)) * 100;
    if (inverse) norm = 100 - norm;
    return Math.max(5, Math.min(95, norm));
}

function getPercentile(value: number, allValues: number[], inverse: boolean): number {
    const sorted = [...allValues].sort((a, b) => inverse ? b - a : a - b);
    const rank = sorted.indexOf(value);
    return Math.round(((rank + 1) / sorted.length) * 100);
}

function euclideanDistance(a: number[], b: number[]): number {
    return Math.sqrt(a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0));
}

// ─── SVG Radar Chart ─────────────────────────────────────────────────

function RadarChart({ 
    teamValues, 
    leagueAvgValues, 
    compareValues,
    teamColor, 
    compareColor,
    size = 280 
}: {
    teamValues: number[];
    leagueAvgValues: number[];
    compareValues?: number[];
    teamColor: string;
    compareColor?: string;
    size?: number;
}) {
    const cx = size / 2;
    const cy = size / 2;
    const radius = size * 0.38;
    const n = RADAR_AXES.length;

    const getPoint = (index: number, value: number) => {
        const angle = (Math.PI * 2 * index) / n - Math.PI / 2;
        const r = (value / 100) * radius;
        return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
    };

    const makePolygon = (values: number[]) =>
        values.map((v, i) => getPoint(i, v)).map(p => `${p.x},${p.y}`).join(' ');

    const rings = [20, 40, 60, 80, 100];

    return (
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="mx-auto">
            {/* Background rings */}
            {rings.map(r => (
                <polygon
                    key={r}
                    points={Array.from({ length: n }, (_, i) => getPoint(i, r))
                        .map(p => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke="#e5e7eb"
                    strokeWidth={r === 100 ? 1.5 : 0.5}
                    strokeDasharray={r === 100 ? "none" : "2,2"}
                />
            ))}

            {/* Axis lines */}
            {RADAR_AXES.map((_, i) => {
                const p = getPoint(i, 100);
                return <line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="#e5e7eb" strokeWidth={0.5} />;
            })}

            {/* League average polygon */}
            <polygon
                points={makePolygon(leagueAvgValues)}
                fill="rgba(156,163,175,0.12)"
                stroke="#9ca3af"
                strokeWidth={1.5}
                strokeDasharray="4,3"
            />

            {/* Compare polygon */}
            {compareValues && (
                <polygon
                    points={makePolygon(compareValues)}
                    fill={`${compareColor || '#6366f1'}15`}
                    stroke={compareColor || '#6366f1'}
                    strokeWidth={2}
                    strokeDasharray="6,3"
                />
            )}

            {/* Team polygon */}
            <polygon
                points={makePolygon(teamValues)}
                fill={`${teamColor}20`}
                stroke={teamColor}
                strokeWidth={2.5}
            />

            {/* Team data points */}
            {teamValues.map((v, i) => {
                const p = getPoint(i, v);
                return (
                    <circle
                        key={i}
                        cx={p.x}
                        cy={p.y}
                        r={3.5}
                        fill={teamColor}
                        stroke="white"
                        strokeWidth={2}
                    />
                );
            })}

            {/* Labels */}
            {RADAR_AXES.map((axis, i) => {
                const p = getPoint(i, 118);
                return (
                    <text
                        key={i}
                        x={p.x}
                        y={p.y}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="fill-gray-500 font-bold"
                        style={{ fontSize: '9px' }}
                    >
                        {axis.label}
                    </text>
                );
            })}
        </svg>
    );
}

// ─── Attack Lanes Visualization ──────────────────────────────────────

function AttackLanes({ lanes, teamColor }: { lanes: TeamKpis['attack_lanes']; teamColor: string }) {
    const laneData = [
        { key: 'far_left', label: 'FL', pct: lanes.far_left },
        { key: 'left', label: 'L', pct: lanes.left },
        { key: 'center', label: 'C', pct: lanes.center },
        { key: 'right', label: 'R', pct: lanes.right },
        { key: 'far_right', label: 'FR', pct: lanes.far_right },
    ];
    const maxPct = Math.max(...laneData.map(l => l.pct), 1);

    return (
        <div className="flex items-end justify-between gap-2 h-24 px-4">
            {laneData.map(lane => {
                const height = Math.max((lane.pct / maxPct) * 100, 8);
                const opacity = 0.3 + (lane.pct / maxPct) * 0.7;
                return (
                    <div key={lane.key} className="flex-1 flex flex-col items-center gap-1.5">
                        <span className="text-[10px] font-black text-gray-900">{lane.pct.toFixed(0)}%</span>
                        <div
                            className="w-full rounded-t-lg transition-all duration-500"
                            style={{
                                height: `${height}%`,
                                backgroundColor: teamColor,
                                opacity,
                            }}
                        />
                        <span className="text-[9px] font-bold text-gray-400">{lane.label}</span>
                    </div>
                );
            })}
        </div>
    );
}

// ─── KPI Card ────────────────────────────────────────────────────────

function KpiCard({ label, value, unit, percentile, teamColor, description }: {
    label: string;
    value: string;
    unit?: string;
    percentile: number;
    teamColor: string;
    description: string;
}) {
    return (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start mb-2">
                <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">{label}</span>
                <span
                    className="text-[10px] font-black px-2 py-0.5 rounded-full text-white"
                    style={{ backgroundColor: percentile >= 75 ? '#22c55e' : percentile >= 50 ? '#f59e0b' : percentile >= 25 ? '#f97316' : '#ef4444' }}
                >
                    P{percentile}
                </span>
            </div>
            <div className="flex items-baseline gap-1 mb-2">
                <span className="text-2xl font-black text-gray-900">{value}</span>
                {unit && <span className="text-xs font-bold text-gray-400">{unit}</span>}
            </div>
            <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden mb-2">
                <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${percentile}%`, backgroundColor: teamColor }}
                />
            </div>
            <p className="text-[10px] text-gray-400 leading-tight">{description}</p>
        </div>
    );
}

// ─── Main Component ──────────────────────────────────────────────────

export function TeamPlayingStyle({ team, teamColor, leagueId, styleKpis }: TeamPlayingStyleProps) {
    const [compareTeam, setCompareTeam] = useState<string>('');
    const teamName = team.details.name;

    // Compute all derived data
    const { teamData, leagueAvg, allTeams, normalizedTeam, normalizedAvg, normalizedCompare, similarTeams, percentiles, activeTeamKey } = useMemo(() => {
        if (!styleKpis?.teams) return { teamData: null, leagueAvg: null, allTeams: [], normalizedTeam: [], normalizedAvg: [], normalizedCompare: undefined, similarTeams: [], percentiles: {} as any, activeTeamKey: null };

        const teams = styleKpis.teams;
        const teamNames = Object.keys(teams);
        const matchKey = findMatchingTeamKey(teamName, teamNames);
        if (!matchKey) return { teamData: null, leagueAvg: null, allTeams: teamNames, normalizedTeam: [], normalizedAvg: [], normalizedCompare: undefined, similarTeams: [], percentiles: {} as any, activeTeamKey: null };

        const td = teams[matchKey];

        // League average
        const avg: any = {};
        const kpiKeys = ['direct_speed', 'passes_per_sequence', 'long_ball_pct', 'progressive_pass_pct', 'ppda', 'defensive_height', 'high_recoveries', 'field_tilt', 'xg_per_shot', 'xt_total'];
        for (const key of kpiKeys) {
            const vals = teamNames.map(t => (teams[t] as any)[key] || 0);
            avg[key] = vals.reduce((a: number, b: number) => a + b, 0) / vals.length;
        }

        // Normalize for radar
        const normalized = RADAR_AXES.map(axis => {
            const allVals = teamNames.map(t => (teams[t] as any)[axis.key] || 0);
            return normalizeValue((td as any)[axis.key] || 0, allVals, axis.inverse);
        });

        const normalizedA = RADAR_AXES.map(axis => {
            const allVals = teamNames.map(t => (teams[t] as any)[axis.key] || 0);
            return normalizeValue(avg[axis.key] || 0, allVals, axis.inverse);
        });

        // Compare team
        let normC: number[] | undefined;
        if (compareTeam && teams[compareTeam]) {
            normC = RADAR_AXES.map(axis => {
                const allVals = teamNames.map(t => (teams[t] as any)[axis.key] || 0);
                return normalizeValue((teams[compareTeam] as any)[axis.key] || 0, allVals, axis.inverse);
            });
        }

        // Percentiles
        const pcts: any = {};
        for (const key of kpiKeys) {
            const allVals = teamNames.map(t => (teams[t] as any)[key] || 0);
            const inverse = key === 'ppda' || key === 'long_ball_pct';
            pcts[key] = getPercentile((td as any)[key] || 0, allVals, inverse);
        }

        // Similar teams (euclidean distance on normalized radar values)
        const similar = teamNames
            .filter(t => t !== matchKey)
            .map(t => {
                const tNorm = RADAR_AXES.map(axis => {
                    const allVals = teamNames.map(tn => (teams[tn] as any)[axis.key] || 0);
                    return normalizeValue((teams[t] as any)[axis.key] || 0, allVals, axis.inverse);
                });
                const dist = euclideanDistance(normalized, tNorm);
                const similarity = Math.max(0, Math.round(100 - dist * 0.7));
                return { name: t, distance: dist, similarity, kpis: teams[t] };
            })
            .sort((a, b) => a.distance - b.distance)
            .slice(0, 3);

        return {
            teamData: td,
            leagueAvg: avg,
            allTeams: teamNames,
            normalizedTeam: normalized,
            normalizedAvg: normalizedA,
            normalizedCompare: normC,
            similarTeams: similar,
            percentiles: pcts,
            activeTeamKey: matchKey,
        };
    }, [styleKpis, teamName, compareTeam]);

    if (!styleKpis || !teamData) {
        return (
            <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                    <span className="text-2xl">📊</span>
                </div>
                <h3 className="text-gray-900 font-bold">Playing Style data not available</h3>
                <p className="text-gray-500 text-sm mt-1">No eventing data has been processed for this team yet.</p>
            </div>
        );
    }

    const compareTeamColor = '#6366f1';

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column */}
                <div className="lg:col-span-8 space-y-6">

                    {/* Radar Chart Card */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                        <div className="flex justify-between items-center mb-4">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900">Playing Style Profile</h3>
                                <p className="text-[10px] font-bold text-gray-400 mt-0.5">
                                    Based on {teamData.matches_analyzed} matches · {styleKpis.season}
                                </p>
                            </div>
                            <div className="flex items-center gap-4 text-[10px] font-bold">
                                <div className="flex items-center gap-1.5">
                                    <span className="w-3 h-0.5 rounded-full" style={{ backgroundColor: teamColor }} />
                                    <span className="text-gray-500">{teamName}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <span className="w-3 h-0.5 rounded-full bg-gray-400" style={{ borderTop: '1px dashed #9ca3af' }} />
                                    <span className="text-gray-400">League Avg</span>
                                </div>
                                {compareTeam && (
                                    <div className="flex items-center gap-1.5">
                                        <span className="w-3 h-0.5 rounded-full" style={{ backgroundColor: compareTeamColor }} />
                                        <span className="text-gray-500">{compareTeam}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <RadarChart
                            teamValues={normalizedTeam}
                            leagueAvgValues={normalizedAvg}
                            compareValues={normalizedCompare}
                            teamColor={teamColor}
                            compareColor={compareTeamColor}
                        />
                    </div>

                    {/* KPI Detail Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <KpiCard label="PPDA" value={teamData.ppda.toFixed(1)} percentile={percentiles.ppda} teamColor={teamColor} description="Presión alta: valor bajo = más presión" />
                        <KpiCard label="Field Tilt" value={teamData.field_tilt.toFixed(1)} unit="%" percentile={percentiles.field_tilt} teamColor={teamColor} description="Dominio territorial en último tercio" />
                        <KpiCard label="xG/Shot" value={teamData.xg_per_shot.toFixed(3)} percentile={percentiles.xg_per_shot} teamColor={teamColor} description="Calidad media de las ocasiones" />
                        <KpiCard label="xT Total" value={teamData.xt_total.toFixed(1)} percentile={percentiles.xt_total} teamColor={teamColor} description="Amenaza creativa por partido" />
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <KpiCard label="Direct Speed" value={teamData.direct_speed.toFixed(2)} unit="m/s" percentile={percentiles.direct_speed} teamColor={teamColor} description="Velocidad de progresión por secuencia" />
                        <KpiCard label="Pases/Seq" value={teamData.passes_per_sequence.toFixed(1)} percentile={percentiles.passes_per_sequence} teamColor={teamColor} description="Media de pases antes de perder/rematar" />
                        <KpiCard label="Prog. Pass" value={teamData.progressive_pass_pct.toFixed(1)} unit="%" percentile={percentiles.progressive_pass_pct} teamColor={teamColor} description="Pases que avanzan ≥25m hacia portería" />
                        <KpiCard label="Def. Height" value={teamData.defensive_height.toFixed(1)} percentile={percentiles.defensive_height} teamColor={teamColor} description="Altura media de acciones defensivas" />
                    </div>

                    {/* Attack Lanes + Deep Completions */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900 mb-1">Attack Lanes</h3>
                            <p className="text-[10px] font-bold text-gray-400 mb-4">Pases que entran al último tercio por carril</p>
                            <AttackLanes lanes={teamData.attack_lanes} teamColor={teamColor} />
                        </div>

                        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900 mb-1">Deep Completions</h3>
                            <p className="text-[10px] font-bold text-gray-400 mb-4">Vías de entrada al área rival</p>
                            <div className="space-y-3 mt-4">
                                {[
                                    { label: 'Open Play', value: teamData.deep_completions_open_play_pct, color: teamColor },
                                    { label: 'Crosses', value: teamData.deep_completions_cross_pct, color: '#f59e0b' },
                                    { label: 'Set Pieces', value: teamData.deep_completions_set_piece_pct, color: '#8b5cf6' },
                                ].map(item => (
                                    <div key={item.label}>
                                        <div className="flex justify-between mb-1">
                                            <span className="text-xs font-bold text-gray-700">{item.label}</span>
                                            <span className="text-xs font-black text-gray-900">{item.value.toFixed(1)}%</span>
                                        </div>
                                        <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                                            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${item.value}%`, backgroundColor: item.color }} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column - Sidebar */}
                <div className="lg:col-span-4 space-y-6">

                    {/* Quick Compare */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                        <h3 className="text-sm font-bold text-gray-900 mb-4">Compare With</h3>
                        <select
                            value={compareTeam}
                            onChange={(e) => setCompareTeam(e.target.value)}
                            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-1 transition-all"
                            style={{ focusRingColor: teamColor } as any}
                        >
                            <option value="">Select a team...</option>
                            {allTeams.filter(t => t !== activeTeamKey).sort().map(t => (
                                <option key={t} value={t}>{t}</option>
                            ))}
                        </select>

                        {compareTeam && styleKpis.teams[compareTeam] && (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="mt-4 space-y-3"
                            >
                                <div className="grid grid-cols-2 gap-3">
                                    {[
                                        { label: 'PPDA', key: 'ppda', fmt: (v: number) => v.toFixed(1) },
                                        { label: 'Field Tilt', key: 'field_tilt', fmt: (v: number) => v.toFixed(1) + '%' },
                                        { label: 'xG/Shot', key: 'xg_per_shot', fmt: (v: number) => v.toFixed(3) },
                                        { label: 'xT', key: 'xt_total', fmt: (v: number) => v.toFixed(1) },
                                    ].map(stat => {
                                        const myVal = (teamData as any)[stat.key];
                                        const theirVal = (styleKpis.teams[compareTeam] as any)[stat.key];
                                        return (
                                            <div key={stat.key} className="bg-gray-50 rounded-xl p-3">
                                                <span className="text-[9px] font-bold text-gray-400 uppercase">{stat.label}</span>
                                                <div className="flex justify-between items-baseline mt-1">
                                                    <span className="text-sm font-black" style={{ color: teamColor }}>{stat.fmt(myVal)}</span>
                                                    <span className="text-[10px] font-bold text-gray-400">vs</span>
                                                    <span className="text-sm font-black" style={{ color: compareTeamColor }}>{stat.fmt(theirVal)}</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </motion.div>
                        )}
                    </div>

                    {/* Similar Teams */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                        <h3 className="text-sm font-bold text-gray-900 mb-1">Similar Playing Style</h3>
                        <p className="text-[10px] font-bold text-gray-400 mb-4">Top 3 teams with closest KPI profile</p>

                        <div className="space-y-4">
                            {similarTeams.map((sim, idx) => (
                                <Link href={`/team/${sim.name}?league=${leagueId}&tab=style`} key={sim.name}>
                                    <div className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer group">
                                        <div className="flex items-center justify-center w-7 h-7 rounded-full bg-gray-100 text-xs font-black text-gray-500">
                                            {idx + 1}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <span className="text-sm font-bold text-gray-900 group-hover:text-gray-600 transition-colors truncate block">
                                                {sim.name}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="h-1.5 w-16 bg-gray-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full rounded-full transition-all duration-700"
                                                    style={{ width: `${sim.similarity}%`, backgroundColor: teamColor }}
                                                />
                                            </div>
                                            <span className="text-xs font-black text-gray-500">{sim.similarity}%</span>
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* Gegenpressing Box */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                        <h3 className="text-sm font-bold text-gray-900 mb-1">Gegenpressing</h3>
                        <p className="text-[10px] font-bold text-gray-400 mb-4">Recuperaciones altas y transiciones</p>
                        <div className="flex items-center justify-between">
                            <div className="text-center">
                                <div className="text-3xl font-black text-gray-900">{teamData.high_recoveries.toFixed(1)}</div>
                                <div className="text-[10px] font-bold text-gray-400 mt-1">High Rec./match</div>
                            </div>
                            <div className="w-px h-12 bg-gray-100" />
                            <div className="text-center">
                                <div className="text-3xl font-black" style={{ color: teamColor }}>{teamData.high_recoveries_to_shot.toFixed(1)}</div>
                                <div className="text-[10px] font-bold text-gray-400 mt-1">→ Shots within 15s</div>
                            </div>
                        </div>
                        <div className="mt-3 text-[10px] text-gray-400 leading-relaxed">
                            {teamData.high_recoveries_to_shot > 2
                                ? '🔥 Elite pressing team — frequently creates chances from high recoveries'
                                : teamData.high_recoveries_to_shot > 1
                                    ? '⚡ Active pressing — converts some high recoveries into shots'
                                    : '🛡️ Prefers to recover in own half or doesn\'t counter-press aggressively'}
                        </div>
                    </div>

                    {/* Pass Tendency */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                        <h3 className="text-sm font-bold text-gray-900 mb-4">Pass Tendency</h3>
                        <div className="space-y-3">
                            {[
                                { label: 'Lateral / Back', value: teamData.lateral_back_pct, color: '#94a3b8' },
                                { label: 'Long Balls', value: teamData.long_ball_pct, color: '#f97316' },
                                { label: 'Progressive', value: teamData.progressive_pass_pct, color: teamColor },
                            ].map(item => (
                                <div key={item.label}>
                                    <div className="flex justify-between mb-1">
                                        <span className="text-xs font-bold text-gray-700">{item.label}</span>
                                        <span className="text-xs font-black text-gray-900">{item.value.toFixed(1)}%</span>
                                    </div>
                                    <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                                        <div className="h-full rounded-full" style={{ width: `${item.value}%`, backgroundColor: item.color }} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
