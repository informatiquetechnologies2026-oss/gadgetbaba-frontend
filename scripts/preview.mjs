import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = join(rootDir, "dist");

if (!existsSync(join(distDir, "client", "index.html"))) {
  console.error("No combined build found in dist/. Run `npm run build` first.");
  process.exit(1);
}

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function sendFile(res, filePath, cacheControl) {
  const ext = extname(filePath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    "Cache-Control": cacheControl,
  });
  res.end(readFileSync(filePath));
}

function resolveStatic(pathname) {
  const safePath = normalize(decodeURIComponent(pathname)).replace(/^(\.\.(\/|\\|$))+/, "");
  const candidate = resolve(distDir, `.${safePath.startsWith("/") || safePath.startsWith("\\") ? "" : "/"}${safePath}`);
  if (!candidate.startsWith(distDir)) return null;
  if (!existsSync(candidate)) return null;
  const stat = statSync(candidate);
  if (stat.isFile()) return candidate;
  const indexCandidate = join(candidate, "index.html");
  if (stat.isDirectory() && existsSync(indexCandidate)) return indexCandidate;
  return null;
}

function spaFallback(pathname) {
  if (pathname === "/seller" || pathname.startsWith("/seller/")) {
    return join(distDir, "seller", "index.html");
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return join(distDir, "admin", "index.html");
  }
  if (pathname === "/client" || pathname.startsWith("/client/")) {
    return join(distDir, "client", "index.html");
  }
  return null;
}

const port = Number(process.env.PORT) || 4173;
const host = process.env.HOST;

const server = createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (url.pathname === "/") {
    res.writeHead(302, { Location: `/client/${url.search}` });
    res.end();
    return;
  }
  const staticFile = resolveStatic(url.pathname);
  if (staticFile) {
    const isHtml = extname(staticFile).toLowerCase() === ".html";
    return sendFile(res, staticFile, isHtml ? "no-cache" : "public, max-age=2592000, immutable");
  }
  const fallback = spaFallback(url.pathname);
  if (fallback && existsSync(fallback)) {
    return sendFile(res, fallback, "no-cache");
  }
  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
});

const onListen = () => {
  const displayHost = host || "localhost";
  console.log(`Serving GadgetBaba combined build at http://${displayHost}:${port}`);
  console.log(`  Shop:   http://${displayHost}:${port}/client/`);
  console.log(`  Seller: http://${displayHost}:${port}/seller/`);
  console.log(`  Admin:  http://${displayHost}:${port}/admin/`);
};

if (host) {
  server.listen(port, host, onListen);
} else {
  server.listen(port, onListen);
}
