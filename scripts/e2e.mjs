#!/usr/bin/env node
// E2E lifecycle: owns the isolated compose project `mtf-e2e`.
// Pre-clean (heals a crashed previous run), build the image explicitly
// (the explicit build is what catches Dockerfile breakage on PRs),
// up the app service alone (no proxy — the VPS front line is infra's;
// see AGENTS.md), wait for the image HEALTHCHECK, run the whole
// Playwright suite against the loopback-published container
// (http://127.0.0.1:4644 — a secure context, SW-eligible), ALWAYS tear
// down. State is client-side (localStorage), so there are no volumes —
// every run starts fresh.

import { spawnSync } from "node:child_process";

const ENV = {
  ...process.env,
  COMPOSE_PROJECT_NAME: "mtf-e2e",
  MTF_BIND: "127.0.0.1",
  MTF_HTTP: "4644",
};

function compose(args) {
  const { status } = spawnSync("docker", ["compose", ...args], {
    env: ENV,
    stdio: "inherit",
  });
  return status ?? 1;
}

function build() {
  const { status } = spawnSync("pnpm", ["docker:build"], { stdio: "inherit" });
  return status ?? 1;
}

function playwright() {
  const { status } = spawnSync("pnpm", ["exec", "playwright", "test"], {
    stdio: "inherit",
  });
  return status ?? 1;
}

// A failed pre-clean must not abort: the project may not exist yet.
compose(["down", "--remove-orphans", "--volumes"]);
const image = build();
const up =
  image === 0
    ? compose([
        "up",
        "-d",
        "--force-recreate",
        "--wait",
        "--wait-timeout",
        "300",
      ])
    : image;
const tests = up === 0 ? playwright() : up;
compose(["down", "--remove-orphans", "--volumes"]);
process.exit(tests);
