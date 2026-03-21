import { SafeImage } from "@/components/common/SafeImage";

interface PlayerMatchesProps {
    player: any;
}

export function PlayerMatches({ player }: PlayerMatchesProps) {
    const matches = player.recentMatches || [];

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                <h3 className="font-bold text-lg">Partidos (Season 25/26)</h3>
                <div className="flex gap-2">
                    <span className="text-xs bg-gray-100 px-2 py-1 rounded text-gray-500 font-medium">Todas las competiciones</span>
                </div>
            </div>

            <div className="divide-y divide-gray-50">
                {matches.map((match: any) => (
                    <MatchRowDetailed key={match.id} match={match} />
                ))}
            </div>
        </div>
    );
}

function MatchRowDetailed({ match }: { match: any }) {
    const date = new Date(match.matchDate.utcTime);
    const dateStr = date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
    const rating = parseFloat(match.ratingProps?.rating || 0);

    const getRatingColor = (r: number) => {
        if (r >= 8.0) return 'bg-[#0e2c5e] text-white';
        if (r >= 7.0) return 'bg-green-500 text-white';
        if (r >= 6.0) return 'bg-orange-400 text-white';
        return 'bg-red-500 text-white';
    }

    return (
        <div className="p-4 hover:bg-gray-50 grid grid-cols-12 gap-4 items-center">

            {/* Date */}
            <div className="col-span-2 text-xs text-gray-500">
                {dateStr}
            </div>

            {/* Match Info */}
            <div className="col-span-4 flex items-center gap-3">
                <div className="flex flex-col items-center gap-1 min-w-[24px]">
                    <SafeImage src={`https://images.fotmob.com/image_resources/logo/teamlogo/${match.homeScore > match.awayScore ? match.teamId : match.opponentTeamId}.png`} className="w-5 h-5 grayscale opacity-50" fallbackSrc="" alt="" />
                </div>
                <div className="flex-1">
                    <div className="flex items-center gap-2">
                        <span className={`font-bold text-sm ${match.homeScore > match.awayScore ? 'text-green-600' : 'text-gray-900'}`}>{match.isHomeTeam ? match.teamName : match.opponentTeamName}</span>
                        <span className="text-xs text-gray-400">vs</span>
                        <span className="font-bold text-sm">{match.isHomeTeam ? match.opponentTeamName : match.teamName}</span>
                    </div>
                    <div className="text-xs text-gray-400 capitalize">{match.leagueName}</div>
                </div>
            </div>

            {/* Result */}
            <div className="col-span-2 text-center font-black text-lg text-gray-800 tracking-tighter">
                {match.homeScore} - {match.awayScore}
            </div>

            {/* Stats */}
            <div className="col-span-3 flex justify-center gap-4 text-xs text-gray-500">
                <div className="text-center">
                    <div className="font-bold text-gray-900">{match.minutesPlayed}'</div>
                    <div>Min</div>
                </div>
                <div className="text-center">
                    <div className="font-bold text-gray-900">{match.goals}</div>
                    <div>G</div>
                </div>
                <div className="text-center">
                    <div className="font-bold text-gray-900">{match.assists}</div>
                    <div>A</div>
                </div>
            </div>

            {/* Rating */}
            <div className="col-span-1 flex justify-end">
                <div className={`w-9 h-7 rounded flex items-center justify-center font-bold text-sm ${getRatingColor(rating)}`}>
                    {rating > 0 ? rating.toFixed(1) : '-'}
                </div>
            </div>

        </div>
    )
}
