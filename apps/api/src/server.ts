import { buildApp } from "./app.js";
import { createApiServer } from "./config/api-server.js";
import { createDependencies } from "./composition.js";
import { serverAddresses } from "./config/server-addresses.js";
const dependencies = createDependencies();
// Hoàn tất bootstrap trước khi nhận request; lỗi bootstrap sẽ chặn khởi động.
await dependencies.bootstrap();
const app = await buildApp(dependencies);
const port = dependencies.config.port;
const host = dependencies.config.host;
const { server, protocol } = createApiServer(app);
server.listen(port, host, () => {
  for (const address of serverAddresses(host, port, protocol)) console.log("API " + address);
});
const shutdown = () => server.close(() => { void dependencies.closeDatabase(); });
// Ngừng nhận kết nối rồi đóng tài nguyên database qua lifecycle của server.
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
