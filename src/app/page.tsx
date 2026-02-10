"use client";

import { LEAGUES } from "@/constants/leagues";
import { motion } from "framer-motion";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export default function HomePage() {
  return (
    <div className="space-y-8 pb-12">
      {/* Header Section */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">
            Football Scouting <span className="text-brentford-red">Intelligence</span>
          </h2>
          <p className="mt-2 text-lg text-gray-600 max-w-2xl">
            Select a league to dive deep into analytics, standings, and player performance metrics.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-gray-500">
          <span className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse" />
          Live Scouting Feed Active
        </div>
      </section>

      {/* Leagues Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {LEAGUES.map((league, index) => (
          <motion.div
            key={league.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.03 }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
          >
            <Link
              href={`/league/${league.id}`}
              className="group relative block bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-2xl hover:border-brentford-red transition-all duration-500 overflow-hidden"
            >
              {/* Card Header Accent - Gradient for the Bees */}
              <div className="h-1.5 w-full bg-gray-50 group-hover:bg-gradient-to-r group-hover:from-brentford-red group-hover:via-brentford-yellow group-hover:to-brentford-black transition-all duration-500" />

              <div className="p-6 flex items-start gap-4 h-full relative z-10">
                <div className="flex-shrink-0 relative">
                  <div className="w-14 h-14 bg-gray-50 rounded-xl flex items-center justify-center border border-gray-100 group-hover:scale-110 group-hover:rotate-3 group-hover:border-brentford-yellow transition-all duration-500 overflow-hidden">
                    {league.flagUrl ? (
                      <img src={league.flagUrl} alt={league.country} className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all" />
                    ) : (
                      <span className="text-3xl grayscale group-hover:grayscale-0 transition-all">{league.flag}</span>
                    )}
                  </div>
                  {/* Small League Badge Overlay */}
                  <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-white rounded-lg shadow-lg border border-gray-100 flex items-center justify-center p-1 group-hover:scale-110 transition-transform duration-500">
                    <img src={league.logo} alt={league.name} className="w-full h-full object-contain" />
                  </div>
                </div>

                <div className="flex-1 min-w-0 ml-2">
                  <h3 className="font-extrabold text-gray-900 group-hover:text-brentford-red transition-colors truncate">
                    {league.name}
                  </h3>
                  <p className="text-sm text-gray-500 font-bold group-hover:text-brentford-black transition-colors">
                    {league.country}
                  </p>

                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 group-hover:text-gray-900">
                      View Analytics
                    </span>
                    <div className="w-6 h-6 rounded-full bg-gray-50 flex items-center justify-center group-hover:bg-brentford-yellow group-hover:text-black transition-all duration-500 shadow-sm group-hover:shadow-md">
                      <ChevronRight size={14} className="transform group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Background Accent Glow */}
              <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-brentford-yellow/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
