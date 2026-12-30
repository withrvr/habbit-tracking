import { defineConfig, devices } from "@playwright/test";

// Locally, point PW_CHROMIUM_PATH at an installed Chromium if it differs from
// the one this Playwright version downloads. CI runs `npx playwright install`.
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
// Otherwise the full browser, not the "headless shell": that one never shows notifications.
const launchOptions = executablePath ? { executablePath } : { channel: "chromium" };

// Set PORT to test two checkouts at the same time.
const port = process.env.PORT || "4173";
const baseURL = `http://localhost:${port}/habbit-tracking/`;

const OTHERS = "browsers.spec.ts";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "off",
    serviceWorkers: "block",
  },
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "android", use: { ...devices["Pixel 7"], launchOptions } },
    { name: "windows", use: { ...devices["Desktop Chrome"], launchOptions } },
    // One file runs in the other browsers too. They come with `npx playwright install`.
    ...(executablePath
      ? []
      : [
          { name: "firefox", use: devices["Desktop Firefox"], testMatch: OTHERS },
          { name: "mac", use: devices["Desktop Safari"], testMatch: OTHERS },
          { name: "iphone", use: devices["iPhone 15"], testMatch: OTHERS },
          { name: "ipad", use: devices["iPad Pro 11"], testMatch: OTHERS },
        ]),
  ],
});
