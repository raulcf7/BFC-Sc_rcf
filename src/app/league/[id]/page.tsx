import { LEAGUES } from "@/constants/leagues";
import { getLeagueStandings, getLeaguePlayers, getLeagueTOTW, getLeagueTOTWRounds } from "@/lib/data";
import { Users, Calendar } from "lucide-react";
import { TeamOfTheWeek } from "@/components/TeamOfTheWeek";
import LeagueContent from "@/components/LeagueContent";

interface PageProps {
    params: Promise<{ id: string }>;
}

export default async function LeagueDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;

    const league = LEAGUES.find(l => l.id === id);
    const leagueData = await getLeagueStandings(id);
    const totw = await getLeagueTOTW(id);
    const totwRounds = await getLeagueTOTWRounds(id);
    const players = await getLeaguePlayers(id);

    if (!leagueData) {
        return <div className="p-8 text-center text-red-500 font-bold">League not found</div>;
    }

    const { name: leagueName, table: standings, teamForm, nextOpponent } = leagueData;

    if (!league) return <div className="p-20 text-center font-bold text-2xl">League not found</div>;

    const table = standings || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-700">
            {/* League Header */}
            <div className="flex flex-col md:flex-row items-center gap-6 p-8 bg-white rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-gray-50 -mr-20 -mt-20 rounded-full opacity-50" />
                <div className="w-24 h-24 bg-white rounded-2xl flex items-center justify-center border border-gray-100 shadow-inner relative z-10 p-2">
                    <img src={league.logo} alt={league.name} className="w-full h-full object-contain" />
                </div>
                <div className="relative z-10 text-center md:text-left">
                    <div className="flex items-center justify-center md:justify-start gap-3 mb-2">
                        {league.flagUrl && <img src={league.flagUrl} className="w-6 h-4 object-cover rounded-sm shadow-sm" alt="" />}
                        <span className="text-gray-500 font-bold uppercase tracking-[0.2em] text-xs">
                            {league.country}
                        </span>
                    </div>
                    <h1 className="text-5xl font-black text-gray-900 tracking-tight">{league.name}</h1>
                </div>
                <div className="ml-auto flex gap-4 relative z-10">
                    <div className="px-4 py-2 bg-green-50 text-green-700 rounded-full text-xs font-black flex items-center gap-2 border border-green-100 shadow-sm">
                        <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                        SEASON 2025/26
                    </div>
                </div>
            </div>


            {/* Main Content Areas */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-8 space-y-6">
                    <LeagueContent
                        leagueId={id}
                        leagueName={league.name}
                        standings={standings}
                        teamForm={teamForm}
                        nextOpponent={nextOpponent}
                    />
                </div>

                <div className="lg:col-span-4 space-y-8">
                    {totw && <TeamOfTheWeek initialData={totw} rounds={totwRounds} leagueId={id} />}
                </div>
            </div>
        </div>
    );
}

function StatCard({ icon: Icon, label, value, color, bg }: any) {
    return (
        <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm flex items-center gap-6 group hover:shadow-lg transition-all border-b-4 hover:border-brentford-yellow active:scale-95">
            <div className={`${bg} ${color} p-4 rounded-2xl group-hover:rotate-6 transition-transform`}>
                <Icon size={28} />
            </div>
            <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.2em] mb-1">{label}</p>
                <p className="text-2xl font-black text-gray-900 tracking-tight">{value}</p>
            </div>
        </div>
    );
}
