import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { readThemePreference, saveThemePreference } from "./preferences";
import type { Theme } from "./preferences";

const ThemeContext = createContext<{ theme: Theme; setTheme: (theme: Theme) => void } | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState(readThemePreference);

  useEffect(() => {
    function syncPreference(event: StorageEvent) {
      if (event.storageArea !== localStorage || (event.key !== "nexora:preferences:v1" && event.key !== null)) return;
      const savedTheme = readThemePreference();
      document.documentElement.dataset.theme = savedTheme;
      setThemeState(savedTheme);
    }
    window.addEventListener("storage", syncPreference);
    return () => window.removeEventListener("storage", syncPreference);
  }, []);

  function setTheme(nextTheme: Theme) {
    // Save first so a storage error leaves both the selected theme and the UI unchanged.
    saveThemePreference(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    setThemeState(nextTheme);
  }

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider.");
  return context;
}
