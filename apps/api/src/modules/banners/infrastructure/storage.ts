import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export function bannerStorage(base = process.env.BANNER_STAGING_DIR || ".banner-staging") {
  const root = resolve(base);
  function directory(id: string) {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw Error("Invalid batch ID");
    return join(root, id);
  }
  return {
    async write(id: string, buffers: Buffer[]) {
      await mkdir(root, { recursive: true, mode: 0o700 });
      const dir = directory(id);
      await mkdir(dir, { mode: 0o700 });
      for (const [index, buffer] of buffers.entries()) {
        await writeFile(join(dir, String(index)), buffer, { flag: "wx", mode: 0o600 });
      }
    },
    read: (id: string, index: number) => readFile(join(directory(id), String(index))),
    remove: (id: string) => rm(directory(id), { recursive: true, force: true })
  };
}
