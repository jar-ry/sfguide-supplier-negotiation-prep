#!/usr/bin/env node
// Build the hosted example: a static export of the app on its recorded sample
// data, for GitHub Pages at /sfguide-supplier-negotiation-prep/try. Output: docs/try/.
import { cpSync, rmSync } from "node:fs";
import { execSync } from "node:child_process";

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
rmSync("public/sample", { recursive: true, force: true });
console.log("hosted example written to docs/try/");
