/// <reference types="vitest/config" />
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { build, defineConfig, type Plugin } from "vite";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
  version: string;
};

/** Every file under public/ that the app needs offline, as paths relative to it. */
function publicFiles(dir = "public"): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(dir, p).split("\\").join("/"));
    }
  };
  walk(dir);
  // Shown by the browser, the system and shared links, never by the app; and the film, which is large.
  return out.filter(
    (f) => !/^(screenshots\/|film\/|link-preview\.|icons\/(shortcut|apple)-)/.test(f),
  );
}

/**
 * Builds src/sw.ts into dist/sw.js and fills in the list of files to precache, so the
 * app works offline after the first visit (ADR-003). Replaces vite-plugin-pwa/workbox.
 */
function serviceWorker(): Plugin {
  return {
    name: "habit-tracker-sw",
    apply: "build",
    enforce: "post", // after Vite adds index.html to the bundle
    async generateBundle(_options, bundle) {
      // A build of its own: a worker cannot share chunks with the app.
      const built = await build({
        configFile: false,
        publicDir: false,
        logLevel: "warn",
        build: {
          write: false,
          target: "es2022",
          rollupOptions: { input: "src/sw.ts", output: { format: "iife" } },
        },
      });
      const code = [built]
        .flat()
        .flatMap((b) => ("output" in b ? b.output : []))
        .find((o) => o.type === "chunk")?.code;
      if (!code) throw new Error("src/sw.ts was not built");
      const files = [
        "./",
        // index.html is cached as "./".
        ...Object.keys(bundle).filter((f) => f !== "index.html" && !f.endsWith(".map")),
        ...publicFiles(),
      ];
      if (!bundle["index.html"]) throw new Error("index.html missing from the bundle");
      // Hash every file's content, so a change to any of them reaches installed apps.
      const hash = createHash("sha256").update(code);
      for (const f of files.sort()) {
        const item = bundle[f === "./" ? "index.html" : f];
        hash.update(f);
        if (!item) hash.update(readFileSync(join("public", f)));
        else hash.update(item.type === "chunk" ? item.code : item.source);
      }
      const source = code
        .replace("__PRECACHE__", JSON.stringify(files))
        .replace(
          "__CACHE_VERSION__",
          JSON.stringify(`${pkg.version}-${hash.digest("hex").slice(0, 12)}`),
        );
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

export default defineConfig({
  base: "/habbit-tracking/",
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [serviceWorker()],
  build: {
    target: "es2022",
    // Only Safari 16 lacks it, and there a chunk is fetched when it is needed.
    modulePreload: { polyfill: false },
  },
  test: {
    include: ["{src,scripts}/**/*.test.ts"],
    environment: "node",
    coverage: {
      // Every number in the app comes from here (ARCHITECTURE section 11).
      include: ["src/domain/**"],
      thresholds: { lines: 90, functions: 90 },
      reporter: ["text-summary"],
    },
  },
});
