export const ZONE_ACCENTS: Record<string, string> = {
  A: "#2F5D8A",
  B: "#F2B705",
  C: "#00695C",
  D: "#6A1B9A",
  VIP: "#9A5B2A",
  GA: "#2E7D32",
};

export const ZONE_ORDER = ["A", "B", "C", "D", "VIP", "GA"] as const;

export const ZONE_LABELS: Record<string, string> = {
  A: "Khán đài A",
  B: "Khán đài B",
  C: "Khán đài C",
  D: "Khán đài D",
  VIP: "Khu VIP",
  GA: "Khu GA",
};

const CATEGORY_MATCHES: Array<{ terms: string[]; code: string }> = [
  { terms: ["nhạc", "concert", "music", "live", "show"], code: "A" },
  { terms: ["thể thao", "sport", "bóng", "football"], code: "C" },
  { terms: ["hài", "kịch", "sân khấu", "theatre", "theater"], code: "D" },
  { terms: ["lễ hội", "festival", "hội chợ"], code: "B" },
  { terms: ["ẩm thực", "food", "gastronomy"], code: "B" },
  { terms: ["gia đình", "family", "thiếu nhi", "kids"], code: "GA" },
  { terms: ["vip", "gala", "premium"], code: "VIP" },
];

export function zoneAccent(code?: string | null): string {
  if (!code) return ZONE_ACCENTS.A ?? "#1E3A5F";
  return ZONE_ACCENTS[code] ?? "#1E3A5F";
}

export function zoneAccentSafe(code?: string | null): string {
  return zoneAccent(code);
}

export function accentInk(accent: string): string {
  return accent === ZONE_ACCENTS.B ? "#0B1B2B" : "#FFFFFF";
}

export function withAlpha(hex: string, alpha: string): string {
  return `${hex}${alpha}`;
}

export function categoryAccent(
  category?: string | null,
  fallbackIndex = 0,
): string {
  const normalized = (category ?? "").toLocaleLowerCase("vi");
  for (const match of CATEGORY_MATCHES) {
    if (match.terms.some((term) => normalized.includes(term))) {
      return zoneAccent(match.code);
    }
  }
  return zoneAccent(ZONE_ORDER[fallbackIndex % ZONE_ORDER.length]);
}
