/** Dọn transaction OAuth ngay lúc khởi động và định kỳ trong vòng đời API. */
export function createMailCleanup(cleanup: () => Promise<void>, everyMs = 60_000,
  schedule: (work: () => void, ms: number) => NodeJS.Timeout = setInterval) {
  let timer: NodeJS.Timeout | undefined;
  return {
    async start() {
      await cleanup();
      if (timer) return;
      timer = schedule(() => { void cleanup().catch(() => console.error("Mail OAuth cleanup failed")); }, everyMs);
      timer.unref();
    },
    stop() { if (timer) clearInterval(timer); timer = undefined; },
  };
}
