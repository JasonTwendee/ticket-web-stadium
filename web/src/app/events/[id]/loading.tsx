import { Skeleton } from "@/components/ui/loading";

export default function EventLoading() {
  return (
    <>
      <section className="relative isolate flex min-h-[680px] items-end overflow-hidden bg-tile-1 pb-14 pt-28 text-cream sm:min-h-[760px] sm:pb-20 sm:pt-36">
        <div className="absolute inset-0 bg-gradient-to-b from-[#07121C]/85 via-[#0B1B2B]/85 to-[#0B1B2B]" />
        <div className="relative container-wide">
          <Skeleton className="h-3 w-28 bg-white/10" />
          <Skeleton className="mt-6 h-16 w-3/4 bg-white/10" />
          <Skeleton className="mt-5 h-4 w-1/2 bg-white/10" />
          <div className="mt-8 flex gap-3">
            <Skeleton className="h-12 w-36 rounded-full bg-white/10" />
            <Skeleton className="h-12 w-32 rounded-full bg-white/10" />
          </div>
          <div className="mt-12 grid max-w-[760px] grid-cols-3 gap-4 border-t border-gold/25 pt-7">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index}>
                <Skeleton className="h-8 w-24 bg-white/10" />
                <Skeleton className="mt-3 h-2 w-16 bg-white/10" />
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="tile tile-parchment">
        <div className="container-wide grid gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-4 h-12 w-2/3" />
            <Skeleton className="mt-5 h-24 w-full" />
            <div className="mt-8 grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-24 w-full rounded-card" />
              ))}
            </div>
          </div>
          <Skeleton className="h-[360px] w-full rounded-card" />
        </div>
      </section>
    </>
  );
}
