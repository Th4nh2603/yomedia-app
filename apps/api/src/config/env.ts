/** Kiểm tra cấu hình khi khởi tạo ứng dụng để lỗi môi trường xuất hiện trước bước listen. */
export const readConfig = () => {

  const databaseUrl = process.env.DATABASE_URL;
  try { if (!databaseUrl) throw new Error(); new URL(databaseUrl); } catch { throw new Error("Set DATABASE_URL to a valid database URL"); }
  const webOrigins = (process.env.WEB_ORIGIN ?? "http://localhost:5173").split(",").map(value => {
    const url = URL.parse(value.trim());
    if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash || url.hostname.includes("*")) {
      throw new Error("Set WEB_ORIGIN to a comma-separated list of HTTP or HTTPS origins");
    }
    return url.origin;
  });
  const port = Number(process.env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Set PORT to an integer from 1 to 65535");
  const environment = process.env.NODE_ENV ?? "development";
  if (!["development", "test", "production"].includes(environment)) throw new Error("Set NODE_ENV to development, test or production");
  const host = process.env.HOST ?? (environment === "development" ? "0.0.0.0" : "127.0.0.1");
  return { host, port, webOrigins, production: environment === "production" };
};
