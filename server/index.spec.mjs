import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Writable } from "node:stream";
import { finished } from "node:stream/promises";
import { createStaticHandler } from "./index.mjs";

// The server's owning suite: fallback, cache headers, health and the
// method guard — the socket itself is e2e territory (compose).
let dist;
let handler;

function mockReq(method, url) {
  return { method, url };
}

function mockRes() {
  const chunks = [];
  const res = new Writable({
    write(chunk, _enc, cb) {
      chunks.push(chunk);
      cb();
    },
  });
  res.writeHead = (code, headers = {}) => {
    res.statusCode = code;
    res.headers = headers;
    return res;
  };
  res.body = () => Buffer.concat(chunks).toString("utf8");
  return res;
}

async function respond(method, url) {
  const res = mockRes();
  await handler(mockReq(method, url), res);
  if (res.writableEnded) return res;
  await finished(res);
  return res;
}

beforeAll(() => {
  dist = mkdtempSync(join(tmpdir(), "mtf-server-"));
  writeFileSync(join(dist, "index.html"), "<html>mtf-index</html>");
  mkdirSync(join(dist, "assets"));
  writeFileSync(join(dist, "assets", "app-abc123.js"), "console.log(1)");
  mkdirSync(join(dist, "pwa"));
  writeFileSync(join(dist, "pwa", "icon-256.png"), "\x89PNG");
  handler = createStaticHandler(dist);
});

afterAll(() => {
  rmSync(dist, { recursive: true, force: true });
});

describe("static server", () => {
  it("reports health without a version when APP_VERSION is unset", async () => {
    delete process.env.APP_VERSION;
    const res = await respond("GET", "/api/health");
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body())).toEqual({ status: "ok" });
  });

  it("bakes APP_VERSION into the health payload", async () => {
    process.env.APP_VERSION = "9.9.9";
    try {
      const res = await respond("GET", "/api/health");
      expect(JSON.parse(res.body())).toEqual({
        status: "ok",
        version: "9.9.9",
      });
    } finally {
      delete process.env.APP_VERSION;
    }
  });

  it("falls back to index.html for router routes", async () => {
    const res = await respond("GET", "/edit-schedule");
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/html");
    expect(res.headers["cache-control"]).toBe("no-cache");
    expect(res.body()).toContain("mtf-index");
  });

  it("serves hashed assets as immutable", async () => {
    const res = await respond("GET", "/assets/app-abc123.js");
    expect(res.statusCode).toBe(200);
    expect(res.headers["cache-control"]).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(res.headers["content-type"]).toContain("text/javascript");
  });

  it("refuses missing assets instead of serving HTML (SW cache poison)", async () => {
    const res = await respond("GET", "/assets/app-deadbeef.js");
    expect(res.statusCode).toBe(404);
  });

  it("serves PWA identity assets with their manifest type", async () => {
    const res = await respond("GET", "/pwa/icon-256.png");
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe("image/png");
  });

  it("answers HEAD without a body", async () => {
    const res = await respond("HEAD", "/");
    expect(res.statusCode).toBe(200);
    expect(res.body()).toBe("");
  });

  it("rejects non-GET/HEAD methods", async () => {
    const res = await respond("POST", "/");
    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe("GET, HEAD");
  });

  it("serves files whose name merely contains dots", async () => {
    writeFileSync(join(dist, "icon..2x.png"), "\x89PNG");
    const res = await respond("GET", "/icon..2x.png");
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe("image/png");
  });

  it("keeps decoded ../ traversal inside the fallback, never outside dist", async () => {
    const outside = join(tmpdir(), "mtf-server-traversal-secret.txt");
    writeFileSync(outside, "secret");
    try {
      // %2f decodes AFTER URL normalization — the raw ../ reaches join
      const res = await respond("GET", "/..%2fmtf-server-traversal-secret.txt");
      expect(res.statusCode).toBe(200);
      expect(res.body()).toContain("mtf-index");
      expect(res.body()).not.toContain("secret");
    } finally {
      rmSync(outside, { force: true });
    }
  });

  it("answers health with a query string as JSON, not the SPA fallback", async () => {
    const res = await respond("GET", "/api/health?cachebust=1");
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body())).toEqual({ status: "ok" });
  });

  it("answers malformed percent-encoding with 400, not 500", async () => {
    const res = await respond("GET", "/%zz");
    expect(res.statusCode).toBe(400);
  });

  it("tears down the response on a read error instead of the process", async () => {
    // stat succeeds on a directory; the stream open then fails (EISDIR)
    // — the exact stat/read race the pipeline guard exists for.
    mkdirSync(join(dist, "weird.txt"));
    const res = mockRes();
    await expect(
      handler(mockReq("GET", "/weird.txt"), res),
    ).resolves.toBeUndefined();
    expect(res.destroyed).toBe(true);
  });
});
