import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createDocument } from "../../src/document/context.ts";
import { fences } from "../../src/mermaid/markdown.ts";
import { extractStats } from "../../src/mermaid/parsing/statistics.ts";
import { DIAGRAMS } from "./paths.ts";

// A repair never changes a diagram's type: every diagram in a comparison must
// be the same Mermaid family as the original it repairs.

// Detector names Mermaid uses for one family. Layout engines such as ELK stay
// distinct, so losing one is still a family change.
const ALIASES: Record<string, string> = {
  "flowchart-v2": "flowchart",
  graph: "flowchart",
  class: "classDiagram",
  "classDiagram-v2": "classDiagram",
  state: "stateDiagram",
  "stateDiagram-v2": "stateDiagram",
};

export const normalFamily = (type: string): string => ALIASES[type] ?? type;

async function diagrams(path: string): Promise<{ family: string }[]> {
  const markdown = await readFile(path, "utf8");

  return Promise.all(
    fences(createDocument(markdown)).map(async (fence) => ({
      family: normalFamily((await extractStats(fence.value)).diagram_type),
    })),
  );
}

// Problems for one example, each naming its file.
export async function guardExample(root: string, example: string): Promise<string[]> {
  const originalPath = join(DIAGRAMS, example, "diagram.md");
  const comparisonPath = join(DIAGRAMS, example, "diagram-fixed.md");
  const [original] = await diagrams(join(root, originalPath));
  const comparison = await diagrams(join(root, comparisonPath));

  if (!original) {
    return [`${originalPath}: has no Mermaid diagram`];
  }

  if (!comparison.length) {
    return [`${comparisonPath}: has no Mermaid diagram`];
  }

  return comparison
    .filter((diagram) => diagram.family !== original.family)
    .map((diagram) => `${comparisonPath}: ${diagram.family} replaces the original ${original.family}`);
}

export async function guardExamples(root: string, examples: readonly string[]): Promise<string[]> {
  const problems: string[] = [];

  for (const example of examples) {
    problems.push(...(await guardExample(root, example)));
  }

  return problems;
}
