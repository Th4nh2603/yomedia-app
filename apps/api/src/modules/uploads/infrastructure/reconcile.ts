import type { PrismaClient } from "@prisma/client";
import { withUploadLock } from "./lock.js";
import { removeStored } from "./storage.js";

type Report = (id: string, result: string) => void;

export async function reconcileUploads(db: PrismaClient, apply: boolean, report: Report) {
  // Give bounded scanner/SFTP operations and disconnected workers time to settle.
  const cutoff = new Date(Date.now() - 30 * 60 * 1000);
  const eligible = { status: { in: ["pending", "failed", "cleanup", "deleting"] }, updatedAt: { lt: cutoff } };
  const candidates = await db.storedUpload.findMany({
    where: eligible, orderBy: [{ updatedAt: "asc" }, { id: "asc" }], take: 100,
    select: { id: true, status: true }
  });
  let failed = 0;
  for (const candidate of candidates) {
    const label = candidate.status === "deleting" ? "finish deletion" : "clean incomplete upload";
    if (!apply) { report(candidate.id, label); continue; }
    try {
      const completed = await withUploadLock(candidate.id, async signal => {
        const row = await db.storedUpload.findFirst({ where: { id: candidate.id, ...eligible } });
        if (!row) return false;
        const status = row.status === "deleting" ? "deleting" : "cleanup";
        const claim = await db.storedUpload.updateMany({
          where: { id: row.id, status: row.status, updatedAt: row.updatedAt }, data: { status }
        });
        if (!claim.count) return false;
        await removeStored(row.storageKey, status === "cleanup", signal);
        signal.throwIfAborted();
        if (status === "deleting") {
          await db.storedUpload.updateMany({ where: { id: row.id, status }, data: { status: "deleted" } });
        } else {
          await db.storedUpload.deleteMany({ where: { id: row.id, status } });
        }
        return true;
      });
      report(candidate.id, completed ? "completed" : "skipped (active or changed)");
    } catch {
      failed++;
      report(candidate.id, "failed (retained for retry)");
    }
  }
  return { candidates: candidates.length, failed };
}
