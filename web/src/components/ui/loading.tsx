import type { ReactNode } from "react";

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`loading-spinner inline-block h-5 w-5 rounded-full border-2 border-[#D4AF37]/30 border-t-[#D4AF37] ${className}`}
    />
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton block ${className}`} />;
}

export function PageLoader({
  label = "Đang tải",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center gap-3 py-12 ${className}`}
    >
      <Spinner />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function LoadingCard({ children }: { children?: ReactNode }) {
  return (
    <div className="rounded-card border border-hairline bg-white p-6">
      {children ?? (
        <div className="space-y-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}
    </div>
  );
}
