import { Directory } from "@yomedia-app/shared";

// Each base corresponds to the connection's configured SFTP manager root.
export function createDemoSource(config?: string) {
  const bases = new Map<string, string>();
  const values: unknown = config?.trim() ? JSON.parse(config) : { env: "https://media.yomedia.vn" };
  if (!values || typeof values !== "object" || Array.isArray(values)) throw Error("Invalid SFTP_PUBLIC_BASES");
  for (const [server, base] of Object.entries(values)) {
    const url = typeof base === "string" && URL.parse(base);
    if (!url || url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
      throw Error("Invalid public URL in SFTP_PUBLIC_BASES");
    bases.set(server, url.href.replace(/\/+$/, ""));
  }
  return (server: string, directory: string) => {
    const base = bases.get(server);
    if (!base || !Directory.safeParse(directory).success) return undefined;
    return base + (directory === "/" ? "" : directory.split("/").map(encodeURIComponent).join("/"));
  };
}
