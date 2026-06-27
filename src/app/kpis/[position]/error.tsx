"use client";

import Link from "next/link";

export default function PositionDetailError({ reset }: { reset: () => void }) {
    return (
        <div className="rounded-3xl border border-red-100 bg-white p-10 text-center shadow-xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-xl font-black text-brentford-red">
                !
            </div>
            <h2 className="mt-5 text-2xl font-black text-gray-900">Position detail could not load</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm font-bold leading-6 text-gray-500">
                The selected position, normalization method or derived snapshot could not be resolved.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                    onClick={reset}
                    className="rounded-2xl bg-brentford-red px-6 py-3 text-sm font-black uppercase tracking-widest text-white shadow-lg shadow-red-100 transition hover:bg-brentford-black"
                >
                    Try again
                </button>
                <Link
                    href="/kpis"
                    className="rounded-2xl border border-gray-100 bg-white px-6 py-3 text-sm font-black uppercase tracking-widest text-gray-500 transition hover:border-brentford-yellow hover:text-brentford-red"
                >
                    Back to cards
                </Link>
            </div>
        </div>
    );
}
