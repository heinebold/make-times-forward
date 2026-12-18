#!/usr/bin/env node
// The image's runtime: a zero-dependency static server for the built
// SPA in dist/ (see AGENTS.md's architecture — this app has no backend,
// localStorage is the persistence). SPA fallback replaces the old
// Apache .htaccess trick; /api/health carries the baked-in APP_VERSION
// so CI's smoke test and strato-infra's caddy probe can assert it.
// The handler is a factory so the unit suite can drive it against a
// fixture tree without a socket; the listen guard below is the CLI.
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { pipeline } from "node:stream/promises";

const MIME = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

export function createStaticHandler(distDir) {
  return async (req, res) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { allow: "GET, HEAD" }).end();
        return;
      }
      // Parsed once, health first: a raw req.url compare would miss
      // probe URLs with query strings and answer them with the SPA
      // fallback — a false-healthy HTML 200.
      const rawPathname = new URL(req.url, "http://localhost").pathname;
      if (rawPathname === "/api/health") {
        const payload = process.env.APP_VERSION
          ? { status: "ok", version: process.env.APP_VERSION }
          : { status: "ok" };
        res.writeHead(200, {
          "content-type": "application/json; charset=utf-8",
        });
        res.end(req.method === "HEAD" ? undefined : JSON.stringify(payload));
        return;
      }

      let pathname;
      try {
        pathname = decodeURIComponent(rawPathname);
      } catch {
        // Malformed escapes (%zz) are the client's fault: 400, not the
        // outer 500.
        res.writeHead(400).end();
        return;
      }
      // Extensionless paths are router routes (/, /settings, …): fall
      // back to index.html. Paths with an extension must resolve to a
      // real file INSIDE dist — serving HTML for a dead hashed chunk
      // would poison the SW caches, and a decoded ../ traversal must
      // never stat outside dist.
      const requested = join(distDir, pathname);
      const file =
        extname(pathname) && requested.startsWith(distDir + sep)
          ? requested
          : join(distDir, "index.html");

      let size;
      try {
        size = (await stat(file)).size;
      } catch {
        res.writeHead(extname(pathname) ? 404 : 500).end();
        return;
      }

      // Hashed /assets/* are content-addressed (immutable); everything
      // else — index.html, sw.js, manifest — must revalidate so PWA
      // updates reach installed clients.
      const headers = {
        "content-type": MIME[extname(file)] ?? "application/octet-stream",
        "content-length": size,
        "cache-control": pathname.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
      };
      res.writeHead(200, headers);
      if (req.method === "HEAD") {
        res.end();
      } else {
        // pipeline (not pipe): a read error between stat and open
        // rejects here and tears down the response — pipe would emit
        // an unhandled stream error and kill the process.
        await pipeline(createReadStream(file), res).catch(() => {
          res.destroy();
        });
      }
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const PORT = Number(process.env.PORT ?? 3002);
  const HOST = process.env.HOST ?? "127.0.0.1";
  const server = createServer(
    createStaticHandler(fileURLToPath(new URL("../dist", import.meta.url))),
  );
  // docker compose stop sends SIGTERM: close the listener so the stop
  // is immediate and clean instead of riding into the 10s kill.
  process.on("SIGTERM", () => server.close(() => process.exit(0)));
  server.listen(PORT, HOST);
}
