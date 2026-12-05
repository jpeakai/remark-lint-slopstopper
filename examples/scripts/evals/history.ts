import { appendFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { PostCheckName } from "../postchecks.ts";
import type { Flavour, Host } from "./catalogue.ts";

// The Eval History: one JSON line per Cell run, passed or failed, appended and
// never rewritten. Rows of one Cell id compare across changes by their SHAs.

export const historyPath = (checkout: string): string => join(checkout, "tmp", "examples", "evals", "history.jsonl");

export interface HistoryRow {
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
  agent: { code: number | null; signal: string | null; cancelled: string | null };

  // Each post-check's result, or null when a cancelled agent left nothing to judge.
  checks: Partial<Record<PostCheckName, boolean>> | null;
  passed: boolean;
  wall_s: number;

  // The Cell's directory, holding its repair, report, renders and agent log.
  dir: string;
}

export async function appendHistory(path: string, row: HistoryRow): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await appendFile(path, `${JSON.stringify(row)}\n`);
}
