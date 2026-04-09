'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/set-state-in-effect */

import { useState, useMemo, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { normalizeTeamName } from '@/lib/utils';
import { LEAGUES } from '@/constants/leagues';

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

interface TeamKpiMetadata {
    entity_uid?: string;
    team_uid?: string;
    league_uid?: string | null;
    league_id?: string | null;
    league_name?: string;
    team_id?: number | null;
    team_name?: string;
    display_name?: string;
    canonical_name?: string;
    provider_team_name?: string;
    provider_name?: string;
    _league?: string;
    _id?: number | null;
    _entity_uid?: string | null;
}

type TeamKpiEntry = TeamKpis & TeamKpiMetadata;

interface StyleKpisData {
    league: string;
    season: string;
    league_uid?: string | null;
    league_id?: string | null;
    league_name?: string;
    entity_dictionary_ready?: boolean;
    entity_resolution_mode?: 'dictionary' | 'fallback';
    teams: Record<string, TeamKpiEntry>;
}

interface AllStyleKpisData {
    entity_dictionary_ready?: boolean;
    entity_resolution_mode?: 'dictionary' | 'fallback';
    teams: Record<string, TeamKpiEntry>;
}

interface TeamPlayingStyleProps {
    team: any;
    teamColor: string;
    leagueId: string;
    styleKpis: StyleKpisData | null;
    allStyleKpis?: AllStyleKpisData | null;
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

// normalizeTeamName moved to utils

function findMatchingTeamKey(targetName: string, availableKeys: string[]): string | null {
    if (!targetName) return null;

    // 1. Exact case-sensitive match
    if (availableKeys.includes(targetName)) return targetName;
    
    // 2. Exact case-insensitive match
    const targetLower = targetName.toLowerCase();
    const exactCaseInsensitive = availableKeys.find(k => k.toLowerCase() === targetLower);
    if (exactCaseInsensitive) return exactCaseInsensitive;

    const targetNorm = normalizeTeamName(targetName);
    const normalizedKeys = availableKeys.map(k => ({ key: k, norm: normalizeTeamName(k) }));

    // 3. Exact normalized match (e.g. "Atletico Madrid" === "Atlético de Madrid")
    const exactNorm = normalizedKeys.filter(k => k.norm === targetNorm);
    if (exactNorm.length === 1) return exactNorm[0].key;
    
    // 4. Starts With match (e.g. "PAOK Thessaloniki" starts with "PAOK", "PSV Eindhoven" starts with "PSV")
    const startsWithKey = normalizedKeys.filter(k => 
        (k.norm.length >= 2 && targetNorm.startsWith(k.norm)) || 
        (targetNorm.length >= 2 && k.norm.startsWith(targetNorm))
    );
    if (startsWithKey.length === 1) return startsWithKey[0].key;

    // 5. Contained match (Fallback) - Only use if it yields a unique match to avoid "Madrid" matching both Real and Atletico
    const containedKeys = normalizedKeys.filter(k => 
        (k.norm.length > 3 && targetNorm.includes(k.norm)) || 
        (targetNorm.length > 3 && k.norm.includes(targetNorm))
    );
    if (containedKeys.length === 1) {
        return containedKeys[0].key;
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

// All 20 KPI dimensions for similarity (excl. matches_analyzed)
const ALL_KPI_KEYS = [
    'direct_speed', 'passes_per_sequence', 'long_ball_pct', 'progressive_pass_pct',
    'lateral_back_pct', 'ppda', 'defensive_height', 'high_recoveries',
    'high_recoveries_to_shot', 'field_tilt', 'xg_per_shot', 'xt_total',
    'deep_completions_cross_pct', 'deep_completions_open_play_pct', 'deep_completions_set_piece_pct',
] as const;

const LANE_KEYS = ['far_left', 'left', 'center', 'right', 'far_right'] as const;

const INVERSE_KPIS = new Set(['ppda', 'long_ball_pct']);

function getSimilarityColor(similarity: number): string {
    if (similarity >= 80) return '#3b82f6';
    if (similarity >= 70) return '#22c55e';
    if (similarity >= 60) return '#f97316';
    return '#ef4444';
}

const leagueLogoMap = new Map(LEAGUES.map(l => [l.name.replace(/\s+/g, ' ').trim(), l.fotmobId]));

function getLocalRemoteLeagueLogo(name: string) {
    const cleanName = name.replace(/\s+/g, ' ').trim();
    const fotmobId = leagueLogoMap.get(cleanName);
    return fotmobId ? `https://images.fotmob.com/image_resources/logo/leaguelogo/${fotmobId}.png` : null;
}

function teamToVector(kpis: any): number[] {
    const scalars = ALL_KPI_KEYS.map(k => (kpis as any)[k] || 0);
    const lanes = LANE_KEYS.map(k => kpis?.attack_lanes?.[k] || 0);
    return [...scalars, ...lanes];
}

function getEntryDisplayName(key: string, entry: TeamKpiEntry): string {
    return entry.display_name || entry.team_name || entry.provider_team_name || key.split('|||')[0] || key;
}

function getEntryLeagueName(entry: TeamKpiEntry, fallback = ''): string {
    return entry._league || entry.league_name || fallback;
}

function getEntryId(entry: TeamKpiEntry): number | null {
    return entry._id ?? entry.team_id ?? null;
}

function getEntryEntityUid(key: string, entry: TeamKpiEntry): string {
    return entry._entity_uid || entry.entity_uid || key;
}

function toLegacyLeaguePayload(styleKpis: StyleKpisData | null): StyleKpisData | null {
    if (!styleKpis?.teams) return styleKpis;

    const fallbackLeagueName = styleKpis.league_name || styleKpis.league;
    const teams = Object.entries(styleKpis.teams).reduce<Record<string, TeamKpiEntry>>((accumulator, [key, entry]) => {
        const displayName = getEntryDisplayName(key, entry);
        accumulator[displayName] = {
            ...entry,
            _league: getEntryLeagueName(entry, fallbackLeagueName),
            _id: getEntryId(entry),
            _entity_uid: getEntryEntityUid(key, entry),
        };
        return accumulator;
    }, {});

    return {
        ...styleKpis,
        league: fallbackLeagueName,
        teams,
    };
}

function toLegacyGlobalPayload(allStyleKpis?: AllStyleKpisData | null): AllStyleKpisData | null {
    if (!allStyleKpis?.teams) return allStyleKpis || null;

    const teams = Object.entries(allStyleKpis.teams).reduce<Record<string, TeamKpiEntry>>((accumulator, [key, entry]) => {
        const displayName = getEntryDisplayName(key, entry);
        const leagueName = getEntryLeagueName(entry);
        const entityUid = getEntryEntityUid(key, entry);
        const candidateKey = `${displayName}|||${leagueName}`;
        const storageKey = accumulator[candidateKey] ? `${candidateKey}|||${entityUid}` : candidateKey;

        accumulator[storageKey] = {
            ...entry,
            _league: leagueName,
            _id: getEntryId(entry),
            _entity_uid: entityUid,
        };
        return accumulator;
    }, {});

    return { teams };
}

function normalizeVectors(vectors: Map<string, number[]>): Map<string, number[]> {
    const dim = ALL_KPI_KEYS.length + LANE_KEYS.length;
    const mins = new Array(dim).fill(Infinity);
    const maxs = new Array(dim).fill(-Infinity);

    for (const vec of vectors.values()) {
        for (let i = 0; i < dim; i++) {
            if (vec[i] < mins[i]) mins[i] = vec[i];
            if (vec[i] > maxs[i]) maxs[i] = vec[i];
        }
    }

    const result = new Map<string, number[]>();
    for (const [key, vec] of vectors.entries()) {
        const normalized = vec.map((v, i) => {
            const range = maxs[i] - mins[i];
            if (range === 0) return 50;
            let norm = ((v - mins[i]) / range) * 100;
            // Determine if this dimension should be inverted
            if (i < ALL_KPI_KEYS.length && INVERSE_KPIS.has(ALL_KPI_KEYS[i])) {
                norm = 100 - norm;
            }
            return Math.max(5, Math.min(95, norm));
        });
        result.set(key, normalized);
    }
    return result;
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

function AttackLanes({ lanes, teamColor, compareLanes, compareColor }: { lanes: TeamKpis['attack_lanes']; teamColor: string; compareLanes?: TeamKpis['attack_lanes']; compareColor?: string }) {
    const laneData = [
        { key: 'far_left', label: 'FL', pct: lanes.far_left, cPct: compareLanes?.far_left },
        { key: 'left', label: 'L', pct: lanes.left, cPct: compareLanes?.left },
        { key: 'center', label: 'C', pct: lanes.center, cPct: compareLanes?.center },
        { key: 'right', label: 'R', pct: lanes.right, cPct: compareLanes?.right },
        { key: 'far_right', label: 'FR', pct: lanes.far_right, cPct: compareLanes?.far_right },
    ];
    // Dynamic scaling basis
    const maxPct = Math.max(...laneData.flatMap(l => [l.pct, l.cPct || 0]), 1);

    return (
        <div className="flex items-end justify-between gap-1 h-32 px-2 mt-4">
            {laneData.map(lane => {
                const height = Math.max((lane.pct / maxPct) * 100, 4);
                const cHeight = lane.cPct !== undefined ? Math.max((lane.cPct / maxPct) * 100, 4) : 0;
                return (
                    <div key={lane.key} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="flex items-end justify-center w-full gap-[2px] h-full">
                            {/* Root Team Column */}
                            <div className="w-[45%] flex flex-col items-center justify-end h-full group">
                                <span className="text-[10px] font-black text-gray-900 mb-1">{lane.pct.toFixed(0)}%</span>
                                <div className="w-full rounded-t-sm transition-all duration-500" style={{ height: `${height}%`, backgroundColor: teamColor, opacity: 0.9 }} />
                            </div>
                            {/* Opponent Compare Column */}
                            {lane.cPct !== undefined && (
                                <div className="w-[45%] flex flex-col items-center justify-end h-full group">
                                    <span className="text-[10px] font-bold mb-1" style={{ color: compareColor || '#6366f1' }}>{lane.cPct.toFixed(0)}%</span>
                                    <div className="w-full rounded-t-sm transition-all duration-500" style={{ height: `${cHeight}%`, backgroundColor: compareColor || '#6366f1', opacity: 0.8 }} />
                                </div>
                            )}
                        </div>
                        <span className="text-[10px] font-bold text-gray-400 mt-1">{lane.label}</span>
                    </div>
                );
            })}
        </div>
    );
}

// ─── KPI Card ────────────────────────────────────────────────────────

function KpiCard({ label, value, unit, percentile, teamColor, description, compareValue, compareColor, compareLogoId, inverse }: {
    label: string;
    value: string | number;
    unit?: string;
    percentile: number;
    teamColor: string;
    description: string;
    compareValue?: string | number;
    compareColor?: string;
    compareLogoId?: string;
    inverse?: boolean;
}) {
    // Delta computation
    const cValF = parseFloat(String(compareValue));
    const valF = parseFloat(String(value));
    const diff = !isNaN(cValF) && !isNaN(valF) ? valF - cValF : 0;
    const deltaStr = diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1);
    
    // Aesthetic badging color: Green for better, Red for worse, Grey for tiny gaps
    const deltaColor = Math.abs(diff) < 0.1 ? '#9ca3af' : (diff > 0 ? (inverse ? '#ef4444' : '#22c55e') : (inverse ? '#22c55e' : '#ef4444'));

    return (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 hover:shadow-md transition-shadow relative">
            <div className="flex justify-between items-start mb-2">
                <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">{label}</span>
                <span
                    className="text-[10px] font-black px-2 py-0.5 rounded-full text-white"
                    style={{ backgroundColor: percentile >= 75 ? '#22c55e' : percentile >= 50 ? '#f59e0b' : percentile >= 25 ? '#f97316' : '#ef4444' }}
                >
                    P{percentile}
                </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
                <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black text-gray-900">{value}</span>
                    {unit && <span className="text-xs font-bold text-gray-400">{unit}</span>}
                </div>
                {compareValue !== undefined && (
                    <div className="flex items-center gap-1 bg-gray-50 border border-gray-100 rounded-lg px-1.5 py-1">
                        {compareLogoId && (
                            <img src={`https://images.fotmob.com/image_resources/logo/teamlogo/${compareLogoId}.png`} className="w-3.5 h-3.5 object-contain shrink-0" alt="" />
                        )}
                        <span className="text-[11px] font-black shrink-0" style={{ color: compareColor || '#6366f1' }}>{compareValue}</span>
                        {unit && <span className="text-[9px] font-bold text-gray-400 shrink-0">{unit}</span>}
                        <span className="text-[8px] font-black ml-1 shrink-0" style={{ color: deltaColor }}>{deltaStr}</span>
                    </div>
                )}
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

export function TeamPlayingStyle({ team, teamColor, leagueId, styleKpis, allStyleKpis }: TeamPlayingStyleProps) {
    const legacyStyleKpis = useMemo(() => toLegacyLeaguePayload(styleKpis), [styleKpis]);
    const legacyAllStyleKpis = useMemo(() => toLegacyGlobalPayload(allStyleKpis), [allStyleKpis]);
    const [compareTeam, setCompareTeam] = useState<string>('');
    const [isLeagueDropdownOpen, setIsLeagueDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const [contextMode, setContextMode] = useState<'global' | 'league'>('global');

    const [compareLeagueFilter, setCompareLeagueFilter] = useState<string>('');
    const [isCompareLeagueOpen, setIsCompareLeagueOpen] = useState(false);
    const [isCompareTeamOpen, setIsCompareTeamOpen] = useState(false);
    const compareDropdownRef = useRef<HTMLDivElement>(null);

    const availableLeagues = useMemo(() => {
        if (!legacyAllStyleKpis?.teams) return [];
        const leagues = new Set<string>();
        Object.values(legacyAllStyleKpis.teams).forEach((t: any) => {
            if (t._league) leagues.add(t._league);
        });
        return Array.from(leagues).sort();
    }, [legacyAllStyleKpis]);

    const [selectedLeagues, setSelectedLeagues] = useState<Set<string>>(() => {
        if (!legacyAllStyleKpis?.teams) return new Set();
        const leagues = new Set<string>();
        Object.values(legacyAllStyleKpis.teams).forEach((t: any) => {
            if (t._league) leagues.add(t._league);
        });
        return leagues;
    });

    // Close dropdowns when clicking outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsLeagueDropdownOpen(false);
            }
            if (compareDropdownRef.current && !compareDropdownRef.current.contains(event.target as Node)) {
                setIsCompareLeagueOpen(false);
                setIsCompareTeamOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Keep a ref to always have the latest compareTeam without stale closure
    const compareTeamRef = useRef(compareTeam);
    useEffect(() => { compareTeamRef.current = compareTeam; });

    // Auto-lock compare to own league when switching to league mode
    useEffect(() => {
        if (contextMode === 'league' && legacyStyleKpis?.league) {
            const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
            const targetNorm = normalize(legacyStyleKpis.league);
            const match = availableLeagues.find(l => normalize(l) === targetNorm);
            setCompareLeagueFilter(match || legacyStyleKpis.league);
            // Only clear compare team if it belongs to a different league
            const current = compareTeamRef.current;
            if (current) {
                const teamLeague = current.split('|||')[1] || '';
                if (normalize(teamLeague) !== targetNorm) {
                    setCompareTeam('');
                }
            }
        }
    }, [contextMode, legacyStyleKpis?.league, availableLeagues]);

    const isAllSelected = availableLeagues.length > 0 && selectedLeagues.size === availableLeagues.length;

    const toggleAllLeagues = () => {
        if (isAllSelected) {
            setSelectedLeagues(new Set());
        } else {
            setSelectedLeagues(new Set(availableLeagues));
        }
    };

    const toggleLeague = (league: string) => {
        const next = new Set(selectedLeagues);
        if (next.has(league)) {
            next.delete(league);
        } else {
            next.add(league);
        }
        setSelectedLeagues(next);
    };

    const teamName = team?.details?.name || team?.name || '';
    const activeTeamUid = team?.details?.entity_uid || team?._entity_uid || null;

    // Compute all derived data — population scoped by contextMode
    const { teamData, leagueAvg, allTeams, normalizedTeam, normalizedAvg, normalizedCompare, similarTeams, compareSimilarity, percentiles, activeTeamKey } = useMemo(() => {
        // We need the current league data for the team's own stats
        if (!legacyStyleKpis?.teams) return { teamData: null, leagueAvg: null, allTeams: [], normalizedTeam: [], normalizedAvg: [], normalizedCompare: undefined, similarTeams: [], compareSimilarity: undefined, percentiles: {} as any, activeTeamKey: null };

        const leagueTeams = legacyStyleKpis.teams;
        const leagueTeamNames = Object.keys(leagueTeams);
        const entityMatchKey = activeTeamUid
            ? leagueTeamNames.find((key) => (leagueTeams[key] as any)?._entity_uid === activeTeamUid) || null
            : null;
        const matchKey = entityMatchKey || findMatchingTeamKey(teamName, leagueTeamNames);
        if (!matchKey) return { teamData: null, leagueAvg: null, allTeams: [], normalizedTeam: [], normalizedAvg: [], normalizedCompare: undefined, similarTeams: [], compareSimilarity: undefined, percentiles: {} as any, activeTeamKey: null };

        const td = leagueTeams[matchKey];

        // Build global pool: use allStyleKpis if available, otherwise fallback to league-only
        const globalTeams = legacyAllStyleKpis?.teams || {};
        const globalKeys = Object.keys(globalTeams);

        // ── Context-aware population: scope by contextMode ──
        const allTeamEntries = contextMode === 'league'
            ? leagueTeams
            : (globalKeys.length > 0 ? globalTeams : leagueTeams);
        const allTeamKeys = Object.keys(allTeamEntries);

        // Collect all values for each KPI across scoped population
        const getGlobalValues = (key: string): number[] => allTeamKeys.map(t => (allTeamEntries[t] as any)[key] || 0);

        // Global average (across all leagues)
        const avg: any = {};
        const kpiKeys = ['direct_speed', 'passes_per_sequence', 'long_ball_pct', 'progressive_pass_pct', 'ppda', 'defensive_height', 'high_recoveries', 'high_recoveries_to_shot', 'field_tilt', 'xg_per_shot', 'xt_total'];
        for (const key of kpiKeys) {
            const vals = getGlobalValues(key);
            avg[key] = vals.reduce((a: number, b: number) => a + b, 0) / vals.length;
        }

        // Normalize for radar using global values
        const normalized = RADAR_AXES.map(axis => {
            const allVals = getGlobalValues(axis.key);
            return normalizeValue((td as any)[axis.key] || 0, allVals, axis.inverse);
        });

        const normalizedA = RADAR_AXES.map(axis => {
            const allVals = getGlobalValues(axis.key);
            return normalizeValue(avg[axis.key] || 0, allVals, axis.inverse);
        });

        // Compare team (resolve from scoped pool, fallback to name-only key)
        let normC: number[] | undefined;
        const compareData = compareTeam
            ? ((allTeamEntries[compareTeam] as any) || (allTeamEntries[compareTeam.split('|||')[0]] as any))
            : null;
        if (compareTeam && compareData) {
            normC = RADAR_AXES.map(axis => {
                const allVals = getGlobalValues(axis.key);
                return normalizeValue(compareData[axis.key] || 0, allVals, axis.inverse);
            });
        }

        // Percentiles using global population
        const pcts: any = {};
        for (const key of kpiKeys) {
            const allVals = getGlobalValues(key);
            const inverse = key === 'ppda' || key === 'long_ball_pct';
            pcts[key] = getPercentile((td as any)[key] || 0, allVals, inverse);
        }

        // ── Similarity: 20-dimensional euclidean distance across ALL teams ──
        // Build vectors for all global teams
        const vectors = new Map<string, number[]>();
        // Find current team's key in the global pool
        let currentGlobalKey: string | null = null;
        for (const gk of globalKeys) {
            const globalEntry = globalTeams[gk] as any;
            const gName = gk.split('|||')[0];
            if (
                (activeTeamUid && globalEntry?._entity_uid === activeTeamUid) ||
                gName === matchKey ||
                normalizeTeamName(gName) === normalizeTeamName(matchKey)
            ) {
                currentGlobalKey = gk;
            }
            vectors.set(gk, teamToVector(globalEntry));
        }
        // Fallback: if we didn't find the current team in global, insert it
        if (!currentGlobalKey) {
            currentGlobalKey = `${matchKey}|||current`;
            vectors.set(currentGlobalKey, teamToVector(td));
        }

        const normVectors = normalizeVectors(vectors);
        const myVec = normVectors.get(currentGlobalKey) || [];

        const similar = [...normVectors.entries()]
            .filter(([k]) => k !== currentGlobalKey)
            .map(([k, vec]) => {
                const dist = euclideanDistance(myVec, vec);
                // Scale factor: changed perfectly to 0.55 to make percentages stricter and more varied
                const similarity = Math.max(0, Math.round(100 - dist * 0.55));
                const [name, league] = k.split('|||');
                const teamId = (globalTeams[k] as any)?._id || null;
                return { name, league: league || '', distance: dist, similarity, globalKey: k, id: teamId, color: getSimilarityColor(similarity) };
            })
            .sort((a, b) => a.distance - b.distance);

        // Build allTeams list for the compare dropdown (all global teams)
        const compareList = globalKeys
            .filter(k => k !== currentGlobalKey)
            .sort((a, b) => {
                const [, la] = a.split('|||');
                const [, lb] = b.split('|||');
                if (la !== lb) return la.localeCompare(lb);
                return a.localeCompare(b);
            });

        return {
            teamData: td,
            leagueAvg: avg,
            allTeams: compareList,
            normalizedTeam: normalized,
            normalizedAvg: normalizedA,
            normalizedCompare: normC,
            similarTeams: similar,
            compareSimilarity: compareTeam ? similar.find(s => s.globalKey === compareTeam) : undefined,
            percentiles: pcts,
            activeTeamKey: matchKey,
        };
    }, [legacyStyleKpis, legacyAllStyleKpis, teamName, compareTeam, contextMode, activeTeamUid]);

    const displayedSimilarTeams = useMemo(() => {
        return similarTeams
            .filter(sim => selectedLeagues.has(sim.league))
            .slice(0, 3);
    }, [similarTeams, selectedLeagues]);

    if (!legacyStyleKpis || !teamData) {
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
    const compareSourceId = compareTeam ? ((legacyAllStyleKpis?.teams?.[compareTeam] as any)?._id || (legacyStyleKpis?.teams as any)?.[compareTeam]?._id) : null;
    const compareSource = compareTeam ? (legacyAllStyleKpis?.teams?.[compareTeam] || (legacyStyleKpis?.teams as any)?.[compareTeam]) : null;

    return (
        <div className="space-y-6">
            {legacyStyleKpis?.entity_dictionary_ready === false && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3">
                    <div className="text-[11px] font-black uppercase tracking-wide text-amber-700 mb-1">Entity Resolution Fallback Active</div>
                    <p className="text-sm text-amber-900">
                        `master_entities.json` no está generado, así que esta tab está usando matching heurístico temporal.
                        Los comparadores y similitudes pueden no ser fiables al 100%.
                    </p>
                </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column */}
                <div className="lg:col-span-8 space-y-6">

                    {/* Radar Chart Card */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                        <div className="flex justify-between items-center mb-4">
                            <div>
                                <div className="flex items-center gap-3">
                                    <h3 className="text-sm font-bold text-gray-900">Playing Style Profile</h3>
                                    <div className="flex items-center bg-gray-100 rounded-full p-0.5">
                                        <button
                                            onClick={() => setContextMode('global')}
                                            className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all duration-200 ${
                                                contextMode === 'global'
                                                    ? 'bg-white text-gray-900 shadow-sm'
                                                    : 'text-gray-400 hover:text-gray-600'
                                            }`}
                                        >
                                            🌍 Global
                                        </button>
                                        <button
                                            onClick={() => setContextMode('league')}
                                            className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all duration-200 ${
                                                contextMode === 'league'
                                                    ? 'bg-white text-gray-900 shadow-sm'
                                                    : 'text-gray-400 hover:text-gray-600'
                                            }`}
                                        >
                                            🏆 League
                                        </button>
                                    </div>
                                </div>
                                <p className="text-[10px] font-bold text-gray-400 mt-0.5">
                                    Based on {teamData.matches_analyzed} matches · {legacyStyleKpis.season} · {contextMode === 'global' ? 'vs All Leagues' : `vs ${legacyStyleKpis.league}`}
                                </p>
                            </div>
                            <div className="flex items-center gap-4 text-[10px] font-bold">
                                <div className="flex items-center gap-1.5">
                                    <span className="w-3 h-0.5 rounded-full" style={{ backgroundColor: teamColor }} />
                                    <span className="text-gray-500">{teamName}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <span className="w-3 h-0.5 rounded-full bg-gray-400" style={{ borderTop: '1px dashed #9ca3af' }} />
                                    <span className="text-gray-400">{contextMode === 'global' ? 'Global Avg' : 'League Avg'}</span>
                                </div>
                                {compareTeam && (
                                    <div className="flex items-center gap-1.5">
                                        <span className="w-3 h-0.5 rounded-full" style={{ backgroundColor: compareTeamColor }} />
                                        <span className="text-gray-500">{compareTeam.split('|||')[0]}</span>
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
                        <KpiCard label="PPDA" value={teamData.ppda.toFixed(1)} compareValue={compareSource?.ppda?.toFixed(1)} compareColor={compareTeamColor} compareLogoId={compareSourceId} percentile={percentiles.ppda} teamColor={teamColor} description="Presión alta: valor bajo = más presión" inverse={true} />
                        <KpiCard label="Field Tilt" value={teamData.field_tilt.toFixed(1)} compareValue={compareSource?.field_tilt?.toFixed(1)} compareColor={compareTeamColor} compareLogoId={compareSourceId} unit="%" percentile={percentiles.field_tilt} teamColor={teamColor} description="Dominio territorial en último tercio" />
                        <KpiCard label="xG/Shot" value={teamData.xg_per_shot.toFixed(3)} compareValue={compareSource?.xg_per_shot?.toFixed(3)} compareColor={compareTeamColor} compareLogoId={compareSourceId} percentile={percentiles.xg_per_shot} teamColor={teamColor} description="Calidad media de las ocasiones" />
                        <KpiCard label="xT Total" value={teamData.xt_total.toFixed(1)} compareValue={compareSource?.xt_total?.toFixed(1)} compareColor={compareTeamColor} compareLogoId={compareSourceId} percentile={percentiles.xt_total} teamColor={teamColor} description="Amenaza creativa por partido" />
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <KpiCard label="Direct Speed" value={teamData.direct_speed.toFixed(2)} compareValue={compareSource?.direct_speed?.toFixed(2)} compareColor={compareTeamColor} compareLogoId={compareSourceId} unit="m/s" percentile={percentiles.direct_speed} teamColor={teamColor} description="Velocidad de progresión por secuencia" />
                        <KpiCard label="Pases/Seq" value={teamData.passes_per_sequence.toFixed(1)} compareValue={compareSource?.passes_per_sequence?.toFixed(1)} compareColor={compareTeamColor} compareLogoId={compareSourceId} percentile={percentiles.passes_per_sequence} teamColor={teamColor} description="Media de pases antes de perder/rematar" />
                        <KpiCard label="Prog. Pass" value={teamData.progressive_pass_pct.toFixed(1)} compareValue={compareSource?.progressive_pass_pct?.toFixed(1)} compareColor={compareTeamColor} compareLogoId={compareSourceId} unit="%" percentile={percentiles.progressive_pass_pct} teamColor={teamColor} description="Pases que avanzan ≥25m hacia portería" />
                        <KpiCard label="Def. Height" value={teamData.defensive_height.toFixed(1)} compareValue={compareSource?.defensive_height?.toFixed(1)} compareColor={compareTeamColor} compareLogoId={compareSourceId} percentile={percentiles.defensive_height} teamColor={teamColor} description="Altura media de acciones defensivas" />
                    </div>

                    {/* Attack Lanes + Deep Completions */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900 mb-1">Attack Lanes</h3>
                            <p className="text-[10px] font-bold text-gray-400 mb-4">Pases que entran al último tercio por carril</p>
                            <AttackLanes lanes={teamData.attack_lanes} teamColor={teamColor} compareLanes={compareSource?.attack_lanes} compareColor={compareTeamColor} />
                        </div>

                        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                            <h3 className="text-sm font-bold text-gray-900 mb-1">Deep Completions</h3>
                            <p className="text-[10px] font-bold text-gray-400 mb-4">Vías de entrada al área rival</p>
                            <div className="space-y-4 mt-4">
                                {[
                                    { label: 'Open Play', value: teamData.deep_completions_open_play_pct, color: teamColor, cValue: compareSource?.deep_completions_open_play_pct },
                                    { label: 'Crosses', value: teamData.deep_completions_cross_pct, color: '#f59e0b', cValue: compareSource?.deep_completions_cross_pct },
                                    { label: 'Set Pieces', value: teamData.deep_completions_set_piece_pct, color: '#8b5cf6', cValue: compareSource?.deep_completions_set_piece_pct },
                                ].map(item => (
                                    <div key={item.label} className="flex flex-col gap-1.5">
                                        {/* Main Team */}
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-gray-700 w-20 truncate shrink-0">{item.label}</span>
                                            <div className="h-1.5 flex-1 bg-gray-100 rounded-full overflow-hidden flex items-center">
                                                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${item.value}%`, backgroundColor: item.color }} />
                                            </div>
                                            <span className="text-[10px] font-black text-gray-900 w-8 text-right shrink-0">{item.value.toFixed(1)}%</span>
                                        </div>
                                        {/* Compare Team */}
                                        {item.cValue !== undefined && (
                                            <div className="flex items-center gap-2">
                                                <div className="w-20 flex items-center gap-1.5 shrink-0 pl-1">
                                                    {compareSourceId && <img src={`https://images.fotmob.com/image_resources/logo/teamlogo/${compareSourceId}.png`} className="w-3.5 h-3.5 object-contain opacity-60 grayscale hover:grayscale-0 transition-all" alt="" />}
                                                </div>
                                                <div className="h-1 flex-1 bg-transparent rounded-full overflow-hidden flex items-center border border-gray-100">
                                                    <div className="h-full rounded-full transition-all duration-700" style={{ width: `${item.cValue}%`, backgroundColor: compareTeamColor, opacity: 0.8 }} />
                                                </div>
                                                <span className="text-[9px] font-bold w-8 text-right shrink-0" style={{ color: compareTeamColor }}>{item.cValue.toFixed(1)}%</span>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column - Sidebar */}
                <div className="lg:col-span-4 space-y-6">

                    {/* Quick Compare */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100" ref={compareDropdownRef}>
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-sm font-bold text-gray-900">Compare With</h3>
                            {(compareTeam || compareLeagueFilter) && (
                                <button 
                                    onClick={() => { setCompareTeam(''); setCompareLeagueFilter(''); }} 
                                    className="text-[10px] text-gray-400 hover:text-red-500 font-bold transition-colors"
                                >
                                    Clear
                                </button>
                            )}
                        </div>

                        <div className="space-y-3">
                            {/* League Selection — hidden in league mode (auto-locked) */}
                            {contextMode !== 'league' && (
                            <div className="relative">
                                <button
                                    onClick={() => { setIsCompareLeagueOpen(!isCompareLeagueOpen); setIsCompareTeamOpen(false); }}
                                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 hover:border-gray-300 transition-colors flex items-center justify-between shadow-sm"
                                >
                                    <div className="flex items-center gap-2">
                                        {compareLeagueFilter && getLocalRemoteLeagueLogo(compareLeagueFilter) && (
                                            <img src={getLocalRemoteLeagueLogo(compareLeagueFilter)!} className="w-4 h-4 object-contain" alt="" />
                                        )}
                                        <span className={compareLeagueFilter ? 'text-gray-900' : 'text-gray-400'}>
                                            {compareLeagueFilter || 'Select League'}
                                        </span>
                                    </div>
                                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${isCompareLeagueOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                
                                {isCompareLeagueOpen && (
                                    <div className="absolute left-0 mt-1 w-full bg-white border border-gray-100 rounded-xl shadow-xl z-50 py-1 max-h-48 overflow-y-auto custom-scrollbar">
                                        {availableLeagues.map(l => (
                                            <button 
                                                key={l}
                                                onClick={() => { setCompareLeagueFilter(l); setCompareTeam(''); setIsCompareLeagueOpen(false); }}
                                                className="w-full text-left flex items-center gap-2 px-3 py-2 hover:bg-gray-50 transition-colors"
                                            >
                                                {getLocalRemoteLeagueLogo(l) && <img src={getLocalRemoteLeagueLogo(l)!} className="w-4 h-4 object-contain" alt="" />}
                                                <span className="text-xs font-medium text-gray-700 truncate">{l}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                            )}

                            {/* League mode indicator */}
                            {contextMode === 'league' && (
                                <div className="flex items-center gap-2 px-3 py-2 bg-indigo-50 border border-indigo-100 rounded-xl">
                                    {getLocalRemoteLeagueLogo(compareLeagueFilter) && (
                                        <img src={getLocalRemoteLeagueLogo(compareLeagueFilter)!} className="w-4 h-4 object-contain" alt="" />
                                    )}
                                    <span className="text-[10px] font-bold text-indigo-600">
                                        🔒 Locked to {compareLeagueFilter}
                                    </span>
                                </div>
                            )}

                            {/* Team Selection */}
                            <div className="relative">
                                <button
                                    onClick={() => { if (compareLeagueFilter) setIsCompareTeamOpen(!isCompareTeamOpen); setIsCompareLeagueOpen(false); }}
                                    disabled={!compareLeagueFilter}
                                    className={`w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold flex items-center justify-between shadow-sm transition-colors ${!compareLeagueFilter ? 'opacity-50 cursor-not-allowed' : 'hover:border-gray-300 text-gray-700'}`}
                                >
                                    <div className="flex items-center gap-2 truncate pr-2">
                                        {compareTeam && (() => {
                                            const tId = (legacyAllStyleKpis?.teams?.[compareTeam] as any)?._id || (legacyStyleKpis?.teams as any)?.[compareTeam]?._id;
                                            return tId ? <img src={`https://images.fotmob.com/image_resources/logo/teamlogo/${tId}.png`} className="w-4 h-4 object-contain" alt="" /> : null;
                                        })()}
                                        <span className={compareTeam ? 'text-gray-900 truncate' : 'text-gray-400 truncate'}>
                                            {compareTeam ? compareTeam.split('|||')[0] : 'Select Team'}
                                        </span>
                                    </div>
                                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${isCompareTeamOpen ? 'rotate-180' : ''} shrink-0`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>

                                {isCompareTeamOpen && (
                                    <div className="absolute left-0 mt-1 w-full bg-white border border-gray-100 rounded-xl shadow-xl z-50 py-1 max-h-48 overflow-y-auto custom-scrollbar">
                                        {allTeams.filter(t => t.includes(`|||${compareLeagueFilter}`)).map(t => {
                                            const tName = t.split('|||')[0];
                                            const tId = (legacyAllStyleKpis?.teams?.[t] as any)?._id || (legacyStyleKpis?.teams as any)?.[t]?._id || '';
                                            return (
                                                <button 
                                                    key={t}
                                                    onClick={() => { setCompareTeam(t); setIsCompareTeamOpen(false); }}
                                                    className="w-full text-left flex items-center gap-2 px-3 py-2 hover:bg-gray-50 transition-colors"
                                                >
                                                    {tId && <img src={`https://images.fotmob.com/image_resources/logo/teamlogo/${tId}.png`} className="w-4 h-4 object-contain" alt="" />}
                                                    <span className="text-xs font-medium text-gray-700 truncate">{tName}</span>
                                                </button>
                                            );
                                        })}
                                        {allTeams.filter(t => t.includes(`|||${compareLeagueFilter}`)).length === 0 && (
                                            <div className="px-3 py-2 text-xs text-gray-400">No teams found</div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {compareSimilarity && (
                                <div className="mt-3 pt-3 border-t border-gray-50 flex items-center justify-between">
                                    <span className="text-[10px] font-bold text-gray-400 italic">Similarity Score</span>
                                    <div 
                                        className="px-2 py-0.5 rounded-full text-[10px] font-black shadow-sm"
                                        style={{ backgroundColor: `${compareSimilarity.color}15`, color: compareSimilarity.color, border: `1px solid ${compareSimilarity.color}30` }}
                                    >
                                        {compareSimilarity.similarity}% Similar
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Similar Teams */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex flex-col">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900 mb-1">Similar Playing Style</h3>
                                <p className="text-[10px] font-bold text-gray-400">Top 3 teams with closest KPI profile</p>
                            </div>
                            <div className="relative" ref={dropdownRef}>
                                <button
                                    onClick={() => setIsLeagueDropdownOpen(!isLeagueDropdownOpen)}
                                    className="px-3 py-1 bg-gray-50 border border-gray-200 rounded-lg text-[10px] font-bold text-gray-700 hover:border-gray-300 transition-colors flex items-center gap-1.5 shadow-sm min-w-[120px] justify-between"
                                >
                                    <span className="truncate max-w-[90px]">
                                        {isAllSelected ? "All Leagues" : `${selectedLeagues.size} Leagues`}
                                    </span>
                                    <svg className={`w-3 h-3 text-gray-400 transition-transform ${isLeagueDropdownOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                
                                {isLeagueDropdownOpen && (
                                    <div className="absolute right-0 mt-1 w-48 bg-white border border-gray-100 rounded-xl shadow-xl z-50 py-1">
                                        <label className="flex items-center gap-2 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                checked={isAllSelected}
                                                onChange={toggleAllLeagues}
                                                className="w-3 h-3 text-blue-500 rounded border-gray-300 focus:ring-blue-500"
                                            />
                                            <span className="text-[10px] font-bold text-gray-900">All Leagues</span>
                                        </label>
                                        <div className="h-px bg-gray-100 my-0.5 mx-2"></div>
                                        <div className="max-h-40 overflow-y-auto custom-scrollbar">
                                            {availableLeagues.map(l => {
                                                const lgLogo = getLocalRemoteLeagueLogo(l);
                                                return (
                                                    <label key={l} className="flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 cursor-pointer transition-colors">
                                                        <input 
                                                            type="checkbox" 
                                                            checked={selectedLeagues.has(l)}
                                                            onChange={() => toggleLeague(l)}
                                                            className="w-3 h-3 text-blue-500 rounded border-gray-300 focus:ring-blue-500"
                                                        />
                                                        {lgLogo && <img src={lgLogo} alt="" className="w-3.5 h-3.5 object-contain" />}
                                                        <span className="text-[10px] font-medium text-gray-600 truncate">{l}</span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="space-y-4 max-h-[220px] overflow-y-auto pr-2 custom-scrollbar">
                            {displayedSimilarTeams.map((sim, idx) => (
                                <div key={sim.globalKey || sim.name} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer group">
                                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-gray-100 text-xs font-black text-gray-500 shrink-0">
                                        {idx + 1}
                                    </div>
                                    {sim.id && (
                                        <div className="w-8 h-8 relative shrink-0 flex items-center justify-center bg-white rounded-full shadow-sm border border-gray-100 p-1">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={`https://images.fotmob.com/image_resources/logo/teamlogo/${sim.id}.png`} alt={sim.name} className="max-w-full max-h-full object-contain" />
                                        </div>
                                    )}
                                    <div className="flex-1 min-w-0">
                                        <span className="text-sm font-bold text-gray-900 group-hover:text-gray-600 transition-colors truncate block">
                                            {sim.name}
                                        </span>
                                        {sim.league && (
                                            <span className="text-[10px] font-bold text-gray-400 truncate block">
                                                {sim.league}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="h-1.5 w-16 bg-gray-100 rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full transition-all duration-700"
                                                style={{ width: `${sim.similarity}%`, backgroundColor: sim.color }}
                                            />
                                        </div>
                                        <span className="text-xs font-black" style={{ color: sim.color }}>{sim.similarity}%</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                        <h3 className="text-sm font-bold text-gray-900 mb-1">Gegenpressing</h3>
                        <p className="text-[10px] font-bold text-gray-400 mb-4">Recuperaciones altas y transiciones</p>
                        <div className="flex items-center justify-between">
                            <div className="text-center w-full">
                                <div className="text-3xl font-black text-gray-900 leading-none">
                                    {teamData.high_recoveries.toFixed(1)}
                                    <span
                                        className="text-[10px] font-black px-2 py-0.5 rounded-full text-white ml-2 inline-block align-middle"
                                        style={{ backgroundColor: percentiles.high_recoveries >= 75 ? '#22c55e' : percentiles.high_recoveries >= 50 ? '#f59e0b' : percentiles.high_recoveries >= 25 ? '#f97316' : '#ef4444' }}
                                    >
                                        P{percentiles.high_recoveries}
                                    </span>
                                </div>
                                <div className="text-[10px] font-bold text-gray-400 mt-2 mb-2">High Rec./match</div>
                                {compareSource && (
                                    <div className="inline-flex items-center justify-center gap-1.5 bg-gray-50 border border-gray-100 rounded-full px-2.5 py-1">
                                        {compareSourceId && <img src={`https://images.fotmob.com/image_resources/logo/teamlogo/${compareSourceId}.png`} className="w-3.5 h-3.5 object-contain shrink-0" alt="" />}
                                        <span className="text-[10px] font-bold" style={{ color: compareTeamColor }}>{compareSource.high_recoveries.toFixed(1)}</span>
                                        <span className="text-[9px] font-medium" style={{ color: (teamData.high_recoveries - compareSource.high_recoveries) > 0 ? '#22c55e' : '#ef4444' }}>
                                            {((teamData.high_recoveries - compareSource.high_recoveries) > 0 ? '+' : '')}{(teamData.high_recoveries - compareSource.high_recoveries).toFixed(1)}
                                        </span>
                                    </div>
                                )}
                            </div>
                            <div className="w-px h-12 bg-gray-100 shrink-0 mx-2" />
                            <div className="text-center w-full">
                                <div className="text-3xl font-black leading-none" style={{ color: teamColor }}>
                                    {teamData.high_recoveries_to_shot.toFixed(1)}
                                    <span
                                        className="text-[10px] font-black px-2 py-0.5 rounded-full text-white ml-2 inline-block align-middle"
                                        style={{ backgroundColor: percentiles.high_recoveries_to_shot >= 75 ? '#22c55e' : percentiles.high_recoveries_to_shot >= 50 ? '#f59e0b' : percentiles.high_recoveries_to_shot >= 25 ? '#f97316' : '#ef4444' }}
                                    >
                                        P{percentiles.high_recoveries_to_shot}
                                    </span>
                                </div>
                                <div className="text-[10px] font-bold text-gray-400 mt-2 mb-2">→ Shots within 15s</div>
                                {compareSource && (
                                    <div className="inline-flex items-center justify-center gap-1.5 bg-gray-50 border border-gray-100 rounded-full px-2.5 py-1">
                                        {compareSourceId && <img src={`https://images.fotmob.com/image_resources/logo/teamlogo/${compareSourceId}.png`} className="w-3.5 h-3.5 object-contain shrink-0" alt="" />}
                                        <span className="text-[10px] font-bold" style={{ color: compareTeamColor }}>{compareSource.high_recoveries_to_shot.toFixed(1)}</span>
                                        <span className="text-[9px] font-medium" style={{ color: (teamData.high_recoveries_to_shot - compareSource.high_recoveries_to_shot) > 0 ? '#22c55e' : '#ef4444' }}>
                                            {((teamData.high_recoveries_to_shot - compareSource.high_recoveries_to_shot) > 0 ? '+' : '')}{(teamData.high_recoveries_to_shot - compareSource.high_recoveries_to_shot).toFixed(1)}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="mt-3 text-[10px] text-gray-400 leading-relaxed text-center">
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
                        <div className="space-y-4">
                            {[
                                { label: 'Lateral / Back', value: teamData.lateral_back_pct, color: '#94a3b8', cValue: compareSource?.lateral_back_pct },
                                { label: 'Long Balls', value: teamData.long_ball_pct, color: '#f97316', cValue: compareSource?.long_ball_pct },
                                { label: 'Progressive', value: teamData.progressive_pass_pct, color: teamColor, cValue: compareSource?.progressive_pass_pct },
                            ].map(item => (
                                <div key={item.label} className="flex flex-col gap-1.5">
                                    {/* Main Team */}
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-gray-700 w-24 truncate shrink-0">{item.label}</span>
                                        <div className="h-1.5 flex-1 bg-gray-100 rounded-full overflow-hidden flex items-center">
                                            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${item.value}%`, backgroundColor: item.color }} />
                                        </div>
                                        <span className="text-[10px] font-black text-gray-900 w-8 text-right shrink-0">{item.value.toFixed(1)}%</span>
                                    </div>
                                    {/* Compare Team */}
                                    {item.cValue !== undefined && (
                                        <div className="flex items-center gap-2">
                                            <div className="w-24 flex items-center gap-1.5 shrink-0 pl-1">
                                                {compareSourceId && <img src={`https://images.fotmob.com/image_resources/logo/teamlogo/${compareSourceId}.png`} className="w-3.5 h-3.5 object-contain opacity-60 grayscale hover:grayscale-0 transition-all" alt="" />}
                                            </div>
                                            <div className="h-1 flex-1 bg-transparent rounded-full overflow-hidden flex items-center border border-gray-100">
                                                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${item.cValue}%`, backgroundColor: compareTeamColor, opacity: 0.8 }} />
                                            </div>
                                            <span className="text-[9px] font-bold w-8 text-right shrink-0" style={{ color: compareTeamColor }}>{item.cValue.toFixed(1)}%</span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
