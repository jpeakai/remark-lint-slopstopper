#!/usr/bin/env node
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { renderExamples, resolveBrowser } from "./render.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

const HELP = `Usage: bun run render:examples [example ...] [--originals] [--out DIR]

Render each Mermaid fence in the light and dark themes, on white, black and
transparent backgrounds, as PNG and SVG. Every artifact is re-read and
validated, and a manifest.json records sources, scenarios, paths and sizes.

Options:
  --originals  Render diagram.md originals instead of diagram-fixed.md
               comparisons. Their render errors are recorded, not fatal.
  --matched    Render each theme on its own page colour only, as a fast check
  --out DIR    A new output directory inside tmp/ (default: tmp/renders/<time>)
  -h, --help   Show this help and exit

The browser is Playwright's Chromium, or the executable in CHROME_PATH.
CHROME_ARGS adds space-separated Chromium flags, such as --single-process
inside a macOS sandbox that denies Mach service registration.`;

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    options: {
      originals: { type: "boolean", default: false },
      matched: { type: "boolean", default: false },
      out: { type: "string", default: join(ROOT, "tmp", "renders", new Date().toISOString().replace(/[:.]/g, "-")) },
      help: { type: "boolean", short: "h", default: false },
    },
    allowPositionals: true,
    strict: true,
  });

  if (values.help) {
    console.log(HELP);

    return;
  }

  const manifest = await renderExamples(ROOT, {
    set: values.originals ? "original" : "comparison",
    examples: positionals,
    out: values.out,
    executablePath: await resolveBrowser(process.env.CHROME_PATH),
    matrix: values.matched ? "matched" : "full",
  });
  const where = join(values.out, manifest.set, "manifest.json");

  for (const error of manifest.renderErrors) {
    console.error(`render error (recorded): ${error.scenario}: ${error.reason}`);
  }

  if (manifest.failures.length) {
    for (const failure of manifest.failures) {
      console.error(`FAIL ${failure.scenario}: ${failure.reason}`);
    }

    throw new Error(`${manifest.failures.length} scenario failures; see ${where}`);
  }

  console.log(`${manifest.artifacts.length} artifacts verified; manifest ${where}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
