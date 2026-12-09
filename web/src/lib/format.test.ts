import { describe, expect, it } from "vitest";
import { formatCountdown, formatMoney, secondsUntil } from "./format";

describe("format", () => {
  it("formats VND", () => {
    expect(formatMoney(2_500_000)).toContain("2.500.000");
    expect(formatMoney(2_500_000)).toContain("₫");
  });

  it("formats countdown", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(65)).toBe("01:05");
    expect(formatCountdown(-3)).toBe("00:00");
    expect(formatCountdown(90_000)).toBe("1 ngày 1 giờ");
    expect(formatCountdown(3_900)).toBe("1 giờ 5 phút");
  });

  it("computes seconds until", () => {
    const now = new Date("2026-01-01T00:00:00Z").getTime();
    expect(secondsUntil("2026-01-01T00:01:05Z", now)).toBe(65);
    expect(secondsUntil("2025-01-01T00:00:00Z", now)).toBe(0);
  });
});
