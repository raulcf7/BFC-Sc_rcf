export default function PositionDetailLoading() {
    return (
        <div className="space-y-8 pb-12">
            <section className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
                <div>
                    <div className="h-4 w-28 animate-pulse rounded-full bg-red-50" />
                    <div className="mt-5 h-10 w-72 animate-pulse rounded-2xl bg-gray-100" />
                    <div className="mt-4 h-5 w-[36rem] max-w-full animate-pulse rounded-full bg-gray-100" />
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, index) => (
                        <div key={index} className="h-16 w-28 animate-pulse rounded-2xl bg-gray-100" />
                    ))}
                </div>
            </section>
            <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-xl">
                <div className="h-9 w-full animate-pulse rounded-full bg-gray-100" />
                <div className="mt-5 h-20 w-full animate-pulse rounded-3xl bg-gray-50" />
            </section>
            <section className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-xl">
                <div className="h-96 animate-pulse bg-gray-50" />
            </section>
        </div>
    );
}
