import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";
import { expect, test } from "@playwright/test";

// The other tests block the service worker; this one is about it.
test.use({ serviceWorkers: "allow" });

const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

/** Serves dist/ like GitHub Pages: files may be reused from the HTTP cache for 10 minutes. */
async function servePages(): Promise<{ url: string; deployNext: () => void; server: Server }> {
  const script = readdirSync("dist/assets").find((f) => /^index-.*\.js$/.test(f));
  if (!script) throw new Error("run `npm run build` first");
  const nextScript = "index-nextrelease.js";
  let next = false;
  const server = createServer((req, res) => {
    let path = new URL(req.url ?? "/", "http://x").pathname.replace("/habbit-tracking/", "");
    if (path === "") path = "index.html";
    // The next release has the same code under a new hashed name; the old name is gone.
    if (next && path === `assets/${script}`) path = "gone";
    if (next && path === `assets/${nextScript}`) path = `assets/${script}`;
    const file = join("dist", path);
    if (!existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    let body: Buffer | string = readFileSync(file);
    if (next && /\.(html|js)$/.test(path)) {
      body = body.toString("utf8").replaceAll(script, nextScript);
    }
    res.writeHead(200, {
      "content-type": TYPES[extname(file)] ?? "text/plain",
      "cache-control": "max-age=600",
    });
    res.end(body);
  });
  await new Promise<void>((done) => server.listen(0, done));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://localhost:${port}/habbit-tracking/`,
    deployNext: () => {
      next = true;
    },
    server,
  };
}

test("Reload on an update loads the new release, and it keeps opening later", async ({
  page,
  context,
}) => {
  const site = await servePages();
  try {
    await page.goto(site.url);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

    site.deployNext();
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.getRegistration())?.update();
    });
    await page.getByRole("button", { name: "Reload" }).click();
    await expect(page.locator('script[src*="nextrelease"]')).toHaveCount(1);

    // Later, when the HTTP cache has expired, the app must open from its own cache.
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.clearBrowserCache");
    await page.reload();
    await expect(page.getByRole("heading", { name: "Let's build your day" })).toBeVisible();

    // Screens in their own files open without a network too.
    await context.setOffline(true);
    await page.goto(`${site.url}#/pages`);
    await expect(page.getByRole("heading", { name: "Pages" })).toBeVisible();
  } finally {
    site.server.closeAllConnections();
    site.server.close();
  }
});
