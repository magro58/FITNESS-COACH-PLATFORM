// Per-user accent color, layered on top of (not replacing) the light/dark
// mode toggle: each preset gives a light- and a dark-mode value for the
// app's --primary/--ring tokens, applied as inline CSS custom properties
// so they override the base theme defined in globals.css.

export interface ThemeColorPreset {
  key: string;
  label: string;
  swatch: string; // representative hex, used for the picker UI itself
  light: { primary: string; primaryForeground: string };
  dark: { primary: string; primaryForeground: string };
}

export const THEME_COLOR_PRESETS: ThemeColorPreset[] = [
  {
    key: "verde",
    label: "Verde",
    swatch: "#16a34a",
    light: { primary: "#16a34a", primaryForeground: "#ffffff" },
    dark: { primary: "#22c55e", primaryForeground: "#0b0b0b" },
  },
  {
    key: "blu",
    label: "Blu",
    swatch: "#2563eb",
    light: { primary: "#2563eb", primaryForeground: "#ffffff" },
    dark: { primary: "#3b82f6", primaryForeground: "#0b0b0b" },
  },
  {
    key: "indaco",
    label: "Indaco",
    swatch: "#4f46e5",
    light: { primary: "#4f46e5", primaryForeground: "#ffffff" },
    dark: { primary: "#818cf8", primaryForeground: "#0b0b0b" },
  },
  {
    key: "viola",
    label: "Viola",
    swatch: "#7c3aed",
    light: { primary: "#7c3aed", primaryForeground: "#ffffff" },
    dark: { primary: "#a78bfa", primaryForeground: "#0b0b0b" },
  },
  {
    key: "rosa",
    label: "Rosa",
    swatch: "#db2777",
    light: { primary: "#db2777", primaryForeground: "#ffffff" },
    dark: { primary: "#f472b6", primaryForeground: "#0b0b0b" },
  },
  {
    key: "rosso",
    label: "Rosso",
    swatch: "#dc2626",
    light: { primary: "#dc2626", primaryForeground: "#ffffff" },
    dark: { primary: "#f87171", primaryForeground: "#0b0b0b" },
  },
  {
    key: "arancione",
    label: "Arancione",
    swatch: "#ea580c",
    light: { primary: "#ea580c", primaryForeground: "#ffffff" },
    dark: { primary: "#fb923c", primaryForeground: "#0b0b0b" },
  },
  {
    key: "turchese",
    label: "Turchese",
    swatch: "#0d9488",
    light: { primary: "#0d9488", primaryForeground: "#ffffff" },
    dark: { primary: "#2dd4bf", primaryForeground: "#0b0b0b" },
  },
];

export const DEFAULT_THEME_COLOR_KEY = "verde";
export const THEME_COLOR_STORAGE_KEY = "fcp-theme-color";

export function getThemeColorPreset(key: string | null | undefined): ThemeColorPreset {
  return THEME_COLOR_PRESETS.find((p) => p.key === key) ?? THEME_COLOR_PRESETS[0];
}
