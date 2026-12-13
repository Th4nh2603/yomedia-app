export type MailIdentity = { userId: string; sessionId: string };
export type MailService = {
  connect(identity: MailIdentity): Promise<{ url: string; binding: string }>;
  callback(state: string, binding: string, code: string): Promise<void>;
  confirm(identity: MailIdentity, binding: string): Promise<{ connected: false } | { connected: true; label: string; tenantId: string }>;
  account(userId: string): Promise<{ connected: false } | { connected: true; label: string; tenantId: string }>;
  disconnect(userId: string): Promise<void>;
  list(userId: string, folder: "inbox" | "sentitems", cursor?: string): Promise<unknown>;
  detail(userId: string, id: string): Promise<unknown>;
  send(userId: string, key: string, action: "send" | "reply" | "reply-all" | "forward", id: string | undefined,
    body: { to?: string[]; cc?: string[]; subject?: string; content: string }): Promise<{ status: string }>;
  returnUrl: string;
};
