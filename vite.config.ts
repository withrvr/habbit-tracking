/// <reference types="vitest/config" />
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import preact from "@preact/preset-vite";
import { defineConfig, type Plugin } from "vite";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
  version: string;
};

/** Every file under public/, as paths relative to it. */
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
  return out;
}

/**
 * Builds src/sw.ts into dist/sw.js and fills in the list of files to precache, so the
 * app works offline after the first visit (ADR-003). Replaces vite-plugin-pwa/workbox.
 */
function serviceWorker(): Plugin {
  return {
    name: "habit-tracker-sw",
    apply: "build",
    buildStart() {
      this.emitFile({ type: "chunk", id: "src/sw.ts", fileName: "sw.js" });
    },
    generateBundle(_options, bundle) {
      const files = [
        "./",
        ...Object.keys(bundle).filter((f) => f !== "sw.js" && !f.endsWith(".map")),
        ...publicFiles(),
      ];
      const sw = bundle["sw.js"];
      if (sw?.type !== "chunk") throw new Error("sw.js chunk missing");
      const hash = createHash("sha256");
      for (const f of files.sort()) {
        const item = bundle[f];
        hash.update(f);
        if (item) hash.update(item.type === "chunk" ? item.code : String(item.source));
      }
      sw.code = sw.code
        .replace("__PRECACHE__", JSON.stringify(files))
        .replace(
          "__CACHE_VERSION__",
          JSON.stringify(`${pkg.version}-${hash.digest("hex").slice(0, 12)}`),
        );
    },
  };
}

export default defineConfig({
  base: "/habbit-tracking/",
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [preact(), serviceWorker()],
  build: {
    target: "es2022",
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
