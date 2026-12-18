import { clerkClient } from "@clerk/express";
import { createDatabase } from "./db/index.js";
import { backfill } from "./modules/users/application/sync.js";
import { profiles } from "./modules/users/infrastructure/repository.js";

const { db, closeDatabase } = createDatabase();
try {
  const count = await backfill(profiles(db), (offset, limit) =>
    clerkClient.users.getUserList({ offset, limit, orderBy: "+created_at" }));
  console.log("Clerk profiles processed:", count);
} catch {
  console.error("User sync failed. Check Clerk access and database migrations.");
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
