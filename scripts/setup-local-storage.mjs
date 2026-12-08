import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, open, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
const compose = ["compose", "--project-directory", root, "-f", "infra/compose.yaml", "-f", "infra/compose.storage.yaml"];
const file = new URL("../apps/api/.env", import.meta.url);
const dir = new URL("../.plugincore-storage/", import.meta.url);
const users = new URL("users.conf", dir);
const lockPath = new URL("setup.lock", dir);
const local = {
  SFTP_HOST: "127.0.0.1", SFTP_PORT: "2222", SFTP_USERNAME: "files", SFTP_DIRECTORY: "/upload",
  SFTP_ED25519_ONLY: "1", SFTP_PRIVATE_KEY_PATH: "../../.plugincore-storage/id_ed25519"
};
let lock;

try {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  lock = await open(lockPath, "wx", 0o600);
  const source = await readFile(file, "utf8");
  const env = parseEnv(source);
  for (const [name, value] of Object.entries(local)) {
    if (env[name] && env[name] !== value && !(name === "SFTP_PORT" && !env.SFTP_HOST && env[name] === "22")) {
      throw new Error("Existing SFTP configuration differs from the local storage profile.");
    }
  }
  if (env.SFTP_PASSWORD) throw new Error("Existing password-based SFTP configuration differs from the local profile.");
  let record = "files::1000:1000:upload\n";
  try { await writeFile(users, record, { flag: "wx", mode: 0o600 }); }
  catch (error) {
    if (error.code !== "EEXIST") throw error;
    record = await readFile(users, "utf8");
  }
  if (record.trim() !== "files::1000:1000:upload") throw new Error("Local SFTP user configuration has changed.");
  const privateKey = new URL("id_ed25519", dir);
  try { await readFile(privateKey); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    if (env.SFTP_PRIVATE_KEY_PATH) throw new Error("The existing local SFTP private key is missing.");
    execFileSync("ssh-keygen", ["-q", "-t", "ed25519", "-N", "", "-f", fileURLToPath(privateKey)], { cwd: root, stdio: "ignore" });
  }
  const publicPath = new URL("id_ed25519.pub", dir);
  const keyArgs = ["-y", "-f", fileURLToPath(privateKey)];
  const derived = execFileSync("ssh-keygen", keyArgs, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  const expected = derived.split(/\s+/).slice(0, 2).join(" ");
  if (!expected.startsWith("ssh-ed25519 ")) throw new Error("The local SFTP key must use Ed25519.");
  try {
    const existing = (await readFile(publicPath, "utf8")).trim().split(/\s+/).slice(0, 2).join(" ");
    if (existing !== expected) throw new Error("The local SFTP public key does not match the private key.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await writeFile(publicPath, derived + "\n", { flag: "wx", mode: 0o644 });
  }
  execFileSync("docker", [...compose, "config", "--quiet"], { cwd: root, stdio: "inherit" });
  execFileSync("docker", [...compose, "up", "-d", "--wait", "--wait-timeout", "360"], { cwd: root, stdio: "inherit" });
  const result = execFileSync("docker", [...compose, "exec", "-T", "sftp", "ssh-keygen", "-lf", "/etc/ssh/ssh_host_ed25519_key.pub"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const fingerprint = /SHA256:[A-Za-z0-9+/]{43}/.exec(result)?.[0];
  if (!fingerprint || (env.SFTP_HOST_FINGERPRINT && env.SFTP_HOST_FINGERPRINT !== fingerprint)) {
    throw new Error("Local SFTP host fingerprint is missing or has changed.");
  }
  const desired = {
    ...local, SFTP_HOST_FINGERPRINT: fingerprint,
    CLAMAV_HOST: env.CLAMAV_HOST || "127.0.0.1", CLAMAV_PORT: env.CLAMAV_PORT || "3310"
  };
  if (!env.UPLOAD_KEY_HEX && !env.UPLOAD_KEY_V1_HEX && (!env.UPLOAD_KEY_VERSION || env.UPLOAD_KEY_VERSION === "1")) {
    desired.UPLOAD_KEY_HEX = randomBytes(32).toString("hex");
  }
  let next = source;
  for (const [name, value] of Object.entries(desired)) {
    const row = new RegExp("^[ \t]*(?:export[ \t]+)?" + name + "[ \t]*=[^\r\n]*", "gm");
    next = row.test(next) ? next.replace(row, name + "=" + value) : next.trimEnd() + "\n" + name + "=" + value + "\n";
  }
  if (next !== source) {
    const temporary = new URL("api-" + randomBytes(8).toString("hex") + ".env", dir);
    await writeFile(temporary, next, { mode: 0o600, flag: "wx" });
    await rename(temporary, file);
  }
  console.log("Local storage ready. For a fresh database, run pnpm db:migrate before starting the app.");
} catch (error) {
  if (error?.code === "EEXIST") {
    console.error("Local storage setup is locked. If a previous run has stopped, remove .plugincore-storage/setup.lock.");
  } else {
    console.error(error instanceof Error && !("status" in error) && !("code" in error)
      ? error.message : "Local storage setup failed. Check Docker Compose, service logs and apps/api/.env.");
  }
  process.exitCode = 1;
} finally {
  if (lock) {
    await lock.close();
    await unlink(lockPath);
  }
}
