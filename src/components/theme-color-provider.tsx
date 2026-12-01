"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  DEFAULT_THEME_COLOR_KEY,
  THEME_COLOR_STORAGE_KEY,
  getThemeColorPreset,
} from "@/lib/theme-colors";

interface ThemeColorContextValue {
  colorKey: string;
  setColorKey: (key: string) => void;
}

const ThemeColorContext = createContext<ThemeColorContextValue>({
  colorKey: DEFAULT_THEME_COLOR_KEY,
  setColorKey: () => {},
});

export function useThemeColor() {
  return useContext(ThemeColorContext);
}

export function ThemeColorProvider({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const [colorKey, setColorKeyState] = useState(DEFAULT_THEME_COLOR_KEY);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = window.localStorage.getItem(THEME_COLOR_STORAGE_KEY);
      if (stored) setColorKeyState(stored);
    } catch {
      // localStorage unavailable (private mode, blocked) — keep default
    }
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const preset = getThemeColorPreset(colorKey);
    const variant = resolvedTheme === "dark" ? preset.dark : preset.light;
    const root = document.documentElement;
    root.style.setProperty("--primary", variant.primary);
    root.style.setProperty("--primary-foreground", variant.primaryForeground);
    root.style.setProperty("--ring", variant.primary);
  }, [colorKey, resolvedTheme, mounted]);

  function setColorKey(key: string) {
    setColorKeyState(key);
    try {
      window.localStorage.setItem(THEME_COLOR_STORAGE_KEY, key);
    } catch {
      // ignore — the choice just won't persist across reloads
    }
  }

  return (
    <ThemeColorContext.Provider value={{ colorKey, setColorKey }}>{children}</ThemeColorContext.Provider>
  );
}
