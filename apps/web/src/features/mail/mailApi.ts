const origin = import.meta.env.VITE_API_ORIGIN ?? "http://localhost:3001";

export type Address = { name?: string; address?: string };
export type MailRow = { id: string; subject: string; from: Address | null; to: Address[]; receivedAt: string | null; sentAt: string | null; isRead: boolean };
export type MailDetail = MailRow & { replyTo: Address[]; cc: Address[]; body: string };
export type MailAccount = { connected: false } | { connected: true; label: string; tenantId: string };
export type MailPage = { rows: MailRow[]; cursor: string | null };

export class MailApiError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, status: number) { super(code); this.code = code; this.status = status; }
}

export async function mailRequest<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(origin + path, {
    ...options,
    credentials: "include",
    headers: { Authorization: `Bearer ${token}`, ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string };
    throw new MailApiError(body.error ?? "mail_request_failed", response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
