export default function KPIsLoading() {
    return (
        <div className="space-y-8 pb-12">
            <section className="rounded-3xl border border-gray-100 bg-white px-8 py-10 shadow-xl">
                <div className="h-5 w-32 animate-pulse rounded-full bg-red-50" />
                <div className="mt-5 h-10 w-80 max-w-full animate-pulse rounded-2xl bg-gray-100" />
                <div className="mt-4 h-5 w-[32rem] max-w-full animate-pulse rounded-full bg-gray-100" />
            </section>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                    <div key={index} className="rounded-3xl border border-gray-100 bg-white p-7 shadow-sm">
                        <div className="h-4 w-28 animate-pulse rounded-full bg-red-50" />
                        <div className="mt-5 h-8 w-40 animate-pulse rounded-xl bg-gray-100" />
                        <div className="mt-4 h-16 w-full animate-pulse rounded-2xl bg-gray-50" />
                    </div>
                ))}
            </div>
        </div>
    );
}
