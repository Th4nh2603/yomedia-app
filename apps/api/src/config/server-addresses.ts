import { networkInterfaces } from "node:os";

/** Chỉ báo URL tương ứng với host đang lắng nghe; bỏ địa chỉ nội bộ và IPv6 khi bind IPv4. */
export const serverAddresses = (host: string, port: number, protocol: "http" | "https" = "http"): string[] => {
  const url = (address: string) => protocol + "://" + (address.includes(":") ? "[" + address + "]" : address) + ":" + port;
  if (host !== "0.0.0.0" && host !== "::") {
    const local = host === "localhost" || host.startsWith("127.") || host === "::1";
    return [(local ? "Local:   " : "Network: ") + url(host)];
  }
  const addresses = new Set(Object.values(networkInterfaces()).flatMap(entries =>
    (entries ?? []).filter(entry => !entry.internal && entry.family === "IPv4").map(entry => entry.address)
  ));
  return ["Local:   " + url("localhost"), ...Array.from(addresses, address => "Network: " + url(address))];
};
