"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Home,
    BarChart3,
    LayoutGrid,
    UserRoundCheck,
    Percent,
    Trophy,
    Menu,
    X
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { SafeImage } from "@/components/common/SafeImage";

const NAV_ITEMS = [
    { name: "Home", href: "/", icon: Home },
    { name: "Accumulated Metrics", href: "/metrics", icon: BarChart3 },
    { name: "Position KPI Cards", href: "/kpis", icon: LayoutGrid },
    { name: "Subjective Ratings", href: "/subjective", icon: UserRoundCheck },
    { name: "Hybrid Rating", href: "/hybrid", icon: Percent },
    { name: "Best 11", href: "/best-11", icon: Trophy },
];

export function Sidebar() {
    const pathname = usePathname();
    const [isOpen, setIsOpen] = useState(false);

    return (
        <>
            {/* Menu Toggle */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="fixed top-5 left-5 z-50 p-2.5 bg-brentford-red text-white rounded-md shadow-lg shadow-red-200 transition-colors hover:bg-brentford-red-dark"
                aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={isOpen}
                type="button"
            >
                {isOpen ? <X size={24} /> : <Menu size={24} />}
            </button>

            {/* Sidebar Overlay */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/40 z-40"
                    onClick={() => setIsOpen(false)}
                    aria-hidden="true"
                />
            )}

            {/* Sidebar Container */}
            <aside className={cn(
                "fixed top-0 left-0 h-full w-64 bg-sidebar-bg border-r border-gray-200 z-45 transition-transform duration-300 ease-in-out",
                isOpen ? "translate-x-0" : "-translate-x-full"
            )}
                aria-hidden={!isOpen}
            >
                <div className="flex flex-col h-full">
                    {/* Logo Section */}
                    <div className="pt-6 pb-0 px-4 flex items-center justify-center">
                        <SafeImage
                            src="/logos/logo.png"
                            alt="Brentford Scouting"
                            className="w-full h-auto max-h-32 object-contain"
                        />
                    </div>

                    {/* Navigation Links */}
                    <nav className="flex-1 p-4 space-y-2">
                        {NAV_ITEMS.map((item) => {
                            const isActive = pathname === item.href;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setIsOpen(false)}
                                    className={cn(
                                        "group flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-300 font-bold",
                                        isActive
                                            ? "bg-brentford-red text-white shadow-lg shadow-red-200 translate-x-1"
                                            : "text-gray-600 hover:bg-red-50 hover:text-brentford-red"
                                    )}
                                >
                                    <item.icon size={20} className={cn(
                                        "transition-colors duration-300",
                                        isActive ? "text-white" : "group-hover:text-brentford-red"
                                    )} />
                                    <span>{item.name}</span>
                                    {isActive && (
                                        <div className="ml-auto w-1.5 h-1.5 bg-brentford-yellow rounded-full shadow-[0_0_8px_rgba(251,179,22,0.8)] animate-pulse" />
                                    )}
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Footer Decoration */}
                    <div className="p-6 border-t mt-auto">
                        <div className="h-1.5 w-full bg-gradient-to-r from-brentford-red via-brentford-yellow to-brentford-red rounded-full opacity-50" />
                        <p className="text-[10px] text-center mt-2 text-muted-foreground">© 2026 Brentford FC Analytics</p>
                    </div>
                </div>
            </aside>
        </>
    );
}
