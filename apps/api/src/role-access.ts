import { clerkClient } from "@clerk/express";
import { createDatabase } from "./db/index.js";

const [action, userId, ...extra] = process.argv.slice(2);
const validUser = typeof userId === "string" && /^user_[a-zA-Z0-9]{1,128}$/.test(userId);
if (extra.length || !(action === "list-admins" && userId === undefined ||
  (action === "grant-admin" || action === "revoke-admin") && validUser)) {
  console.error("Usage: role-access list-admins | grant-admin <clerk-user-id> | revoke-admin <clerk-user-id>");
  process.exit(1);
}

const { db, closeDatabase } = createDatabase();
try {
  if (action === "list-admins") {
    const admins = await db.userRole.findMany({ where: { role: "ADMIN" }, orderBy: { userId: "asc" } });
    for (const admin of admins) console.log(admin.userId);
  } else if (action === "grant-admin") {
    await clerkClient.users.getUser(userId);
    await db.userRole.createMany({ data: { userId, role: "ADMIN" }, skipDuplicates: true });
    console.log("Admin role granted");
  } else {
    await db.userRole.deleteMany({ where: { userId, role: "ADMIN" } });
    console.log("Admin role revoked");
  }
} catch {
  console.error("Unable to update or read admin roles");
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
