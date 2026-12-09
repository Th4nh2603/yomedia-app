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

export function signInEntryUrl(returnTo?: string): string {
  const params = new URLSearchParams({ sign_in: "1" });
  if (returnTo) params.set("redirect_url", returnTo);
  return import.meta.env.BASE_URL + "?" + params.toString();
}

export function appRouteUrl(path: string): string {
  return import.meta.env.BASE_URL + "#" + path;
}
