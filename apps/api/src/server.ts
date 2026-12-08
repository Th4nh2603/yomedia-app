import { buildApp } from "./app.js";
import { createDependencies } from "./composition.js";
import { serverAddresses } from "./config/server-addresses.js";
const dependencies = createDependencies();
// Hoàn tất bootstrap trước khi nhận request; lỗi bootstrap sẽ chặn khởi động.
await dependencies.bootstrap();
const app = await buildApp(dependencies);
const port = dependencies.config.port;
const host = dependencies.config.host;
const logAddresses = () => { for (const address of serverAddresses(host, port)) console.log("API " + address); };
const server = app.listen(port, host, logAddresses);
const shutdown = () => server.close(() => { void dependencies.closeDatabase(); });
// Ngừng nhận kết nối rồi đóng tài nguyên database qua lifecycle của server.
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
