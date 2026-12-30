import { defineConfig, devices } from "@playwright/test";

// Locally, point PW_CHROMIUM_PATH at an installed Chromium if it differs from
// the one this Playwright version downloads. CI runs `npx playwright install`.
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
// Otherwise the full browser, not the "headless shell": that one never shows notifications.
const launchOptions = executablePath ? { executablePath } : { channel: "chromium" };

// Set PORT to test two checkouts at the same time.
const port = process.env.PORT || "4173";
const baseURL = `http://localhost:${port}/habbit-tracking/`;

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
  ],
});
