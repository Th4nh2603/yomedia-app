import { createDatabase } from "./db/index.js";

const [action, userId, ...extra] = process.argv.slice(2);
const validUser = typeof userId === "string" && /^user_[a-zA-Z0-9]{1,128}$/.test(userId);
if (extra.length || !(action === "list" && userId === undefined || (action === "grant" || action === "revoke") && validUser)) {
  console.error("Usage: upload-access list | grant <clerk-user-id> | revoke <clerk-user-id>");
  process.exit(1);
}
const { db, closeDatabase } = createDatabase();
try {
  if (action === "list") {
    for (const row of await db.uploadAccess.findMany({ orderBy: { userId: "asc" } })) console.log(row.userId);
  } else if (action === "grant") {
    await db.uploadAccess.createMany({ data: { userId }, skipDuplicates: true });
    console.log("Upload access granted");
  } else {
    await db.uploadAccess.deleteMany({ where: { userId } });
    console.log("Upload access revoked");
  }
} catch {
  console.error("Unable to update or read upload access");
  process.exitCode = 1;
} finally { await closeDatabase(); }
