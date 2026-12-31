/**
 * Fail the Pages deploy if dist/ is not the Vite production build.
 * GitHub Pages currently publishes the repository root when Source is a branch,
 * and that source index.html loads /src/main.tsx, which 404s and leaves a blank page.
 */
import { existsSync, readFileSync } from "node:fs";

const htmlPath = "dist/index.html";
const required = [
  "dist/sw.js",
  "dist/manifest.webmanifest",
  "dist/icons/icon.svg",
  "dist/icons/icon-192.png",
  "dist/icons/icon-512.png",
  "dist/link-preview.jpg",
];

if (!existsSync(htmlPath)) {
  console.error(`${htmlPath} is missing. Run npm run build before deploying.`);
  process.exit(1);
}

const html = readFileSync(htmlPath, "utf8");
const problems = [];

if (html.includes("/src/main.tsx") || html.includes("src/main.tsx")) {
  problems.push("dist/index.html still loads the unbuilt /src/main.tsx entry.");
}
if (!/src="\/habbit-tracking\/assets\/[^"]+\.js"/.test(html)) {
  problems.push("dist/index.html does not load a hashed script under /habbit-tracking/assets/.");
}
if (!/href="\/habbit-tracking\/assets\/[^"]+\.css"/.test(html)) {
  problems.push(
    "dist/index.html does not load a hashed stylesheet under /habbit-tracking/assets/.",
  );
}
if (!html.includes('content="https://withrvr.github.io/habbit-tracking/link-preview.jpg"')) {
  problems.push("dist/index.html does not name the picture for shared links by its whole address.");
}
for (const file of required) {
  if (!existsSync(file)) problems.push(`${file} is missing from the Pages artifact.`);
}

if (problems.length) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}

console.log("Pages build looks publishable.");
