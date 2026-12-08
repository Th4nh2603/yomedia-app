export function returnPath(raw: string | null, origin: string, signInUrl: string, supportedPaths: readonly string[]): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/uploads";
  try {
    const url = new URL(raw, origin);
    const normalized = url.pathname.replace(/\/+$/, "").toLowerCase() || "/";
    const authPath = signInUrl.toLowerCase();
    if (url.origin !== origin || normalized === authPath || normalized.startsWith(authPath + "/")) return "/uploads";
    return supportedPaths.includes(normalized) ? url.pathname + url.search + url.hash : "/uploads";
  } catch {
    return "/uploads";
  }
}
