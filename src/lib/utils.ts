import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

export function getRatingColor(rating: number) {
    if (rating >= 8.0) return 'bg-[#3b82f6] text-white'; // Lighter blue (blue-500)
    if (rating >= 7.0) return 'bg-[#22c55e] text-white';
    if (rating >= 6.0) return 'bg-[#f97316] text-white'; // Orange
    return 'bg-[#ef4444] text-white'; // Red
}

export function normalizeTeamName(name: string): string {
    if (!name) return '';
    return name
        .toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove accents
        .replace(/ß/g, 'ss') // Fixes Preußen -> Preussen
        .replace(/\bm'?gladbach\b/g, 'monchengladbach')
        .replace(/\bpreu[ßs]+en\b/g, 'preussen')
        .replace(/\bhamkam\b/g, 'hamarkameratene') // Norwegian alias
        .replace(/\batletico mineiro\b/g, 'atletico mg') // Brazil alias
        .replace(/\bred bull\b/g, 'redbull')
        .replace(/\brb\b/g, 'redbull')
        .replace(/\b(ac|as|sc|us|sv|vfb|vfl|fsv|tsg|spvgg|ik|aif|ff|bk|if|ifk|bois|fk)\b/g, '')
        .replace(/\b(fc|cf|ud|cd|rc|afc|de|la|the|club|1|af)\b/g, '') // remove non-distinguishing words
        .replace(/\bmoscow\b/g, 'moskva') // handle Russian team names translation
        .replace(/\bolympiakos\b/g, 'olympiacos') // handle Greek c/k transliteration
        .replace(/\bdynamo\b/g, 'dinamo') // handle dynamo/dinamo transliteration
        .replace(/[^a-z0-9]/g, ''); // remove spaces and punctuation
}
