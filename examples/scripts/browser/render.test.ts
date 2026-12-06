import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { acceptExample } from "../acceptance.ts";
import { loadBudgets } from "../budgets.ts";
import { DIAGRAMS, diagramDir, diagramNames } from "../paths.ts";
import { repairReport, snapshotUnselected } from "../postchecks.ts";
import { type Manifest, pngDimensions, renderExamples, resolveBrowser, verifyRenderer } from "../render.ts";
import { renderProblems, repairExamples, runAgent, verifyRepairRenders } from "../repair.ts";

// Real Chromium renders. Playwright's browser is used unless CHROME_PATH names one.
const executablePath = process.env.CHROME_PATH;
const browserOption = executablePath ? { executablePath } : {};
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

const VALID =
  '```mermaid\nflowchart LR\n  A[Order] --> B[Ship]\n```\n\n```mermaid\npie\n  "Kept": 3\n  "Returned": 1\n```\n';
const BROKEN = "```mermaid\nflowchart LR\n  A --> \n```\n";

async function scratchRoot(t: { after: (fn: () => Promise<void>) => void }, files: Record<string, string>) {
  const scratch = new URL("../../../tmp/", import.meta.url);

  await mkdir(scratch, { recursive: true });

  const root = await mkdtemp(join(scratch.pathname, "render-browser-"));

  t.after(() => rm(root, { recursive: true, force: true }));

  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(root, DIAGRAMS, path, ".."), { recursive: true });
    await writeFile(join(root, DIAGRAMS, path), content);
  }

  return root;
}

test("every fence renders to validated PNG and SVG files listed in the manifest", async (t) => {
  const root = await scratchRoot(t, { "01-valid/diagram-fixed.md": VALID });
  const out = join(root, "tmp", "renders");

  const manifest = await renderExamples(root, { set: "comparison", out, ...browserOption });

  assert.deepEqual(manifest.failures, []);
  assert.equal(manifest.expected, 24);
  assert.equal(manifest.artifacts.length, 24);
  assert.deepEqual(
    manifest.files.map((file) => file.fences.map((fence) => fence.line)),
    [[1, 6]],
  );

  const onDisk = JSON.parse(await readFile(join(out, "comparison", "manifest.json"), "utf8")) as Manifest;

  assert.deepEqual(onDisk.artifacts, manifest.artifacts);

  for (const artifact of manifest.artifacts) {
    const path = join(out, "comparison", artifact.path);

    assert.equal((await stat(path)).size, artifact.bytes, artifact.id);
    assert.ok(artifact.width > 0 && artifact.height > 0, artifact.id);
  }

  const png = await readFile(join(out, "comparison", "01-valid", "fence-1--dark--black.png"));

  assert.ok(pngDimensions(png).width > 40);
});

test("a comparison that cannot render fails each of its scenarios by name", async (t) => {
  const root = await scratchRoot(t, { "01-broken/diagram-fixed.md": BROKEN });
  const out = join(root, "tmp", "renders");

  const manifest = await renderExamples(root, { set: "comparison", out, ...browserOption });

  assert.equal(manifest.artifacts.length, 0);
  assert.equal(manifest.failures.length, 12);
  assert.ok(manifest.failures.some((failure) => failure.scenario === "01-broken#1/dark/transparent/svg"));
  assert.ok((await stat(join(out, "comparison", "manifest.json"))).isFile());
});

test("deliberately failing originals are recorded separately without failing", async (t) => {
  const root = await scratchRoot(t, { "01-broken/diagram.md": BROKEN, "01-broken/diagram-fixed.md": VALID });
  const out = join(root, "tmp", "renders");

  const manifest = await renderExamples(root, { set: "original", out, ...browserOption });

  assert.deepEqual(manifest.failures, []);
  assert.equal(manifest.renderErrors.length, 6);
  assert.ok(manifest.renderErrors.every((error) => error.scenario.startsWith("01-broken#1/")));
  await assert.rejects(stat(join(out, "comparison")));
});

test("a file without Mermaid fences fails instead of passing with nothing to check", async (t) => {
  const root = await scratchRoot(t, { "01-empty/diagram-fixed.md": "# No diagram here\n" });

  const manifest = await renderExamples(root, {
    set: "comparison",
    out: join(root, "tmp", "renders"),
    ...browserOption,
  });

  assert.deepEqual(
    manifest.failures.map((failure) => failure.reason),
    ["examples/diagrams/01-empty/diagram-fixed.md has no Mermaid fences"],
  );
});

test("the preflight resolves a real browser and renders a test diagram", async () => {
  const browser = await resolveBrowser(executablePath);

  const dimensions = await verifyRenderer(browser);

  assert.ok(dimensions.width > 0 && dimensions.height > 0);
});

test("a repair passes the browser preflight before failing on its own login", async (t) => {
  const root = await scratchRoot(t, { "01-valid/diagram.md": VALID, "01-valid/diagram-fixed.md": "reviewed" });

  await writeFile(join(root, "examples", "fix-prompt.md"), "Repair the diagrams.");
  await writeFile(join(root, "examples", "skill-prompt.md"), "Use the skill.");

  await assert.rejects(
    repairExamples(root, {
      ...(executablePath ? { browser: executablePath } : {}),
      authFile: join(root, "missing-auth.json"),
      examples: [],
      skills: [],
      agentArgs: [],
    }),
    /ENOENT.*missing-auth\.json/,
  );
  assert.equal(await readFile(join(diagramDir(root, "01-valid"), "diagram-fixed.md"), "utf8"), "reviewed");
});

