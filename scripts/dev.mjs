import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const apps = ["client", "seller", "admin"];

for (const app of apps) {
  const appDir = join(rootDir, app);
  if (!existsSync(join(appDir, "node_modules/vite/bin/vite.js"))) {
    const hasLockfile = existsSync(join(appDir, "package-lock.json"));
    const result = spawnSync("npm", [hasLockfile ? "ci" : "install"], {
      cwd: appDir,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}

const children = apps.map((app) => {
  const appDir = join(rootDir, app);
  return spawn(process.execPath, [join(appDir, "scripts/run.mjs"), "dev"], {
    cwd: appDir,
    stdio: "inherit",
  });
});

function shutdown(signal) {
  for (const child of children) {
    if (!child.killed) child.kill(signal);
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

for (const child of children) {
  child.on("exit", (code) => {
    if (code && code !== 0) shutdown("SIGTERM");
  });
}
