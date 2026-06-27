import Link from "next/link";
import { ArrowUpRight, Layers3 } from "lucide-react";
import { getPositionIcon } from "../domain/positions";
import type { PositionCardSummary } from "../domain/types";

interface PositionCardsProps {
    summaries: PositionCardSummary[];
}

function SummaryStat({ label, value }: { label: string; value: string | number }) {
    return (
        <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                {label}
            </div>
            <div className="mt-1 text-xl font-black text-gray-900">{value}</div>
        </div>
    );
}

export function PositionCards({ summaries }: PositionCardsProps) {
    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                {summaries.map((summary) => (
                    <Link
                        key={summary.positionId}
                        href={`/kpis/${summary.positionId}`}
                        className="group relative block overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm transition-all duration-500 hover:-translate-y-1 hover:border-brentford-red hover:shadow-2xl"
                    >
                        <div className="h-1.5 w-full bg-gray-50 transition-all duration-500 group-hover:bg-gradient-to-r group-hover:from-brentford-red group-hover:via-brentford-yellow group-hover:to-brentford-black" />

                        <div className="p-7">
                            <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                    <div className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-brentford-red">
                                        <Layers3 size={12} />
                                        {summary.styleLabel}
                                    </div>
                                    <h2 className="mt-4 text-2xl font-black tracking-tight text-gray-900 group-hover:text-brentford-red">
                                        {summary.positionLabel}
                                    </h2>
                                    <p className="mt-2 line-clamp-2 text-sm font-semibold leading-6 text-gray-500">
                                        {summary.positionDescription}
                                    </p>
                                </div>

                                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-gray-100 bg-gray-50 text-lg font-black text-gray-700 transition-all duration-500 group-hover:rotate-3 group-hover:scale-110 group-hover:border-brentford-yellow group-hover:bg-brentford-red group-hover:text-white">
                                    {getPositionIcon(summary.positionId)}
                                </div>
                            </div>

                            <div className="mt-8 grid grid-cols-3 gap-4 rounded-2xl bg-gray-50 p-5">
                                <SummaryStat label="Rows" value="Detail" />
                                <SummaryStat label="Styles" value={summary.styleCount} />
                                <SummaryStat label="KPIs" value={summary.primaryKpiCount} />
                            </div>

                            <div className="mt-6 flex items-center justify-between">
                                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 group-hover:text-gray-900">
                                    Open position detail
                                </span>
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-50 text-gray-500 transition-all duration-500 group-hover:bg-brentford-yellow group-hover:text-black">
                                    <ArrowUpRight size={16} />
                                </div>
                            </div>
                        </div>

                        <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-brentford-yellow/5 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                    </Link>
                ))}
            </div>
        </div>
    );
}
