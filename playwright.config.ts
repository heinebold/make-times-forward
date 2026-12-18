import { defineConfig, devices } from "@playwright/test";

// Pure client config: the suite drives whatever serves the app at the
// base URL. Root `pnpm e2e` builds the image and brings up the app
// container (scripts/e2e.mjs, loopback = a secure context, so the
// service worker works there); a locally started server works equally
// via E2E_BASE_URL.
export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // github adds the inline PR annotations; list stays the readable log.
  reporter: [["github"], ["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:4644",
    // Failure-time state (DOM, network, screenshot) without trying to
    // reproduce; CI uploads test-results/ only when the job failed.
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
