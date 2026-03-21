"use client";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';
import { HelpCircle } from "lucide-react";

interface PlayerTraitsProps {
    traits: any;
    teamColor?: string;
}

export function PlayerTraits({ traits, teamColor }: PlayerTraitsProps) {
    if (!traits?.items) return null;

    const activeColor = teamColor || "#3b82f6"; // Fallback to focus color or blue

    // Map traits to graph data
    // Value is 0-1, so we multiply by 100
    const data = traits.items.map((item: any) => ({
        subject: item.title,
        A: Math.round(item.value * 100),
        fullMark: 100
    }));

    return (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex justify-between items-start mb-2">
                <h3 className="font-bold text-lg text-gray-900">Player traits</h3>
            </div>
            <div className="flex items-center gap-1 text-xs text-gray-500 mb-6">
                <span>{traits.title || "Compared statistics"}</span>
                <HelpCircle size={12} className="text-gray-400" />
            </div>

            <div className="h-[300px] w-full relative">
                <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
                        <PolarGrid stroke="#e5e7eb" />
                        <PolarAngleAxis
                            dataKey="subject"
                            tick={({ payload, x, y, textAnchor, stroke, radius }) => {
                                const value = data.find((d: any) => d.subject === payload.value)?.A;

                                // Coerce coordinates to numbers
                                const dx = Number(x) || 0;
                                const dyPos = Number(y) || 0;

                                // Custom offset to push labels out
                                let yOffset = 0;
                                let xOffset = 0;

                                // Approx center is 150 (half of 300px height)
                                if (dyPos < 130) yOffset = -20; // Top labels moved up more aggressively
                                else if (dyPos > 170) yOffset = 15; // Bottom labels moved down

                                if (textAnchor === 'start') xOffset = 15; // Right labels moved right
                                if (textAnchor === 'end') xOffset = -15; // Left labels moved left

                                return (
                                    <g className="recharts-layer recharts-polar-angle-axis-tick">
                                        <text
                                            x={dx + xOffset}
                                            y={dyPos + yOffset}
                                            dy={0}
                                            textAnchor={textAnchor}
                                            fill="#374151"
                                            fontSize={10}
                                            fontWeight={600}
                                        >
                                            <tspan x={dx + xOffset} dy="0em" fontSize={13} fontWeight={900} fill="#111827">
                                                {value}%
                                            </tspan>
                                            <tspan x={dx + xOffset} dy="1.2em" fill="#6b7280">{payload.value.split(' ')[0]}</tspan>
                                            <tspan x={dx + xOffset} dy="1.2em" fill="#6b7280">{payload.value.split(' ').slice(1).join(' ')}</tspan>
                                        </text>
                                    </g>
                                );
                            }}
                        />
                        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                        <Radar
                            name="Player"
                            dataKey="A"
                            stroke={activeColor}
                            fill={activeColor}
                            fillOpacity={0.6}
                        />
                    </RadarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}
