const preferenceKey = "nexora:preferences:v1";
export type Theme = "dark" | "light";

function readPreferences(): Record<string, unknown> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(preferenceKey) ?? "null");
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

export function readThemePreference(): Theme {
  return readPreferences().theme === "light" ? "light" : "dark";
}

export function saveThemePreference(theme: Theme): void {
  localStorage.setItem(preferenceKey, JSON.stringify({ ...readPreferences(), theme }));
}

export function readLoginAnimationPreference(): boolean {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(preferenceKey) ?? "null");
    if (stored && typeof stored === "object" && "loginAnimation" in stored && typeof stored.loginAnimation === "boolean") {
      return stored.loginAnimation;
    }
  } catch {
    // Use the default if storage is unavailable or the saved data is invalid.
  }
  return true;
}

export function saveLoginAnimationPreference(enabled: boolean): void {
  localStorage.setItem(preferenceKey, JSON.stringify({ ...readPreferences(), loginAnimation: enabled }));
}
