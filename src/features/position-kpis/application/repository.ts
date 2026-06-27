import path from "path";
import type { DerivedPlayerMetricRow, DerivedSnapshotFile, PositionId } from "../domain/types";

const DERIVED_ROOT = path.join(process.cwd(), "scripts", "scraping", "data", "derived", "position_kpis");
const POSITION_INDEX_ROOT = path.join(process.cwd(), "scripts", "scraping", "data", "derived", "position_kpis_by_position");
const SNAPSHOT_META_READ_BYTES = 64 * 1024;

let cachedRows: DerivedPlayerMetricRow[] | null = null;
let cachedSnapshotSummaries: DerivedSnapshotSummary[] | null = null;
let cachedPositionRows: Partial<Record<PositionId, DerivedPlayerMetricRow[]>> = {};

export interface DerivedSnapshotSummary {
    fileName: string;
    leagueName: string;
    season: string;
    providerLeague: string;
    rows: number;
}

function isSnapshotFile(payload: unknown): payload is DerivedSnapshotFile {
    if (!payload || typeof payload !== "object") return false;
    const candidate = payload as DerivedSnapshotFile;
    return !!candidate.meta && Array.isArray(candidate.rows);
}

function getNodeFs(): typeof import("fs") {
    // Keep filesystem access runtime-only. Next dev's webpack tracer can otherwise scan large
    // generated JSON folders and hang while compiling the KPI routes.
    return (eval("require") as NodeRequire)("fs") as typeof import("fs");
}

function loadSnapshotRowsFromDisk(): DerivedPlayerMetricRow[] {
    const fs = getNodeFs();
    if (!fs.existsSync(DERIVED_ROOT)) {
        return [];
    }

    const rows: DerivedPlayerMetricRow[] = [];
    const files = fs
        .readdirSync(DERIVED_ROOT)
        .filter((fileName) => fileName.endsWith(".json"))
        .sort();

    for (const fileName of files) {
        const filePath = path.join(DERIVED_ROOT, fileName);
        try {
            const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8")) as unknown;
            if (isSnapshotFile(parsed)) {
                rows.push(...parsed.rows);
            }
        } catch (error) {
            console.error(`[position-kpis] Failed to read snapshot ${filePath}:`, error);
        }
    }

    return rows;
}

function loadPositionRowsFromDisk(positionId: PositionId): DerivedPlayerMetricRow[] {
    const fs = getNodeFs();
    const filePath = path.join(POSITION_INDEX_ROOT, `${positionId}.json`);
    if (!fs.existsSync(filePath)) {
        return [];
    }

    try {
        const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8")) as unknown;
        if (isSnapshotFile(parsed)) {
            return parsed.rows;
        }
    } catch (error) {
        console.error(`[position-kpis] Failed to read position index ${filePath}:`, error);
    }

    return [];
}

function extractMetaFromSnapshotText(fileName: string, text: string): DerivedSnapshotSummary | null {
    const rowsKeyIndex = text.indexOf('\n  "rows"');
    if (rowsKeyIndex === -1) {
        return null;
    }

    const metaOnly = `${text.slice(0, rowsKeyIndex).trimEnd().replace(/,$/, "")}\n}`;

    try {
        const parsed = JSON.parse(metaOnly) as Partial<DerivedSnapshotFile>;
        if (!parsed.meta) {
            return null;
        }

        return {
            fileName,
            leagueName: parsed.meta.league_name,
            season: parsed.meta.season,
            providerLeague: parsed.meta.provider_league,
            rows: parsed.meta.rows,
        };
    } catch (error) {
        console.error(`[position-kpis] Failed to read snapshot meta ${fileName}:`, error);
        return null;
    }
}

function loadSnapshotSummariesFromDisk(): DerivedSnapshotSummary[] {
    const fs = getNodeFs();
    if (!fs.existsSync(DERIVED_ROOT)) {
        return [];
    }

    return fs
        .readdirSync(DERIVED_ROOT)
        .filter((fileName) => fileName.endsWith(".json"))
        .sort()
        .map((fileName) => {
            const filePath = path.join(DERIVED_ROOT, fileName);
            const fileHandle = fs.openSync(filePath, "r");
            try {
                const buffer = Buffer.alloc(SNAPSHOT_META_READ_BYTES);
                const bytesRead = fs.readSync(fileHandle, buffer, 0, SNAPSHOT_META_READ_BYTES, 0);
                return extractMetaFromSnapshotText(fileName, buffer.subarray(0, bytesRead).toString("utf-8"));
            } finally {
                fs.closeSync(fileHandle);
            }
        })
        .filter((summary): summary is DerivedSnapshotSummary => summary !== null);
}

export function getDerivedPositionKpiRows(forceReload = false): DerivedPlayerMetricRow[] {
    if (!forceReload && cachedRows) {
        return cachedRows;
    }

    cachedRows = loadSnapshotRowsFromDisk();
    return cachedRows;
}

export function getDerivedPositionKpiRowsForPosition(
    positionId: PositionId,
    forceReload = false
): DerivedPlayerMetricRow[] {
    if (!forceReload && cachedPositionRows[positionId]) {
        return cachedPositionRows[positionId] ?? [];
    }

    const rows = loadPositionRowsFromDisk(positionId);
    cachedPositionRows = {
        ...cachedPositionRows,
        [positionId]: rows,
    };
    return rows;
}

export function getDerivedPositionKpiSnapshotSummaries(forceReload = false): DerivedSnapshotSummary[] {
    if (!forceReload && cachedSnapshotSummaries) {
        return cachedSnapshotSummaries;
    }

    cachedSnapshotSummaries = loadSnapshotSummariesFromDisk();
    return cachedSnapshotSummaries;
}

export function hasDerivedPositionKpiPositionIndex(positionId: PositionId): boolean {
    const fs = getNodeFs();
    return fs.existsSync(path.join(POSITION_INDEX_ROOT, `${positionId}.json`));
}

export function getDerivedPositionKpiRoot(): string {
    return DERIVED_ROOT;
}

export function getDerivedPositionKpiPositionIndexRoot(): string {
    return POSITION_INDEX_ROOT;
}
