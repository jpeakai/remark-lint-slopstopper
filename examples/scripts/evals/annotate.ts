import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { assertOwnedLocation } from "../paths.ts";
import { type AnnotationRow, appendHistory, historyPath, type RunRow, readHistory } from "./history.ts";

// A reviewer's Annotation of one run: tags that accumulate across runs, a
// note, and a copy of the run's evidence that outlives its Cell directory.

export interface AnnotateOptions {
  // The run's Cell directory, absolute or from the checkout root.
  run: string;
  tags: string[];
  note: string;
}

const TAG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const annotationsDir = (checkout: string): string => join(checkout, "tmp", "examples", "evals", "annotations");

function assertAnnotation(options: AnnotateOptions): void {
  if (!options.tags.length) {
    throw new Error("An Annotation needs at least one --tag");
  }

  const bad = options.tags.filter((tag) => !TAG.test(tag));

  if (bad.length) {
    throw new Error(`Tags are lowercase kebab-case, such as under-split: ${bad.join(", ")}`);
  }

  if (!options.note.trim()) {
    throw new Error("An Annotation needs a --note saying what was observed");
  }
}

async function findRun(checkout: string, dir: string): Promise<RunRow> {
  const run = (await readHistory(historyPath(checkout))).find((row) => row.kind === "run" && row.dir === dir);

  if (run?.kind !== "run") {
    throw new Error(`No run row in ${historyPath(checkout)} has dir ${dir}`);
  }

  return run;
}

// The files that make up a run's evidence. A run that was judged has a
// report; a cancelled one does not.
function evidenceFiles(run: RunRow): Record<string, string> {
  return {
    "agent.log": join(run.dir, "agent.log"),
    "diagram-fixed.md": join(run.dir, "evidence", "diagram-fixed.md"),
    ...(run.checks ? { "report.json": join(run.dir, "evidence", "report.json") } : {}),
  };
}

const compactTime = (at: string): string => at.replace(/[-:]/g, "").replace(/\.\d+/, "");

export async function annotate(
  checkout: string,
  options: AnnotateOptions,
  now: Date = new Date(),
): Promise<AnnotationRow> {
  assertAnnotation(options);

  const run = await findRun(checkout, resolve(checkout, options.run));
  const at = now.toISOString();
  const evidence = join(annotationsDir(checkout), run.cell_id, compactTime(at));

  await assertOwnedLocation(checkout, evidence);
  await mkdir(join(evidence, ".."), { recursive: true });

  // Exclusive, so a second Annotation in the same second never mixes evidence.
  await mkdir(evidence);

  const files: Record<string, string> = {};

  for (const [name, source] of Object.entries(evidenceFiles(run))) {
    await copyFile(source, join(evidence, name), constants.COPYFILE_EXCL);
    files[name] = createHash("sha256")
      .update(await readFile(join(evidence, name)))
      .digest("hex");
  }

  const row: AnnotationRow = {
    kind: "annotation",
    cell_id: run.cell_id,
    at,
    run: run.dir,
    tags: options.tags,
    note: options.note.trim(),
    evidence,
    files,
  };

  await appendHistory(historyPath(checkout), row);

  return row;
}
