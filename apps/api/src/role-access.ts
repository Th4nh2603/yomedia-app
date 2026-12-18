import { userRoles } from "./modules/users/infrastructure/roles.js";
import { profile } from "./modules/users/application/sync.js";
import { profiles } from "./modules/users/infrastructure/repository.js";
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
const roles = userRoles(db);
try {
  if (action === "list-admins") {
    for (const admin of await roles.list()) console.log(admin.clerkUserId);
  } else if (action === "grant-admin") {
    const account = profile(await clerkClient.users.getUser(userId));
    if (account.status !== "ACTIVE") throw new Error("Inactive Clerk account");
    if (!await db.user.findUnique({ where: { clerkUserId: userId }, select: { id: true } })) {
      await profiles(db).save(account);
    }
    await roles.grant(userId);
    console.log("Admin role granted");
  } else {
    await roles.revoke(userId);
    console.log("Admin role revoked");
  }
} catch {
  console.error("Unable to update or read admin roles");
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
