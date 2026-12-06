import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { copyFile, mkdir, open, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import type { Options } from "../options.ts";
import { diagramDir } from "../paths.ts";
import type { Matrix } from "../render.ts";
import type { RepairOutcome, RepairSeam } from "../repair.ts";
import { type Cell, cellId, exampleNumber } from "./catalogue.ts";
import type { RunRow } from "./history.ts";
import { readPrices } from "./prices.ts";
import { parseSession, rollup } from "./rollup.ts";
import { captureSessions } from "./sessions/capture.ts";
import { createWorkspace } from "./workspace.ts";

// One Cell: a fresh agent session repairing one example at effort low, judged
// by the post-checks and timed around the agent process.

export type RepairFn = (root: string, options: Options, seam: RepairSeam) => Promise<RepairOutcome>;

// What every Cell of one Shell run shares.
export interface CellContext {
  shell: string;
  stamp: string;
  inplace: boolean;
  skills: string[];
  sha: RunRow["sha"];
  browser?: string | undefined;
  authFile?: string | undefined;
  render?: Matrix | undefined;
  repair: RepairFn;
}

export const cellsDir = (checkout: string): string => join(checkout, "tmp", "examples", "evals", "cells");

// The repository and skill revisions a row was measured at.
export function revisions(checkout: string, skills: readonly string[]): RunRow["sha"] {
  const git = (cwd: string, ...args: string[]) => spawnSync("git", args, { cwd, encoding: "utf8" });
  const repo = git(checkout, "rev-parse", "--short", "HEAD");

  if (repo.status !== 0) {
    throw new Error(`git rev-parse failed in ${checkout}: ${repo.stderr.trim()}`);
  }

  return {
    repo: repo.stdout.trim(),
    dirty: git(checkout, "status", "--porcelain").stdout.trim() !== "",
    skill: skills.length ? contentRevision(skills) : null,
  };
}

// An installed skill is a plain folder, and may sit inside an unrelated
// repository, so its revision is a hash of every file path and content in
// each staged skill, in order.
function contentRevision(skills: readonly string[]): string {
  const hash = createHash("sha256");

  for (const skill of skills) {
    const files = readdirSync(skill, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(skill, join(entry.parentPath, entry.name)))
      .sort();

    for (const file of files) {
      hash
        .update(`${file}\0`)
        .update(readFileSync(join(skill, file)))
        .update("\0");
    }
  }

  return hash.digest("hex").slice(0, 12);
}

// What a Cell asks of one repair.
function cellOptions(cell: Cell, context: CellContext, runDir: string): Options {
  const raw = cell.flavour === "raw";

  return {
    examples: [cell.example],
    harness: cell.harness,
    model: cell.model,
    effort: "low",
    ...(raw ? { raw } : { designProfile: cell.flavour }),
    runDir,
    skills: raw ? [] : context.skills,
    agentArgs: [],
    ...(context.browser ? { browser: context.browser } : {}),
    ...(context.authFile ? { authFile: context.authFile } : {}),
    ...(context.render ? { render: context.render } : {}),
  };
}

// A Cell's agent normally finishes in 2 to 4 minutes; one still running after
// 20 has stalled, and is killed so the Shell moves on.
const AGENT_DEADLINE_MS = 20 * 60_000;

export async function runCell(checkout: string, cell: Cell, context: CellContext): Promise<RunRow> {
  const id = cellId(cell);
  const dir = join(cellsDir(checkout), id, context.stamp);

  await mkdir(dir, { recursive: true });

  // An isolated Cell repairs its own copy; an in-place Cell repairs the checkout.
  const root = context.inplace ? checkout : await createWorkspace(checkout, join(dir, "workspace"));

  // A raw Cell stages no skill, so it has no skill revision and no design profile.
  const raw = cell.flavour === "raw";
  const options = cellOptions(cell, context, context.inplace ? join(dir, "run") : join(root, "tmp", "run"));
  const log = await open(join(dir, "agent.log"), "wx");

  try {
    const outcome = await context.repair(root, options, {
      priorRoot: checkout,
      output: log.fd,
      deadlineMs: AGENT_DEADLINE_MS,
    });

    await keepEvidence(root, cell.example, outcome, join(dir, "evidence"));
    await captureSessions(outcome.sessions, join(dir, "evidence", "sessions"));

    const threads = await parseSession(outcome.sessions, join(dir, "evidence", "sessions"));

    return {
      kind: "run",
      cell_id: id,
      shell: context.shell,
      at: new Date().toISOString(),
      sha: raw ? { ...context.sha, skill: null } : context.sha,
      params: {
        example: exampleNumber(cell.example),
        harness: cell.harness,
        model: cell.model,
        effort: "low",
        flavour: cell.flavour,
        host: cell.host,
      },
      agent: outcome.agent,
      checks: outcome.report
        ? Object.fromEntries(outcome.report.checks.map((check) => [check.name, check.passed]))
        : null,
      passed: outcome.report?.passed ?? false,
      wall_s: outcome.wallS,
      session: rollup(readPrices(), cell.harness, threads),
      dir,
    };
  } finally {
    await log.close();
  }
}

// What a reviewer judges, kept in the Cell's own directory: the repair the
// agent left and the post-check report. An agent that did not finish had its
// comparison restored, so its repair is the attempt the run directory kept.
async function keepEvidence(root: string, example: string, outcome: RepairOutcome, evidence: string): Promise<void> {
  const { code, signal, cancelled, stalled } = outcome.agent;
  const repaired =
    (cancelled ?? signal ?? stalled ?? code !== 0)
      ? join(outcome.run, "attempt", example, "diagram-fixed.md")
      : join(diagramDir(root, example), "diagram-fixed.md");

  await mkdir(evidence, { recursive: true });
  await copyFile(repaired, join(evidence, "diagram-fixed.md"));

  if (outcome.report) {
    await writeFile(join(evidence, "report.json"), `${JSON.stringify(outcome.report, null, 2)}\n`);
  }
}