test("verified repair renders write a manifest and fail on a comparison that cannot render", async (t) => {
  const root = await scratchRoot(t, {
    "01-valid/diagram-fixed.md": VALID,
    "02-broken/diagram-fixed.md": BROKEN,
    "03-unselected/diagram-fixed.md": VALID,
  });
  const out = join(root, "tmp", "renders");
  const render = { executablePath: await resolveBrowser(executablePath), out, matrix: "matched" as const };

  await verifyRepairRenders(root, ["01-valid"], render);

  const manifest = JSON.parse(await readFile(join(out, "comparison", "manifest.json"), "utf8")) as Manifest;

  assert.equal(manifest.matrix, "matched");
  assert.equal(manifest.artifacts.length, 8);
  await assert.rejects(stat(join(out, "comparison", "03-unselected")));
  await assert.rejects(
    verifyRepairRenders(root, ["02-broken"], { ...render, out: join(root, "tmp", "renders-broken") }),
    /failed render verification:\n02-broken#1\/light\/white\/png: /,
  );
});

// A radar whose text the dark theme cannot show. The fixture is its own, so a
// regenerated example can never quietly remove the limitation under test.
const RADAR = (config: string) => `# Capability comparison

Family detector: \`radar\`.

\`\`\`mermaid
---
config: ${config}
---
radar-beta
  axis speed["Speed"], reliability["Reliability"], coverage["Coverage"], cost["Cost"]
  curve current["Current"]{3,4,3,4}
  curve target["Target"]{4,5,5,3}
\`\`\`
`;

test("each comparison is accepted on its own evidence, and a broken download rejects it", async (t) => {
  const radar = "22-radar-limited";
  const root = await scratchRoot(t, {
    [`${radar}/diagram.md`]: RADAR('{"themeVariables":{"radar":{"axisColor":"#fff"}}}'),
    [`${radar}/diagram-fixed.md`]: RADAR('{"themeVariables":{"textColor":"#333333"}}'),
  });
  const site = join(root, "site");
  const clean = (await diagramNames(ROOT)).find((name) => name.startsWith("03-"));

  assert.ok(clean);
  await cp(diagramDir(ROOT, clean), diagramDir(root, clean), { recursive: true });

  const names = [clean, radar];
  const surfaces = ["axis speed", "axis reliability", "axis coverage", "axis cost", "legend current", "legend target"];

  for (const name of names) {
    await mkdir(join(site, "examples", name), { recursive: true });
    await writeFile(join(site, "examples", name, "index.html"), "<!doctype html>");
    await mkdir(join(site, "assets", "examples", name), { recursive: true });

    for (const file of ["diagram.md", "diagram-fixed.md"]) {
      await cp(join(diagramDir(root, name), file), join(site, "assets", "examples", name, `${file}.txt`));
    }
  }

  const context = {
    budgets: loadBudgets(
      `${radar}:\n${surfaces
        .map(
          (surface) =>
            `  - { rule: mermaid/contrast-text-below-aa, surface: ${surface}, theme: dark, max: 1, reason: unreadable }`,
        )
        .join("\n")}\n`,
    ),
    renders: await renderExamples(root, { set: "comparison", out: join(root, "tmp", "renders"), ...browserOption }),
    site,
    viewers: {},
  };
  const accepted = await acceptExample(root, radar, context);

  assert.equal(accepted.accepted, true, JSON.stringify(accepted.checks));
  assert.equal(accepted.strict, false, "budgeted findings are never strict success");
  assert.equal(accepted.limitations.length, surfaces.length);
  assert.equal((await acceptExample(root, clean, context)).strict, true);

  await writeFile(join(site, "assets", "examples", clean, "diagram-fixed.md.txt"), "stale download");

  const rejected = await acceptExample(root, clean, context);

  assert.equal(rejected.accepted, false);
  assert.deepEqual(
    rejected.checks.filter((item) => !item.passed).map((item) => [item.name, item.problems]),
    [["site", ["the diagram-fixed.md download differs from its source"]]],
  );
});

test("a successful Agent exit followed by a lint failure fails only the lint post-check", async (t) => {
  const root = await scratchRoot(t, {});
  const name = (await diagramNames(ROOT)).find((entry) => entry.startsWith("03-")) ?? "";
  const fixed = join(diagramDir(root, name), "diagram-fixed.md");
  const agent = join(root, "tmp", "agent.mjs");

  await cp(diagramDir(ROOT, name), diagramDir(root, name), { recursive: true });
  await mkdir(join(root, "examples"), { recursive: true });
  await writeFile(join(root, "examples", "viewer-profiles.yml"), "{}\n");
  await mkdir(join(root, "tmp"), { recursive: true });
  await writeFile(
    agent,
    `import { appendFileSync } from "node:fs";\nappendFileSync(${JSON.stringify(fixed)}, "\\nOrders move fast — mostly.\\n");\n`,
  );

  const before = await snapshotUnselected(root, [name]);
  const outcome = await runAgent(process.execPath, [agent], { cwd: root, env: process.env, input: "" });
  const browser = await resolveBrowser(executablePath);
  const report = await repairReport({
    root,
    names: [name],
    agent: outcome,
    before,
    prior: new Map(),
    profile: async () => [],
    renders: () =>
      renderProblems(root, [name], { executablePath: browser, out: join(root, "tmp", "renders"), matrix: "matched" }),
  });

  assert.equal(outcome.code, 0);
  assert.deepEqual(
    report.checks.map((check) => [check.name, check.passed]),
    [
      ["family", true],
      ["fresh", true],
      ["lint", false],
      ["profile", true],
      ["renders", true],
      ["scope", true],
    ],
  );
  assert.ok(report.lint.some((diagnostic) => diagnostic.example === name));
  assert.equal(report.passed, false);
});
