import { useCallback, useEffect, useState } from "react";
import { THEME_KEY } from "./theme-script";

export type ThemePref = "light" | "dark" | "system";

export { THEME_KEY };

const readPref = (): ThemePref => {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
};

const systemIsDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

const apply = (pref: ThemePref) => {
  const dark = pref === "dark" || (pref === "system" && systemIsDark());
  document.documentElement.classList.toggle("dark", dark);
  return dark;
};

/** Theme preference plus whether dark mode is showing right now. */
export function useTheme() {
  const [pref, setPrefState] = useState<ThemePref>(readPref);
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains("dark"));

  const setPref = useCallback((next: ThemePref) => {
    setPrefState(next);
    try {
      if (next === "system") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, next);
    } catch {
      /* ignore */
    }
    setIsDark(apply(next));
  }, []);

  // Follow the phone/laptop setting live while on "system".
  useEffect(() => {
    if (pref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setIsDark(apply("system"));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

  return { pref, setPref, isDark };
}
