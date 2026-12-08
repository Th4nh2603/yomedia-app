import { connect } from "node:net";
import { ScanRejected } from "../application/service.js";

export async function scan(bytes: Buffer, signal = AbortSignal.timeout(30000)): Promise<void> {
  const limit = AbortSignal.any([signal, AbortSignal.timeout(30000)]);
  limit.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    const socket = connect(Number(process.env.CLAMAV_PORT ?? 3310), process.env.CLAMAV_HOST ?? "127.0.0.1");
    const abort = () => socket.destroy(new Error("Scanner interrupted or timed out"));
    limit.addEventListener("abort", abort, { once: true });
    let reply = "";
    socket.once("close", () => {
      limit.removeEventListener("abort", abort);
      if (reply === "stream: OK\0") resolve();
      else if (reply.endsWith(" FOUND\0")) reject(new ScanRejected());
      else reject(new Error("Scanner did not return a verdict"));
    });
    socket.once("error", reject);
    socket.once("connect", () => {
      socket.write("zINSTREAM\0");
      for (let offset = 0; offset < bytes.length; offset += 65536) {
        const chunk = bytes.subarray(offset, offset + 65536);
        const size = Buffer.alloc(4);
        size.writeUInt32BE(chunk.length);
        socket.write(size);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4));
    });
    socket.on("data", (chunk: Buffer) => {
      reply += chunk.toString("utf8");
      if (reply.length > 1024 || reply.includes("\0")) socket.destroy();
    });
  });
}
