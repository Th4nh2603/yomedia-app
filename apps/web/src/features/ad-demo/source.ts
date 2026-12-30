import type { DemoBanner } from "@yomedia-app/shared";

export function usesDeletedFile(folder: string, name: string, source: string, view: string,
  format: string, banner?: Pick<DemoBanner, "html" | "videos">) {
  const base = folder.replace(/\/+$/, "");
  if (base !== source.trim().replace(/\/+$/, "")) return false;
  const html = banner?.html ?? "index.html";
  return name === html || name === html.replace(/\.html$/i, ".js") ||
    !!banner?.videos.includes(name) || demoAsset(base, view, format, banner) === base + "/" + encodeURIComponent(name);
}

export function demoAsset(folder: string, view: string, format: string, banner?: Pick<DemoBanner, "html" | "videos">) {
  const file = view === "video" ? "make-vast.xml"
    : format === "vertical-mb" ? banner?.videos.find(name => name.toLowerCase() === "tvc.mp4") ?? banner?.videos[0] ?? "tvc.mp4"
    : banner?.html ?? "index.html";
  return folder.replace(/\/+$/, "") + "/" + encodeURIComponent(file);
}
