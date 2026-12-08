import { Client } from "pg";

// A short-lived PostgreSQL session owns the advisory lock. SFTP runs outside a SQL transaction.
export async function withUploadLock<T>(id: string, action: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> {
  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000, query_timeout: 5000 });
  const controller = new AbortController();
  client.on("error", () => controller.abort());
  client.on("end", () => controller.abort());
  try {
    await client.connect();
    const result = await client.query<{ locked: boolean }>(
      "SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS locked", [id]
    );
    controller.signal.throwIfAborted();
    if (result.rows[0]?.locked) return await action(controller.signal);
  } finally { await client.end().catch(() => {}); }
}
