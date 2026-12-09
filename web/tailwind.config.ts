import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        action: "#1E3A5F",
        "action-focus": "#FFB703",
        "action-dark": "#8FB3D9",
        gold: "#D4AF37",
        "gold-soft": "#E8C86A",
        "gold-deep": "#8A6500",
        midnight: "#0B1B2B",
        "midnight-soft": "#13273A",
        ink: "#0B1B2B",
        "ink-soft": "#3B4A5A",
        parchment: "#F7F3EA",
        pearl: "#FFFDF7",
        cream: "#FBF7EF",
        hairline: "#E3DACB",
        "hairline-strong": "#D2C4B2",
        "tile-1": "#0B1B2B",
        "tile-2": "#102A43",
        "tile-3": "#050D15",
        "ink-muted": "#5F6B76",
        "ink-muted-80": "#3B4A5A",
        jade: "#00695C",
        violet: "#6A1B9A",
        sunset: "#9A5B2A",
        leaf: "#2E7D32",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        display: ["var(--font-display)"],
      },
      maxWidth: {
        text: "980px",
        wide: "1200px",
      },
      borderRadius: {
        utility: "8px",
        pearl: "11px",
        card: "18px",
      },
      spacing: {
        section: "80px",
      },
    },
  },
  plugins: [],
};

export default config;
