import { ConfidentialClientApplication, InteractionRequiredAuthError } from "@azure/msal-node";
import type { PrismaClient } from "@prisma/client";
import { challenge, randomToken, seal, sha256, signCursor, unseal, verifyCursor } from "./crypto.js";
import { graphRequest, graphUrl, type GraphMessage, type GraphPage } from "./graph.js";
import { GraphError, MailError } from "../domain/errors.js";

type MailConfig = { tenantId: string; clientId: string; clientSecret: string; redirectUri: string; tokenKey: Buffer };
type MailIdentity = { userId: string; sessionId: string };

export function createMailService(db: PrismaClient, config: MailConfig, webOrigin: string,
  overrides: { msal?: () => ConfidentialClientApplication; graph?: typeof graphRequest } = {}) {
  const scopes = ["Mail.Read", "Mail.Send"];
  const locks = new Map<string, Promise<unknown>>();
  const msal = overrides.msal ?? (() => new ConfidentialClientApplication({ auth: {
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    authority: `https://login.microsoftonline.com/${config.tenantId}`,
  } }));
  const requestGraph = overrides.graph ?? graphRequest;

  async function cleanupExpiredTransactions() {
    await db.mailOAuthTransaction.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  }

  async function locked<T>(key: string, work: () => Promise<T>): Promise<T> {
    const previous = locks.get(key) ?? Promise.resolve();
    const current = previous.catch(() => undefined).then(work);
    locks.set(key, current);
    try { return await current; } finally { if (locks.get(key) === current) locks.delete(key); }
  }

  async function connect(identity: MailIdentity) {
    await cleanupExpiredTransactions();
    const state = randomToken();
    const binding = randomToken();
    const verifier = randomToken();
    const id = crypto.randomUUID();
    await db.mailOAuthTransaction.create({ data: {
      id, stateHash: sha256(state), bindingHash: sha256(binding), userId: identity.userId,
      sessionId: identity.sessionId, verifier: seal(verifier, config.tokenKey, `mail-oauth:${id}`),
      expiresAt: new Date(Date.now() + 5 * 60_000),
    } });
    const client = msal();
    const url = await client.getAuthCodeUrl({ scopes, redirectUri: config.redirectUri, state,
      codeChallenge: challenge(verifier), codeChallengeMethod: "S256", prompt: "select_account" });
    return { url, binding };
  }

  async function callback(state: string, binding: string, code: string) {
    const transaction = await db.mailOAuthTransaction.findUnique({ where: { stateHash: sha256(state) } });
    if (!transaction || transaction.bindingHash !== sha256(binding) || transaction.expiresAt <= new Date() || transaction.usedAt) throw new MailError(400, "invalid_oauth_transaction");
    const claim = await db.mailOAuthTransaction.updateMany({ where: { id: transaction.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (claim.count !== 1) throw new MailError(400, "invalid_oauth_transaction");
    const client = msal();
    const result = await client.acquireTokenByCode({ code, scopes, redirectUri: config.redirectUri,
      codeVerifier: unseal(transaction.verifier, config.tokenKey, `mail-oauth:${transaction.id}`) });
    if (!result?.account || result.tenantId.toLowerCase() !== config.tenantId.toLowerCase()) throw new MailError(403, "wrong_microsoft_tenant");
    await db.mailOAuthTransaction.update({ where: { id: transaction.id }, data: {
      pendingTokenCache: seal(client.getTokenCache().serialize(), config.tokenKey, `mail-oauth-cache:${transaction.id}`),
      pendingTenantId: result.tenantId, pendingAccountId: result.account.homeAccountId,
      pendingAccountLabel: result.account.username,
    } });
  }

  async function confirm(identity: MailIdentity, binding: string) {
    const transaction = await db.mailOAuthTransaction.findFirst({ where: {
      bindingHash: sha256(binding), userId: identity.userId, sessionId: identity.sessionId,
      usedAt: { not: null }, expiresAt: { gt: new Date() }, pendingTokenCache: { not: null },
    }, orderBy: { createdAt: "desc" } });
    if (!transaction?.pendingTokenCache || !transaction.pendingTenantId || !transaction.pendingAccountId || !transaction.pendingAccountLabel) throw new MailError(400, "invalid_oauth_transaction");
    await locked(identity.userId, async () => {
      const current = await db.mailOAuthTransaction.findUnique({ where: { id: transaction.id } });
      if (!current?.pendingTokenCache) throw new MailError(400, "invalid_oauth_transaction");
      await db.mailConnection.upsert({ where: { userId: identity.userId }, create: {
        userId: identity.userId, tenantId: transaction.pendingTenantId!, homeAccountId: transaction.pendingAccountId!,
        accountLabel: transaction.pendingAccountLabel!, tokenCache: seal(unseal(transaction.pendingTokenCache!, config.tokenKey, `mail-oauth-cache:${transaction.id}`), config.tokenKey, `mail-connection:${identity.userId}`),
      }, update: {
        tenantId: transaction.pendingTenantId!, homeAccountId: transaction.pendingAccountId!, accountLabel: transaction.pendingAccountLabel!,
        tokenCache: seal(unseal(transaction.pendingTokenCache!, config.tokenKey, `mail-oauth-cache:${transaction.id}`), config.tokenKey, `mail-connection:${identity.userId}`),
        sendRequests: { deleteMany: {} },
      } });
      await db.mailOAuthTransaction.delete({ where: { id: transaction.id } });
    });
    return account(identity.userId);
  }

  async function account(userId: string) {
    const connection = await db.mailConnection.findUnique({ where: { userId }, select: { id: true, accountLabel: true, tenantId: true } });
    return connection ? { connected: true as const, label: connection.accountLabel, tenantId: connection.tenantId } : { connected: false as const };
  }

  async function disconnect(userId: string) {
    await locked(userId, async () => {
      await db.mailOAuthTransaction.deleteMany({ where: { userId } });
      await db.mailConnection.deleteMany({ where: { userId } });
    });
  }

  async function withToken<T>(userId: string, work: (token: string, connectionId: string) => Promise<T>): Promise<T> {
    return locked(userId, async () => {
      const connection = await db.mailConnection.findUnique({ where: { userId } });
      if (!connection) throw new MailError(409, "mail_not_connected");
      const client = msal();
      client.getTokenCache().deserialize(unseal(connection.tokenCache, config.tokenKey, `mail-connection:${userId}`));
      const accountInfo = (await client.getTokenCache().getAllAccounts()).find(item => item.homeAccountId === connection.homeAccountId);
      if (!accountInfo) throw new MailError(409, "mail_reconnect_required");
      let token: string;
      try {
        const result = await client.acquireTokenSilent({ account: accountInfo, scopes });
        if (!result?.accessToken) throw new MailError(409, "mail_reconnect_required");
        token = result.accessToken;
      } catch (error) {
        if (error instanceof InteractionRequiredAuthError) throw new MailError(409, "mail_reconnect_required");
        throw error;
      }
      const serialized = client.getTokenCache().serialize();
      await db.mailConnection.update({ where: { id: connection.id }, data: { tokenCache: seal(serialized, config.tokenKey, `mail-connection:${userId}`) } });
      return work(token, connection.id);
    });
  }

  function pagePath(folder: "inbox" | "sentitems", cursor: string | undefined, userId: string, connectionId: string) {
    if (!cursor) return `/v1.0/me/mailFolders/${folder}/messages?$select=id,subject,from,toRecipients,receivedDateTime,sentDateTime,isRead&$orderby=${folder === "inbox" ? "receivedDateTime" : "sentDateTime"}%20desc&$top=25`;
    let payload: { userId: string; connectionId: string; folder: string; url: string };
    try { payload = JSON.parse(verifyCursor(cursor, config.tokenKey)); } catch { throw new MailError(400, "invalid_cursor"); }
    if (payload.userId !== userId || payload.connectionId !== connectionId || payload.folder !== folder) throw new MailError(400, "invalid_cursor");
    graphUrl(payload.url);
    return payload.url;
  }

  async function list(userId: string, folder: "inbox" | "sentitems", cursor?: string) {
    return withToken(userId, async (token, connectionId) => {
      const page = await requestGraph<GraphPage>(token, pagePath(folder, cursor, userId, connectionId));
      const next = page["@odata.nextLink"];
      return { rows: page.value.map(({ id, subject, from, toRecipients, receivedDateTime, sentDateTime, isRead }) => ({ id, subject: subject ?? "", from: from?.emailAddress ?? null, to: toRecipients?.map(item => item.emailAddress) ?? [], receivedAt: receivedDateTime ?? null, sentAt: sentDateTime ?? null, isRead: isRead ?? false })),
        cursor: next ? signCursor(JSON.stringify({ userId, connectionId, folder, url: graphUrl(next) }), config.tokenKey) : null };
    });
  }

  async function detail(userId: string, id: string) {
    return withToken(userId, async token => {
      const message = await requestGraph<GraphMessage>(token, `/v1.0/me/messages/${encodeURIComponent(id)}?$select=id,subject,from,replyTo,toRecipients,ccRecipients,receivedDateTime,sentDateTime,isRead,body`);
      return { id: message.id, subject: message.subject ?? "", from: message.from?.emailAddress ?? null,
        replyTo: message.replyTo?.map(item => item.emailAddress) ?? [],
        to: message.toRecipients?.map(item => item.emailAddress) ?? [], cc: message.ccRecipients?.map(item => item.emailAddress) ?? [],
        receivedAt: message.receivedDateTime ?? null, sentAt: message.sentDateTime ?? null, isRead: message.isRead ?? false,
        body: message.body?.content ?? "" };
    });
  }

  async function send(userId: string, key: string, action: "send" | "reply" | "reply-all" | "forward", id: string | undefined, body: { to?: string[]; cc?: string[]; subject?: string; content: string }) {
    return withToken(userId, async (token, connectionId) => {
      const fingerprint = sha256(JSON.stringify({ action, id, body }));
      const existing = await db.mailSendRequest.findUnique({ where: { connectionId_key: { connectionId, key } } });
      if (existing) {
        if (existing.action !== action || existing.fingerprint !== fingerprint) throw new MailError(409, "send_key_conflict");
        return { status: existing.status };
      }
      await db.mailSendRequest.create({ data: { connectionId, key, action, fingerprint, status: "unknown" } });
      const recipients = (values: string[] = []) => values.map(address => ({ emailAddress: { address } }));
      try {
        if (action === "send") await requestGraph<void>(token, "/v1.0/me/sendMail", { method: "POST", body: { message: { subject: body.subject, body: { contentType: "Text", content: body.content }, toRecipients: recipients(body.to), ccRecipients: recipients(body.cc) }, saveToSentItems: true } });
        else if (action === "forward") await requestGraph<void>(token, `/v1.0/me/messages/${encodeURIComponent(id!)}/forward`, { method: "POST", body: { comment: body.content, toRecipients: recipients(body.to) } });
        else await requestGraph<void>(token, `/v1.0/me/messages/${encodeURIComponent(id!)}/${action === "reply" ? "reply" : "replyAll"}`, { method: "POST", body: { comment: body.content } });
        await db.mailSendRequest.update({ where: { connectionId_key: { connectionId, key } }, data: { status: "accepted" } });
        return { status: "accepted" };
      } catch (error) {
        // A network failure can occur after Graph accepts the message. Keep the key in an unknown state.
        if (error instanceof GraphError && error.status >= 400 && error.status < 500 && error.status !== 408) {
          await db.mailSendRequest.delete({ where: { connectionId_key: { connectionId, key } } });
          throw error;
        }
        return { status: "unknown" };
      }
    });
  }

  return { connect, callback, confirm, account, disconnect, list, detail, send, cleanupExpiredTransactions, returnUrl: `${new URL(webOrigin).origin}/#/mail` };
}

export type MailService = ReturnType<typeof createMailService>;
