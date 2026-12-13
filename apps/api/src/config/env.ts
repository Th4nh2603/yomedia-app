/** Kiểm tra cấu hình khi khởi tạo ứng dụng để lỗi môi trường xuất hiện trước bước listen. */
export const readConfig = () => {

  const databaseUrl = process.env.DATABASE_URL;
  try { if (!databaseUrl) throw new Error(); new URL(databaseUrl); } catch { throw new Error("Set DATABASE_URL to a valid database URL"); }
  const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";
  try { new URL(webOrigin); } catch { throw new Error("Set WEB_ORIGIN to a valid URL"); }
  const port = Number(process.env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Set PORT to an integer from 1 to 65535");
  const environment = process.env.NODE_ENV ?? "development";
  if (!["development", "test", "production"].includes(environment)) throw new Error("Set NODE_ENV to development, test or production");
  const mailEnabled = process.env.MAIL_ENABLED === "true";
  const host = process.env.HOST ?? (mailEnabled ? "127.0.0.1" : environment === "development" ? "0.0.0.0" : "127.0.0.1");
  if (mailEnabled && !["127.0.0.1", "::1", "localhost"].includes(host.toLowerCase())) {
    throw new Error("Mail local API must bind to a loopback host");
  }
  const mail = mailEnabled ? (() => {
    const tenantId = process.env.MICROSOFT_TENANT_ID;
    const clientId = process.env.MICROSOFT_CLIENT_ID;
    const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
    const redirectUri = process.env.MICROSOFT_REDIRECT_URI;
    const tokenKey = process.env.MAIL_TOKEN_ENCRYPTION_KEY_HEX;
    if (!tenantId || !clientId || !clientSecret || !redirectUri || !tokenKey || !/^[a-fA-F0-9]{64}$/.test(tokenKey)) {
      throw new Error("Set Microsoft Mail configuration and a 32-byte token encryption key");
    }
    const redirect = new URL(redirectUri);
    if (redirect.pathname !== "/api/mail/callback" || redirect.hash || (redirect.protocol !== "https:" && !(environment === "development" && redirect.origin === `http://localhost:${port}`))) {
      throw new Error("Set MICROSOFT_REDIRECT_URI to the API mail callback");
    }
    const web = new URL(webOrigin);
    if (environment !== "development" && (redirect.protocol !== "https:" || web.protocol !== "https:")) throw new Error("Mail requires HTTPS outside development");
    return { tenantId, clientId, clientSecret, redirectUri, tokenKey: Buffer.from(tokenKey, "hex") };
  })() : undefined;
  return { host, port, webOrigin, production: environment === "production", mail };
};
