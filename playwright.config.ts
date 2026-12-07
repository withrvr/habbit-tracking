import { defineConfig, devices } from "@playwright/test";

// Locally, point PW_CHROMIUM_PATH at an installed Chromium if it differs from
// the one this Playwright version downloads. CI runs `npx playwright install`.
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
const launchOptions = executablePath ? { executablePath } : {};

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://localhost:4173/habbit-tracking/",
    trace: "off",
    serviceWorkers: "block",
  },
  webServer: {
    command: "npm run preview -- --port 4173 --strictPort",
    url: "http://localhost:4173/habbit-tracking/",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "android", use: { ...devices["Pixel 7"], launchOptions } },
    { name: "windows", use: { ...devices["Desktop Chrome"], launchOptions } },
  ],
});
