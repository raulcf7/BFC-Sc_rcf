"use client";

export default function KPIsError({ reset }: { reset: () => void }) {
    return (
        <div className="rounded-3xl border border-red-100 bg-white p-10 text-center shadow-xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-xl font-black text-brentford-red">
                !
            </div>
            <h2 className="mt-5 text-2xl font-black text-gray-900">Position KPIs could not load</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm font-bold leading-6 text-gray-500">
                The UI is ready, but the derived snapshot or server-side KPI service failed while loading.
            </p>
            <button
                onClick={reset}
                className="mt-6 rounded-2xl bg-brentford-red px-6 py-3 text-sm font-black uppercase tracking-widest text-white shadow-lg shadow-red-100 transition hover:bg-brentford-black"
            >
                Try again
            </button>
        </div>
    );
}
