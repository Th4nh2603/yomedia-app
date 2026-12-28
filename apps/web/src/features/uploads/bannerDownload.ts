import { zipSync } from "fflate";

type Source = { name: string; source: string };
type Video = { name: string; blob: Blob };
type Batch = { outputs: Source[]; unchangedScripts: Source[]; previews: Source[]; videos: Video[] };

export function bannerDownload(batch: Batch) {
  const scripts = [...batch.outputs, ...batch.unchangedScripts];
  const stem = (file: Source) => file.name.replace(/\.(html|js)$/i, "").toLowerCase();
  const pairs = batch.previews.flatMap(html => scripts
    .filter(js => stem(js) === stem(html))
    .map(js => [html, js]));
  const sources = batch.previews.length === 1 && scripts.length === 1
    ? [batch.previews[0], scripts[0]]
    : pairs.length === 1 ? pairs[0] : [];
  return { sources, videos: batch.videos };
}

export function bannerFiles({ sources, videos }: ReturnType<typeof bannerDownload>) {
  const entries: File[] = [];
  const names = new Set<string>();
  function add(original: string, bytes: BlobPart) {
    let name = original;
    let suffix = 2;
    while (names.has(name.toLowerCase())) name = suffix++ + "-" + original;
    names.add(name.toLowerCase());
    entries.push(new File([bytes], name));
  }
  for (const file of sources) add(file.name, file.source);
  for (const video of videos) add(video.name, video.blob);
  return entries;
}

export async function bannerZip(plan: ReturnType<typeof bannerDownload>) {
  const entries = new Map<string, Uint8Array>();
  for (const file of bannerFiles(plan)) entries.set(file.name, new Uint8Array(await file.arrayBuffer()));
  return zipSync(Object.fromEntries(entries), { level: 0 });
}
