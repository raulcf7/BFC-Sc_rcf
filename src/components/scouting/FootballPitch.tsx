"use client";

import { cn } from "@/lib/utils";

interface PitchPlayer {
    id: string;
    name: string;
    x: number; // 0-100 (left to right)
    y: number; // 0-100 (bottom to top, 0 is keeper area)
    number?: string;
    isCustom?: boolean;
}

interface FootballPitchProps {
    players: PitchPlayer[];
    className?: string;
}

export function FootballPitch({ players, className }: FootballPitchProps) {
    return (
        <div className={cn("relative w-full aspect-[2/3] bg-emerald-600 rounded-xl overflow-hidden border-4 border-emerald-700 shadow-inner", className)}>
            {/* Pitch Lines */}
            <div className="absolute inset-4 border-2 border-white/40 pointer-events-none">
                {/* Halfway Line */}
                <div className="absolute top-1/2 left-0 w-full h-0.5 bg-white/40 transform -translate-y-1/2" />
                {/* Center Circle */}
                <div className="absolute top-1/2 left-1/2 w-32 h-32 border-2 border-white/40 rounded-full transform -translate-x-1/2 -translate-y-1/2" />
                {/* Penalty Areas */}
                <div className="absolute top-0 left-1/2 w-1/2 h-24 border-2 border-t-0 border-white/40 transform -translate-x-1/2" />
                <div className="absolute bottom-0 left-1/2 w-1/2 h-24 border-2 border-b-0 border-white/40 transform -translate-x-1/2" />
            </div>

            {/* Grass Pattern */}
            <div className="absolute inset-0 pointer-events-none opacity-10"
                style={{ background: 'repeating-linear-gradient(90deg, transparent, transparent 10%, rgba(0,0,0,0.1) 10%, rgba(0,0,0,0.1) 20%)' }} />

            {/* Players */}
            {players.map((player) => (
                <div
                    key={player.id}
                    className="absolute transform -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
                    style={{ left: `${player.x}%`, top: `${player.y}%` }}
                >
                    <div className={cn(
                        "w-10 h-10 rounded-full border-2 flex items-center justify-center font-bold text-xs shadow-lg transition-transform group-hover:scale-110",
                        player.isCustom ? "bg-brentford-yellow border-brentford-black text-brentford-black" : "bg-brentford-red border-white text-white"
                    )}>
                        {player.number || "•"}
                    </div>
                    <div className="absolute top-full mt-1 left-1/2 -translate-x-1/2 whitespace-nowrap bg-black/80 text-white text-[10px] px-2 py-0.5 rounded backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity">
                        {player.name}
                    </div>
                </div>
            ))}
        </div>
    );
}
