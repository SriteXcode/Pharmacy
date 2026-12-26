export type ThemePresetKey =
  | "lime"
  | "clinical-blue"
  | "emerald-care"
  | "royal-indigo"
  | "warm-amber"
  | "custom";

export type LayoutVariantKey =
  | "modern-cards"
  | "clinical-table"
  | "compact-mobile";

export interface ThemePalette {
  heroFrom: string;
  heroTo: string;
  heroText: string;
  darkAccent: string;
  softBg: string;
  softBorder: string;
  badgeText: string;
}

export const THEME_PRESETS: Record<
  Exclude<ThemePresetKey, "custom">,
  { label: string; palette: ThemePalette }
> = {
  lime: {
    label: "Signature Lime & Forest",
    palette: {
      heroFrom: "#A7EC68",
      heroTo: "#84D83B",
      heroText: "#0D2709",
      darkAccent: "#143310",
      softBg: "#F7FEE7",
      softBorder: "#BBF7D0",
      badgeText: "#15803D",
    },
  },
  "clinical-blue": {
    label: "Clinical Blue (Hospital)",
    palette: {
      heroFrom: "#93C5FD",
      heroTo: "#3B82F6",
      heroText: "#0F172A",
      darkAccent: "#1E3A8A",
      softBg: "#EFF6FF",
      softBorder: "#BFDBFE",
      badgeText: "#1D4ED8",
    },
  },
  "emerald-care": {
    label: "Emerald & Deep Teal",
    palette: {
      heroFrom: "#6EE7B7",
      heroTo: "#10B981",
      heroText: "#022C22",
      darkAccent: "#064E3B",
      softBg: "#ECFDF5",
      softBorder: "#A7F3D0",
      badgeText: "#047857",
    },
  },
  "royal-indigo": {
    label: "Royal Indigo & Slate",
    palette: {
      heroFrom: "#C7D2FE",
      heroTo: "#6366F1",
      heroText: "#1E1B4B",
      darkAccent: "#312E81",
      softBg: "#EEF2FF",
      softBorder: "#C7D2FE",
      badgeText: "#4338CA",
    },
  },
  "warm-amber": {
    label: "Warm Saffron & Charcoal",
    palette: {
      heroFrom: "#FDE68A",
      heroTo: "#F59E0B",
      heroText: "#271A04",
      darkAccent: "#78350F",
      softBg: "#FFFBEB",
      softBorder: "#FDE68A",
      badgeText: "#B45309",
    },
  },
};

export const LAYOUT_VARIANTS: {
  key: LayoutVariantKey;
  label: string;
  description: string;
}[] = [
  {
    key: "modern-cards",
    label: "Modern Cards",
    description:
      "Hero banner with floating pharmacist card, 4-column stock grid, and pastel licence cards.",
  },
  {
    key: "clinical-table",
    label: "Clinical Inspector Table",
    description:
      "Hospital-style compliance table view by default with prominent PTR/PTC/MRP & side-by-side credentials.",
  },
  {
    key: "compact-mobile",
    label: "Compact Quick-Scan",
    description:
      "Streamlined compact header & dense medicine list optimized for instant mobile QR scans.",
  },
];

export function resolvePharmacyPalette(input: {
  themePreset?: string;
  themeColor?: string;
  customPalette?: Partial<ThemePalette> | null;
}): ThemePalette {
  const preset = input.themePreset as ThemePresetKey | undefined;
  if (preset && preset !== "custom" && THEME_PRESETS[preset]) {
    return THEME_PRESETS[preset].palette;
  }

  const base = THEME_PRESETS.lime.palette;
  if (preset === "custom" && input.customPalette) {
    return {
      heroFrom: input.customPalette.heroFrom || base.heroFrom,
      heroTo: input.customPalette.heroTo || base.heroTo,
      heroText: input.customPalette.heroText || base.heroText,
      darkAccent: input.customPalette.darkAccent || base.darkAccent,
      softBg: input.customPalette.softBg || base.softBg,
      softBorder: input.customPalette.softBorder || base.softBorder,
      badgeText: input.customPalette.badgeText || base.badgeText,
    };
  }

  return base;
}
