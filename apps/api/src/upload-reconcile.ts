import { createDatabase } from "./db/index.js";
import { reconcileUploads } from "./modules/uploads/infrastructure/reconcile.js";

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== "--apply")) {
  console.error("Usage: upload-reconcile [--apply]");
  process.exit(1);
}
const apply = args[0] === "--apply";
const { db, closeDatabase } = createDatabase();
try {
  const result = await reconcileUploads(db, apply, (id, action) => console.log(id + " " + action));
  console.log((apply ? "Apply" : "Preview") + ": " + result.candidates + " candidate(s), up to 100 per run.");
  if (result.failed) process.exitCode = 1;
} catch {
  console.error("Unable to reconcile uploads");
  process.exitCode = 1;
} finally { await closeDatabase(); }
