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
