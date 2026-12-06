import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { PostCheckName } from "../postchecks.ts";
import type { Flavour, Host } from "./catalogue.ts";
import type { SessionMetrics } from "./rollup.ts";

// The Eval History: one JSON line per Cell run, passed or failed, and one per
// reviewer Annotation of a run, appended and never rewritten. Every row names
// its kind. Rows of one Cell id compare across changes by their SHAs, and an
// Annotation's tags accumulate across runs into patterns worth steering on.

export const historyPath = (checkout: string): string => join(checkout, "tmp", "examples", "evals", "history.jsonl");

export interface RunRow {
  kind: "run";
  cell_id: string;
  shell: string;
  at: string;
  sha: { repo: string; dirty: boolean; skill: string | null };
  params: {
    example: string;
    harness: string;
    model: string;
    effort: "low";
    flavour: Flavour;
    host: Host;
  };

  // stalled is present, and true, only when the agent ran past its deadline.
  agent: { code: number | null; signal: string | null; cancelled: string | null; stalled?: true };

  // Each post-check's result, or null when a cancelled agent left nothing to judge.
  checks: Partial<Record<PostCheckName, boolean>> | null;
  passed: boolean;
  wall_s: number;

  // Read from the agent's session log. Absent on rows written before session
  // metrics, which read as unknown, never as zero.
  session?: SessionMetrics;

  // The Cell's directory, holding its agent log and evidence, and the key an
  // Annotation links its run by.
  dir: string;
}

// A reviewer's observation of one run, such as a repair that split too little,
// whether the run passed or failed.
export interface AnnotationRow {
  kind: "annotation";
  cell_id: string;
  at: string;

  // The annotated run's dir, exactly as its run row records it.
  run: string;
  tags: string[];
  note: string;

  // The directory holding the copied evidence, and each file's SHA-256.
  evidence: string;
  files: Record<string, string>;
}

export type HistoryRow = RunRow | AnnotationRow;

export async function appendHistory(path: string, row: HistoryRow): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await appendFile(path, `${JSON.stringify(row)}\n`);
}

// Every row, in order. A row without a known kind is an error, never a guess.
export async function readHistory(path: string): Promise<HistoryRow[]> {
  const text = await readFile(path, "utf8");

  return text
    .split("\n")
    .filter(Boolean)
    .map((line, index) => {
      const row = JSON.parse(line) as { kind?: unknown };

      if (row.kind !== "run" && row.kind !== "annotation") {
        throw new Error(`${path}:${index + 1} has no known kind: ${JSON.stringify(row.kind)}`);
      }

      return row as HistoryRow;
    });
}
