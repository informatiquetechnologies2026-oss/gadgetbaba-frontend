import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(rootDir, "dist");

const APPS = [
  { name: "client", outSubdir: "client" },
  { name: "seller", outSubdir: "seller" },
  { name: "admin", outSubdir: "admin" },
];

const args = new Set(process.argv.slice(2));
const installOnly = args.has("--install-only");
const forceInstall = args.has("--install");

function runOrExit(command, commandArgs, cwd, env = process.env) {
  const result = spawnSync(command, commandArgs, {
    cwd,
    env,
    stdio: "inherit",
    shell: process.platform === "win32" && command === "npm",
  });
  if (result.error) {
    console.error(`Failed to run ${command} in ${cwd}:`, result.error.message);
    process.exit(1);
  }
  if (result.status !== 0 || result.signal) {
    process.exit(result.status ?? 1);
  }
}

function ensureInstalled(appDir) {
  const viteBin = join(appDir, "node_modules/vite/bin/vite.js");
  if (!forceInstall && existsSync(viteBin)) return;

  const hasLockfile = existsSync(join(appDir, "package-lock.json"));
  const npmArgs = [hasLockfile ? "ci" : "install", "--include=dev"];
  // Ensure devDependencies (vite, @vitejs/plugin-react) install even if the host sets NODE_ENV=production.
  const installEnv = { ...process.env, NODE_ENV: "development" };
  delete installEnv.npm_config_omit;
  console.log(`\nInstalling dependencies in ${appDir}...`);
  runOrExit("npm", npmArgs, appDir, installEnv);
}

for (const app of APPS) {
  ensureInstalled(join(rootDir, app.name));
}

if (installOnly) {
  process.exit(0);
}

for (const app of APPS) {
  const appDir = join(rootDir, app.name);
  console.log(`\nBuilding ${app.name}...`);
  runOrExit(process.execPath, [join(appDir, "scripts/run.mjs"), "build"], appDir);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

for (const app of APPS) {
  const appDist = join(rootDir, app.name, "dist");
  const targetDir = app.outSubdir ? join(outDir, app.outSubdir) : outDir;
  mkdirSync(targetDir, { recursive: true });
  cpSync(appDist, targetDir, { recursive: true });
}

console.log(`\nCombined build ready in ${outDir} (client at /client/, seller at /seller/, admin at /admin/).`);
