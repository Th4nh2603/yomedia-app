/** Giới hạn gửi theo Clerk user cho backend local một process. */
export function createMailSendLimiter(now: () => number = Date.now, limit = 10, windowMs = 60_000) {
  const buckets = new Map<string, { startedAt: number; count: number }>();
  return {
    /** null nếu được phép; nếu bị chặn, trả số giây cần chờ. */
    check(userId: string): number | null {
      const time = now();
      const bucket = buckets.get(userId);
      if (!bucket || time - bucket.startedAt >= windowMs) {
        buckets.set(userId, { startedAt: time, count: 1 });
        if (buckets.size > 1000) {
          for (const [id, item] of buckets) if (time - item.startedAt >= windowMs) buckets.delete(id);
        }
        return null;
      }
      if (bucket.count >= limit) return Math.max(1, Math.ceil((bucket.startedAt + windowMs - time) / 1000));
      bucket.count++;
      return null;
    },
  };
}
