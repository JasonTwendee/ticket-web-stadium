"use client";

import { useEffect, useMemo, useState } from "react";
import { formatCountdown } from "@/lib/format";

export function Countdown({
  target,
  serverTime,
  prefix = "Còn",
  expiredLabel = "Đã hết",
}: {
  target: string;
  serverTime?: string;
  prefix?: string;
  expiredLabel?: string;
}) {
  const offset = useMemo(() => {
    if (!serverTime) return 0;
    return new Date(serverTime).getTime() - Date.now();
  }, [serverTime]);
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.floor((new Date(target).getTime() - Date.now()) / 1000)),
  );

  useEffect(() => {
    const tick = () => {
      const now = Date.now() + offset;
      setRemaining(Math.max(0, Math.floor((new Date(target).getTime() - now) / 1000)));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [target, offset]);

  return (
    <span aria-live="polite" className="tabular-nums">
      {remaining > 0 ? `${prefix} ${formatCountdown(remaining)}` : expiredLabel}
    </span>
  );
}
