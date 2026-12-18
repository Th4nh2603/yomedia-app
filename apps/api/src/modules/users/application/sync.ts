export interface Account {
  id: string;
  primaryEmailAddressId: string | null;
  emailAddresses: { id: string; emailAddress: string }[];
  firstName: string | null;
  lastName: string | null;
  imageUrl: string;
  banned: boolean;
  locked: boolean;
  lastSignInAt: number | null;
  updatedAt: number;
}

export function profile(user: Account) {
  return {
    clerkUserId: user.id,
    email: user.emailAddresses.find(e => e.id === user.primaryEmailAddressId)?.emailAddress ?? null,
    fullName: [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || null,
    avatarUrl: user.imageUrl || null,
    status: user.banned || user.locked ? "DISABLED" as const : "ACTIVE" as const,
    lastLoginAt: user.lastSignInAt == null ? null : new Date(user.lastSignInAt),
    clerkUpdatedAt: new Date(user.updatedAt)
  };
}
export type Profile = ReturnType<typeof profile>;
export interface Profiles {
  save(data: Profile): Promise<void>;
  remove(id: string): Promise<void>;
}

export function createUserSync(repo: Profiles, fetchUser: (id: string) => Promise<Account>) {
  const sessions = new Map<string, number>();
  const pending = new Map<string, Promise<void>>();
  async function refresh(id: string) {
    await repo.save(profile(await fetchUser(id)));
  }
  return {
    refresh,
    remove: repo.remove,
    async onSession(id: string, sessionId: string) {
      const key = id + ":" + sessionId;
      if ((sessions.get(key) ?? 0) > Date.now()) return;
      if (pending.has(key)) return pending.get(key);
      const job = refresh(id).then(() => {
        if (sessions.size >= 2000) sessions.delete(sessions.keys().next().value!);
        sessions.set(key, Date.now() + 300000);
      }).finally(() => pending.delete(key));
      pending.set(key, job);
      return job;
    }
  };
}
export type UserSync = ReturnType<typeof createUserSync>;

export async function backfill(repo: Profiles, page: (offset: number, limit: number) =>
  Promise<{ data: Account[]; totalCount: number }>) {
  let offset = 0;
  for (;;) {
    const { data, totalCount } = await page(offset, 100);
    for (const user of data) await repo.save(profile(user));
    offset += data.length;
    if (offset >= totalCount) return offset;
    if (!data.length) throw new Error("Incomplete Clerk listing");
  }
}
