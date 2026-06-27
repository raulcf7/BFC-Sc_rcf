import { getPositionCardSummaries } from "@/features/position-kpis/application/summary";
import { PositionCards } from "@/features/position-kpis/ui/PositionCards";

export default function KPIsPage() {
    const summaries = getPositionCardSummaries();

    return (
        <div className="space-y-8 pb-12">
            <section className="relative overflow-hidden rounded-3xl border border-gray-100 bg-white px-8 py-10 shadow-xl">
                <div className="absolute left-0 top-0 h-1.5 w-full bg-gradient-to-r from-brentford-red via-brentford-yellow to-brentford-black" />
                <div className="max-w-4xl">
                    <div className="inline-flex rounded-full bg-red-50 px-4 py-2 text-[11px] font-black uppercase tracking-widest text-brentford-red">
                        Opta Eventing
                    </div>
                    <h1 className="mt-4 text-4xl font-black tracking-tight text-gray-900">
                        Position <span className="text-brentford-red">KPI Cards</span>
                    </h1>
                    <p className="mt-3 max-w-3xl text-base font-semibold leading-7 text-gray-500">
                        Position-level entry points for scouting views backed by derived Opta snapshots. Cards stay lightweight; scoring and metric traces live in each position detail.
                    </p>
                </div>
            </section>

            <PositionCards summaries={summaries} />
        </div>
    );
}
