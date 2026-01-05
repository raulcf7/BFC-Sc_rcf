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
            {/* Mobile Toggle */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="fixed top-4 left-4 z-50 p-2 bg-brentford-red text-white rounded-md lg:hidden"
            >
                {isOpen ? <X size={24} /> : <Menu size={24} />}
            </button>

            {/* Sidebar Overlay */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                    onClick={() => setIsOpen(false)}
                />
            )}

            {/* Sidebar Container */}
            <aside className={cn(
                "fixed top-0 left-0 h-full w-64 bg-sidebar-bg border-r border-gray-200 z-45 transition-transform duration-300 ease-in-out lg:translate-x-0",
                isOpen ? "translate-x-0" : "-translate-x-full"
            )}>
                <div className="flex flex-col h-full">
                    {/* Logo Section */}
                    <div className="p-6 border-b flex items-center gap-3">
                        <div className="w-8 h-8 bg-brentford-red rounded-full flex items-center justify-center">
                            <span className="text-white font-bold text-xs">BFC</span>
                        </div>
                        <div>
                            <h1 className="font-bold text-lg leading-tight">Brentford</h1>
                            <p className="text-xs text-muted-foreground uppercase tracking-wider">Scouting Hub</p>
                        </div>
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
                                        "flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-200 font-medium",
                                        isActive
                                            ? "bg-brentford-red text-white shadow-md shadow-red-200"
                                            : "text-gray-600 hover:bg-gray-100 hover:text-brentford-red"
                                    )}
                                >
                                    <item.icon size={20} />
                                    <span>{item.name}</span>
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
