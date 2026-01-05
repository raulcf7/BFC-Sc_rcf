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
              className="group relative block bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl hover:border-brentford-red transition-all duration-300 overflow-hidden"
            >
              {/* Card Accent */}
              <div className="absolute top-0 right-0 w-16 h-16 bg-gray-50 -mr-8 -mt-8 rounded-full group-hover:bg-red-50 transition-colors" />

              <div className="p-6 flex items-start gap-4 h-full relative z-10">
                <div className="flex-shrink-0 w-14 h-14 bg-gray-50 rounded-xl flex items-center justify-center border border-gray-100 group-hover:bg-white transition-colors">
                  <span className="text-3xl grayscale group-hover:grayscale-0 transition-all">{league.flag}</span>
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-gray-900 group-hover:text-brentford-red transition-colors truncate">
                    {league.name}
                  </h3>
                  <p className="text-sm text-gray-500 font-medium">
                    {league.country}
                  </p>

                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 group-hover:text-gray-600">
                      View Analytics
                    </span>
                    <ChevronRight size={16} className="text-gray-300 group-hover:text-brentford-red transform group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              </div>

              {/* Bottom Decoration */}
              <div className="h-1 w-0 bg-brentford-red transition-all duration-300 group-hover:w-full" />
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
