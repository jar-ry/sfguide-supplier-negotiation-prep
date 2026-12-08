#!/usr/bin/env node
// Build the hosted example: a static export of the app on its recorded sample
// data, for GitHub Pages at /sfguide-supplier-negotiation-prep/try. Output: docs/try/.
//
// A static export needs every dynamic page's parameters at build time, and they
// come from the pages the capture visited. A dynamic route no captured page
// reaches has none, so it is set aside for the build (its links 404 in the
// hosted example) and put back afterwards.
import { cpSync, existsSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { execSync } from "node:child_process";

const pages = JSON.parse(readFileSync("samples/index.json", "utf8")).pages ?? [];
const segs = (p) => p.split("/").filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
const reached = (pattern) => pages.some((page) => {
  const got = segs(page.split("?")[0]);
  return got.length >= pattern.length && pattern.every((w, i) => /^\[.+\]$/.test(w) || w === got[i]);
});
const aside = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (!statSync(full).isDirectory()) continue;
    const route = relative("src/app", full).split("/").filter((x) => !/^\(.*\)$/.test(x));
    if (route[0] === "api") continue; // route handlers are left out of the export anyway
    // A layout can take its params from another route's pages (the meeting pack
    // from the meeting pages): use the pattern it passes to paramsFor.
    const layout = join(full, "layout.tsx");
    const from = existsSync(layout) && /paramsFor\("([^"]+)"/.exec(readFileSync(layout, "utf8"));
    if (/^\[.+\]$/.test(name) && !reached(from ? segs(from[1]) : route)) aside.push(full);
    else walk(full);
  }
}
walk("src/app");
const hold = (p) => join(".example-aside", relative("src/app", p).replaceAll("/", "__"));
rmSync(".example-aside", { recursive: true, force: true });
for (const p of aside) {
  if (!existsSync(".example-aside")) execSync("mkdir .example-aside");
  renameSync(p, hold(p));
  console.log("not in the hosted example (no captured page):", relative("src/app", p));
}
try {
  rmSync("public/sample", { recursive: true, force: true });
  cpSync("samples", "public/sample", { recursive: true });
  execSync("next build", {
    stdio: "inherit",
    env: {
      ...process.env,
      HOSTED_EXAMPLE: "true",
      BASE_PATH: "/sfguide-supplier-negotiation-prep/try",
    },
  });
  rmSync("docs/try", { recursive: true, force: true });
  cpSync("out", "docs/try", { recursive: true });
} finally {
  for (const p of aside) renameSync(hold(p), p);
  rmSync(".example-aside", { recursive: true, force: true });
  rmSync("public/sample", { recursive: true, force: true });
}
console.log("hosted example written to docs/try/");
