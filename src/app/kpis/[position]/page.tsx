import { getPositionDetail } from "@/features/position-kpis/application/service";
import { POSITION_KPI_PROFILES_BY_POSITION } from "@/features/position-kpis/config/profiles";
import { PositionDetail } from "@/features/position-kpis/ui/PositionDetail";
import type { PositionKpiDensity, PositionKpiViewMode } from "@/features/position-kpis/ui/tableConfig";
import type { NormalizationMethodId, PositionId } from "@/features/position-kpis/domain/types";
import { notFound } from "next/navigation";

interface PositionPageProps {
    params: Promise<{ position: string }>;
    searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function pickFirst(value: string | string[] | undefined): string | undefined {
    return Array.isArray(value) ? value[0] : value;
}

export default async function PositionPage({ params, searchParams }: PositionPageProps) {
    const resolvedParams = await params;
    const positionId = resolvedParams.position as PositionId;

    if (!POSITION_KPI_PROFILES_BY_POSITION[positionId]) {
        notFound();
    }

    const resolvedSearchParams = searchParams ? await searchParams : {};
    const currentQuery = {
        style: pickFirst(resolvedSearchParams.style),
        norm: pickFirst(resolvedSearchParams.norm),
        q: pickFirst(resolvedSearchParams.q),
        sort: pickFirst(resolvedSearchParams.sort),
        dir: pickFirst(resolvedSearchParams.dir),
        minMatches: pickFirst(resolvedSearchParams.minMatches),
        minMinutes: pickFirst(resolvedSearchParams.minMinutes),
        minStyleFit: pickFirst(resolvedSearchParams.minStyleFit),
        limit: pickFirst(resolvedSearchParams.limit),
        season: pickFirst(resolvedSearchParams.season),
        view: pickFirst(resolvedSearchParams.view),
        density: pickFirst(resolvedSearchParams.density),
    };

    const detail = getPositionDetail({
        positionId,
        styleId: currentQuery.style,
        normalizationMethod: currentQuery.norm as NormalizationMethodId | undefined,
        query: currentQuery.q,
        sortBy: currentQuery.sort,
        sortDirection: currentQuery.dir === "asc" ? "asc" : "desc",
        minMatches: currentQuery.minMatches ? Number(currentQuery.minMatches) : 0,
        minMinutes: currentQuery.minMinutes ? Number(currentQuery.minMinutes) : 0,
        minStyleFit: currentQuery.minStyleFit ? Number(currentQuery.minStyleFit) : undefined,
        limit: currentQuery.limit ? Number(currentQuery.limit) : undefined,
        season: currentQuery.season,
    });

    if (!detail) {
        notFound();
    }

    const viewMode: PositionKpiViewMode =
        currentQuery.view === "raw" ||
        currentQuery.view === "normalized" ||
        currentQuery.view === "all" ||
        currentQuery.view === "score"
            ? currentQuery.view
            : "score";
    const density: PositionKpiDensity = currentQuery.density === "detailed" ? "detailed" : "compact";

    return <PositionDetail detail={detail} currentQuery={currentQuery} viewMode={viewMode} density={density} />;
}
