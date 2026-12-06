import { spawnSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { guardExamples } from "./families.ts";
import { assertOwnedLocation, diagramDir, diagramNames } from "./paths.ts";
import type { AgentOutcome } from "./repair.ts";
import { describeDiagnostic, type LintDiagnostic, strictLint } from "./strict.ts";

// After an Agent exits, every post-check runs on its own, so one failure can
// never hide another. The report records each result beside the Agent's exit.

export type PostCheckName = "family" | "fresh" | "lint" | "profile" | "renders" | "scope";

export interface PostCheck {
  name: PostCheckName;
  passed: boolean;
  problems: string[];
}

// What a run was: its Harness, model, effort and design profile.
export interface RunLabels {
  harness: string;
  model?: string;
  effort?: string;
  designProfile?: string;
}

export interface RepairReport extends Partial<RunLabels> {
  examples: string[];
  agent: { code: number | null; signal: string | null; cancelled: string | null };
  checks: PostCheck[];

  // Every strict-mode Diagnostic, including those of the combined document.
  lint: LintDiagnostic[];
  passed: boolean;
}

// Run each step to completion, recording a thrown error as that step's failure.
export async function runPostChecks(
  steps: ReadonlyArray<readonly [PostCheckName, () => Promise<string[]>]>,
): Promise<PostCheck[]> {
  const checks: PostCheck[] = [];

  for (const [name, step] of steps) {
    const problems = await step().catch((error: unknown) => [error instanceof Error ? error.message : String(error)]);

    checks.push({ name, passed: problems.length === 0, problems });
  }

  return checks;
}

// Each unselected example's repaired output, before the Agent runs.
export async function snapshotUnselected(root: string, names: readonly string[]): Promise<Map<string, string | null>> {
  const others = (await diagramNames(root)).filter((name) => !names.includes(name));

  return new Map(
    await Promise.all(
      others.map(
        async (name) =>
          [name, await readFile(join(diagramDir(root, name), "diagram-fixed.md"), "utf8").catch(() => null)] as const,
      ),
    ),
  );
}

export async function scopeProblems(root: string, before: ReadonlyMap<string, string | null>): Promise<string[]> {
  const problems: string[] = [];

  for (const [name, source] of before) {
    const now = await readFile(join(diagramDir(root, name), "diagram-fixed.md"), "utf8").catch(() => null);

    if (now !== source) {
      problems.push(`unselected example ${name} changed`);
    }
  }

  return problems;
}

// Each selected example's earlier repairs, from the working tree and from the
// committed tree, before the reset. A run that writes one back has copied it
// rather than repaired the original, so its result says nothing about the skill.
export async function snapshotPrior(root: string, names: readonly string[]): Promise<Map<string, string[]>> {
  const prior = new Map<string, string[]>();

  for (const name of names) {
    const dir = diagramDir(root, name);
    const original = await readFile(join(dir, "diagram.md"), "utf8");
    const path = join(dir, "diagram-fixed.md");
    const committed = spawnSync("git", ["show", `HEAD:./${relative(root, path)}`], {
      cwd: root,
      encoding: "utf8",
    });
    const versions = [await readFile(path, "utf8").catch(() => null), committed.status === 0 ? committed.stdout : null];

    prior.set(name, [...new Set(versions.filter((text): text is string => text !== null && text !== original))]);
  }

  return prior;
}

export async function freshProblems(root: string, prior: ReadonlyMap<string, readonly string[]>): Promise<string[]> {
  const problems: string[] = [];

  for (const [name, versions] of prior) {
    const now = await readFile(join(diagramDir(root, name), "diagram-fixed.md"), "utf8");

    if (versions.includes(now)) {
      problems.push(`${name}: diagram-fixed.md is an earlier repair restored, not a new repair`);
    }
  }

  return problems;
}

export interface RepairCheckPlan {
  root: string;
  names: readonly string[];
  agent: AgentOutcome;
  before: ReadonlyMap<string, string | null>;
  prior: ReadonlyMap<string, readonly string[]>;

  // Holds each fence to the staged skill's profile outputs. A raw run, which
  // stages no skill, has no profile, so the check does not apply.
  profile: (() => Promise<string[]>) | null;

  // Renders the selected comparisons and returns their failures.
  renders: () => Promise<string[]>;
}

export async function repairReport(plan: RepairCheckPlan): Promise<RepairReport> {
  let lint: LintDiagnostic[] = [];
  const checks = await runPostChecks([
    ["family", () => guardExamples(plan.root, plan.names)],
    ["fresh", () => freshProblems(plan.root, plan.prior)],
    [
      "lint",
      async () => {
        lint = (await strictLint(plan.root, plan.names)).diagnostics;

        return lint.map(describeDiagnostic);
      },
    ],
    ...(plan.profile ? [["profile", plan.profile] as const] : []),
    ["renders", plan.renders],
    ["scope", () => scopeProblems(plan.root, plan.before)],
  ]);
  const { code, signal, cancelled } = plan.agent;

  return {
    examples: [...plan.names],
    agent: { code, signal, cancelled },
    checks,
    lint,
    passed: code === 0 && checks.every((check) => check.passed),
  };
}

export async function writeReport(root: string, path: string, report: RepairReport): Promise<void> {
  await assertOwnedLocation(root, path);
  await writeFile(path, `${JSON.stringify(report, null, 2)}\n`, { flag: "wx" });
}

export function reportFailure(report: RepairReport): string | null {
  const failed = report.checks.filter((check) => !check.passed);

  if (!failed.length) {
    return null;
  }

  return `Repaired diagrams failed post-checks:\n${failed
    .map((check) => `${check.name}:\n${check.problems.map((problem) => `  ${problem}`).join("\n")}`)
    .join("\n")}`;
}
