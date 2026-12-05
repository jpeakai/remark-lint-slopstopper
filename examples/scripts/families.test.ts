import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { guardExample, guardExamples, normalFamily } from "./families.ts";
import { DIAGRAMS, diagramDir, diagramNames } from "./paths.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));

async function scratch(t: { after: (fn: () => Promise<void>) => void }) {
  await mkdir(join(root, "tmp"), { recursive: true });

  const dir = await mkdtemp(join(root, "tmp", "families-"));

  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, DIAGRAMS), { recursive: true });

  return dir;
}

test("every example keeps its original diagram family", async () => {
  const examples = await diagramNames(root);

  assert.deepEqual(await guardExamples(root, examples), []);
});

test("equivalent flowchart, class and state detectors share a family, but ELK stays distinct", () => {
  assert.deepEqual(
    ["graph", "flowchart", "flowchart-v2", "class", "classDiagram-v2", "stateDiagram-v2", "flowchart-elk"].map(
      normalFamily,
    ),
    ["flowchart", "flowchart", "flowchart", "classDiagram", "classDiagram", "stateDiagram", "flowchart-elk"],
  );
});

test("any family change and a missing diagram are rejected by file", async (t) => {
  const dir = await scratch(t);

  await mkdir(diagramDir(dir, "01-a"));
  await writeFile(join(diagramDir(dir, "01-a"), "diagram.md"), "```mermaid\nflowchart LR\n  A --> B\n```\n");
  await writeFile(join(diagramDir(dir, "01-a"), "diagram-fixed.md"), '```mermaid\npie\n  "A": 1\n```\n');
  await mkdir(diagramDir(dir, "02-b"));
  await writeFile(join(diagramDir(dir, "02-b"), "diagram.md"), "```mermaid\nflowchart LR\n  A --> B\n```\n");
  await writeFile(join(diagramDir(dir, "02-b"), "diagram-fixed.md"), "# The diagram went missing\n");
  await mkdir(diagramDir(dir, "03-c"));
  await writeFile(join(diagramDir(dir, "03-c"), "diagram.md"), "```mermaid\nsankey\n\nA,B,5\n```\n");
  await writeFile(join(diagramDir(dir, "03-c"), "diagram-fixed.md"), "```mermaid\nflowchart LR\n  A -->|5| B\n```\n");

  assert.deepEqual(await guardExample(dir, "01-a"), [
    "examples/diagrams/01-a/diagram-fixed.md: pie replaces the original flowchart",
  ]);
  assert.deepEqual(await guardExample(dir, "02-b"), [
    "examples/diagrams/02-b/diagram-fixed.md: has no Mermaid diagram",
  ]);
  assert.deepEqual(await guardExample(dir, "03-c"), [
    "examples/diagrams/03-c/diagram-fixed.md: flowchart replaces the original sankey",
  ]);
});
