import { readFileSync } from "node:fs";
import { createServer as httpServer, type RequestListener } from "node:http";
import { createServer as httpsServer } from "node:https";
import { BlockList } from "node:net";

export function createApiServer(app: RequestListener, env = process.env) {
  const { API_TLS_CERT: cert, API_TLS_KEY: key, API_ALLOWED_IPV4: subnet } = env;
  if (cert === undefined && key === undefined && subnet === undefined) {
    return { server: httpServer(app), protocol: "http" as const };
  }
  if (!cert || !key) throw new Error("Set both API_TLS_CERT and API_TLS_KEY");
  const allowed = new BlockList();
  if (subnet !== undefined) {
    const match = /^([0-9.]+)\/([1-9][0-9]?)$/.exec(subnet);
    if (!match) throw new Error("Set API_ALLOWED_IPV4 to an IPv4 CIDR");
    allowed.addSubnet(match[1], Number(match[2]), "ipv4");
  }
  const server = httpsServer({ cert: readFileSync(cert), key: readFileSync(key) }, (req, res) => {
    const ip = req.socket.remoteAddress?.replace(/^::ffff:/, "");
    if (subnet && (!ip || !allowed.check(ip, "ipv4"))) {
      res.writeHead(403).end();
      return;
    }
    app(req, res);
  });
  return { server, protocol: "https" as const };
}
