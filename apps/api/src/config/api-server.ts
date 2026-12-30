import { readFileSync } from "node:fs";
import { createServer as httpServer, type RequestListener } from "node:http";
import { createServer as httpsServer } from "node:https";
import { BlockList } from "node:net";

export function createApiServer(app: RequestListener, env = process.env) {
  const { API_TLS_CERT: cert, API_TLS_KEY: key, API_ALLOWED_IPV4: subnet } = env;
  const lanHttp = env.API_LAN_HTTP === "true";
  if (lanHttp && (!subnet || cert !== undefined || key !== undefined || env.NODE_ENV === "production")) {
    throw new Error("API_LAN_HTTP requires API_ALLOWED_IPV4, no TLS paths and a non-production environment");
  }
  if (!lanHttp && cert === undefined && key === undefined && subnet === undefined) {
    return { server: httpServer(app), protocol: "http" as const };
  }
  const allowed = new BlockList();
  if (subnet !== undefined) {
    const match = /^([0-9.]+)\/([1-9][0-9]?)$/.exec(subnet);
    if (!match) throw new Error("Set API_ALLOWED_IPV4 to an IPv4 CIDR");
    allowed.addSubnet(match[1], Number(match[2]), "ipv4");
  }
  const handle: RequestListener = (req, res) => {
    const ip = req.socket.remoteAddress?.replace(/^::ffff:/, "");
    if (subnet && (!ip || !allowed.check(ip, "ipv4"))) {
      res.writeHead(403).end();
      return;
    }
    app(req, res);
  };
  if (lanHttp) return { server: httpServer(handle), protocol: "http" as const };
  if (!cert || !key) throw new Error("Set both API_TLS_CERT and API_TLS_KEY");
  const server = httpsServer({ cert: readFileSync(cert), key: readFileSync(key) }, handle);
  return { server, protocol: "https" as const };
}
