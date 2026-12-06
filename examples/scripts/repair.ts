import { spawn } from "node:child_process";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Writable } from "node:stream";
import type { SessionSource } from "./evals/sessions/capture.ts";
import { type AgentLaunch, HARNESSES } from "./harness.ts";
import type { Harness, Options } from "./options.ts";
import { assertOwnedLocation, diagramDir } from "./paths.ts";
import {
  type RepairReport,
  type RunLabels,
  repairReport,
  reportFailure,
  snapshotPrior,
  snapshotUnselected,
  writeReport,
} from "./postchecks.ts";
import { type ProfileExpectation, profileExpectation, profileProblems } from "./profile-check.ts";
import { exampleNames, type Matrix, renderExamples, resolveBrowser, verifyRenderer } from "./render.ts";
import { createRunDir, selectedSkills } from "./run-dir.ts";

export interface AgentOutcome {
  code: number | null;
  signal: NodeJS.Signals | null;

  // The first cancellation the parent received, whatever the child did with it.
  cancelled: NodeJS.Signals | null;

  // Set when the agent ran past its deadline and was killed: a stall, not a
  // cancellation, so it fails its own run and nothing else.
  stalled?: true;
}

// How long a stalled agent has to exit after SIGTERM before SIGKILL.
const KILL_GRACE_MS = 10_000;

// Where an agent's output goes: this terminal, or an open file descriptor.
type AgentOutput = "inherit" | number;

// Run an agent with the prompt on stdin, forwarding cancellation to it. The
// parent remembers its own first cancellation, because a child may catch the
// signal and still exit zero.
export function runAgent(
  command: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv; input: string; output?: AgentOutput; deadlineMs?: number },
): Promise<AgentOutcome> {
  return new Promise((resolve, reject) => {
    let cancelled: NodeJS.Signals | null = null;
    let stalled = false;
    const timers: NodeJS.Timeout[] = [];
    const output = options.output ?? "inherit";
    const child = spawn(command, args, { cwd: options.cwd, env: options.env, stdio: ["pipe", output, output] });

    // An agent past its deadline is asked to stop, then killed.
    if (options.deadlineMs !== undefined) {
      timers.push(
        setTimeout(() => {
          stalled = true;
          child.kill("SIGTERM");
          timers.push(setTimeout(() => child.kill("SIGKILL"), KILL_GRACE_MS));
        }, options.deadlineMs),
      );
    }

    // stdin is a pipe, so Node always opens it.
    const stdin = child.stdin as Writable;
    const forward = (signal: NodeJS.Signals) => () => {
      cancelled ??= signal;
      child.kill(signal);
    };

    const interrupt = forward("SIGINT");
    const terminate = forward("SIGTERM");
    const cleanup = () => {
      for (const timer of timers) {
        clearTimeout(timer);
      }

      process.removeListener("SIGINT", interrupt);
      process.removeListener("SIGTERM", terminate);
    };

    process.on("SIGINT", interrupt);
    process.on("SIGTERM", terminate);
    stdin.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code !== "EPIPE") {
        cleanup();
        reject(error);
      }
    });
    stdin.end(options.input);
    child.on("error", (error) => {
      cleanup();
      reject(error);
    });
    child.on("exit", (code, signal) => {
      cleanup();
      resolve({ code, signal, cancelled, ...(stalled ? { stalled } : {}) });
    });
  });
}

// Apply an agent's outcome to this process. A cancellation, the parent's or
// the child's own signal, ends this process with that signal once the
// forwarding listeners are gone; nothing after it may run.
export function settleAgent(outcome: AgentOutcome): "cancelled" | "failed" | "succeeded" {
  const signal = outcome.cancelled ?? outcome.signal;

  if (signal) {
    process.kill(process.pid, signal);

    return "cancelled";
  }

  process.exitCode = outcome.code ?? 1;

  return outcome.code === 0 ? "succeeded" : "failed";
}

// The shared environment is what the verified preflight hands to the agent
// and its subagents.
function runHarness(
  root: string,
  launch: AgentLaunch,
  prompt: string,
  {
    shared,
    output,
    deadlineMs,
  }: { shared: Record<string, string>; output?: AgentOutput | undefined; deadlineMs?: number | undefined },
) {
  return runAgent(launch.command, launch.args, {
    cwd: root,
    env: { ...process.env, ...shared, ...launch.env },
    input: prompt,
    ...(output === undefined ? {} : { output }),
    ...(deadlineMs === undefined ? {} : { deadlineMs }),
  });
}

// The repair prompt, told which staged skills to read and which example it owns.
export async function repairPrompt(
  root: string,
  names: readonly string[],
  skills: readonly string[],
  options: Pick<Options, "designProfile" | "raw">,
): Promise<string> {
  let prompt = await readFile(join(root, "examples", "fix-prompt.md"), "utf8");

  // A raw run names no skill, so it reads the base prompt alone.
  if (!options.raw) {
    prompt += `\n${await readFile(join(root, "examples", "skill-prompt.md"), "utf8")}`;
  }

  if (skills.length) {
    prompt += `\nUse these local skills for repair guidance for the jpai-essentials:mermaidjs-diagrams guidance. Read their SKILL.md files and relevant references, and pass these paths to every subagent:\n${skills.map((path) => `- ${path}`).join("\n")}\n`;
  }

  if (options.designProfile) {
    prompt += `\nUse the \`${options.designProfile}\` design profile for every diagram: pass \`--design-profile ${options.designProfile}\` to the skill's design_profile.ts palette commands.\n`;
  }

  if (names.length === 1) {
    prompt += `\nFor this run, restrict all delegation, edits and verification to examples/diagrams/${names[0]}/diagram-fixed.md. Leave every other example unchanged.\n`;
  }

  return prompt;
}

// Visual verification must work before any comparison is overwritten, and
// before a run directory receives a copy of the saved login.
async function verifiedBrowser(options: Options): Promise<string> {
  const browser = await resolveBrowser(options.browser ?? process.env.CHROME_PATH).catch((error: Error) => {
    throw new Error(`${error.message} No fixed diagrams were reset.`);
  });

  await verifyRenderer(browser).catch((error: Error) => {
    throw new Error(`${error.message} No fixed diagrams were reset.`);
  });

  return browser;
}

// What a run is: its Harness, model, effort and design profile.
const labelsOf = (options: Options): RunLabels => ({
  harness: options.harness ?? "codex",
  ...(options.model ? { model: options.model } : {}),
  ...(options.effort ? { effort: options.effort } : {}),
  ...(options.designProfile ? { designProfile: options.designProfile } : {}),
});

// A run directory with its Harness prepared, once the browser is verified.
async function prepareRun(root: string, options: Options, labels: RunLabels) {
  if (options.runDir) {
    await assertOwnedLocation(root, options.runDir);
  }

  const browser = await verifiedBrowser(options);
  const harness = labels.harness as Harness;
  const sources = await selectedSkills(options.skills);
  const run = await createRunDir(root, harness, options.runDir);
  const prepared = await HARNESSES[harness]({
    root,
    run,
    sources,
    model: options.model,
    effort: options.effort,
    agentArgs: options.agentArgs,
    options,
  });
  const scratch = join(run, "tmp");

  await mkdir(scratch, { recursive: true });
  await assertOwnedLocation(root, join(run, "renders"));
  console.error(`Browser: ${browser}`);
  console.error(`Harness: ${labels.harness}, run ${run}`);

  return { ...prepared, browser, run, scratch };
}

export async function repairExamples(root: string, options: Options): Promise<void> {
  const outcome = await repair(root, options);

  if (settleAgent(outcome.agent) === "cancelled" || !outcome.report) {
    return;
  }

  const failure = reportFailure(outcome.report);

  if (failure) {
    throw new Error(failure);
  }
}

// How one repair differs from a plain run of the runner. An eval Cell reads
// earlier repairs from the checkout it copied, and sends the agent's output to
// its own log.
export interface RepairSeam {
  priorRoot?: string;
  output?: AgentOutput;

  // An agent still running after this many milliseconds has stalled, and is killed.
  deadlineMs?: number;
}

export interface RepairOutcome {
  agent: AgentOutcome;

  // Null when the agent was cancelled, since no post-check judges it then.
  report: RepairReport | null;
  run: string;

  // Where the agent wrote its session log.
  sessions: SessionSource;

  // Wall-clock seconds the agent process ran.
  wallS: number;
}

// A raw run stages nothing of the skill.
function assertRaw(options: Options): void {
  if (options.raw && (options.skills.length || options.designProfile)) {
    throw new Error("A raw run stages no skill and no design profile");
  }
}

// The profile a run's fences are held to; a raw run, staging no skill, has none.
const runProfile = (root: string, skills: readonly string[], options: Options): ProfileExpectation | null =>
  options.raw ? null : profileExpectation(root, skills, options.designProfile);

// One repair from reset to report, leaving this process's exit to the caller.
export async function repair(root: string, options: Options, seam: RepairSeam = {}): Promise<RepairOutcome> {
  assertRaw(options);

  const names = await exampleNames(root, options.examples);

  if (!names.length) {
    throw new Error("No examples found");
  }

  const labels = labelsOf(options);
  const { skills, launch, sessions, browser, run, scratch } = await prepareRun(root, options, labels);

  // Read before the Agent starts: a run whose profile cannot be read never resets a repair.
  const profile = runProfile(root, skills, options);
  const prompt = await repairPrompt(root, names, skills, options);
  const before = await snapshotUnselected(root, names);
  const prior = await snapshotPrior(seam.priorRoot ?? root, names);
  const kept = await snapshotSelected(root, names);

  for (const name of names) {
    await copyFile(join(diagramDir(root, name), "diagram.md"), join(diagramDir(root, name), "diagram-fixed.md"));
  }

  const started = performance.now();
  const agent = await runHarness(root, launch, prompt, {
    shared: { CHROME_PATH: browser, TMPDIR: scratch },
    output: seam.output,
    deadlineMs: seam.deadlineMs,
  });
  const wallS = Math.round(performance.now() - started) / 1000;

  // A cancelled or stalled run ends without post-checks, so it restores first.
  if (agent.cancelled ?? agent.signal ?? agent.stalled) {
    await restoreSelected(root, run, kept);

    return { agent, report: null, run, sessions, wallS };
  }

  try {
    const report = await reportRepair(root, {
      labels,
      run,
      names,
      agent,
      before,
      prior,
      browser,
      profile,
      render: options.render,
    });

    return { agent, report, run, sessions, wallS };
  } finally {
    if (agent.code !== 0) {
      await restoreSelected(root, run, kept);
    }
  }
}

// The selected comparisons as they stood before the reset.
export async function snapshotSelected(root: string, names: readonly string[]): Promise<Map<string, string>> {
  return new Map(
    await Promise.all(
      names.map(
        async (name) => [name, await readFile(join(diagramDir(root, name), "diagram-fixed.md"), "utf8")] as const,
      ),
    ),
  );
}

// An agent that did not finish, out of quota or cancelled, must not cost the
// earlier repairs: its attempt moves to the run directory as evidence, after
// the post-checks have judged it, and each comparison returns as it was.
export async function restoreSelected(root: string, run: string, kept: ReadonlyMap<string, string>): Promise<void> {
  for (const [name, text] of kept) {
    const path = join(diagramDir(root, name), "diagram-fixed.md");
    const attempt = join(run, "attempt", name);

    await mkdir(attempt, { recursive: true });
    await copyFile(path, join(attempt, "diagram-fixed.md"));
    await writeFile(path, text);
  }

  console.error(
    `The agent did not finish: ${kept.size} comparisons restored; its attempt is in ${join(run, "attempt")}`,
  );
}

interface Finished {
  // What this run was: its Harness, model, effort and design profile.
  labels: RunLabels;
  run: string;
  names: readonly string[];
  agent: AgentOutcome;
  before: ReadonlyMap<string, string | null>;
  prior: ReadonlyMap<string, readonly string[]>;
  browser: string;
  profile: ProfileExpectation | null;
  render?: Matrix | undefined;
}

// Family, strict lint, renders and scope each run whatever the Agent's exit
// or another check's result; a repair always keeps each example's family.
async function reportRepair(root: string, run: Finished): Promise<RepairReport> {
  const out = join(run.run, "renders");
  const report = await repairReport({
    root,
    names: run.names,
    agent: run.agent,
    before: run.before,
    prior: run.prior,
    profile: run.profile ? () => profileProblems(root, run.names, run.profile as ProfileExpectation) : null,
    renders: () => renderProblems(root, run.names, { executablePath: run.browser, out, matrix: run.render }),
  });
  const reportPath = join(run.run, "report.json");

  await writeReport(root, reportPath, { ...run.labels, ...report });
  console.error(`Repair report: ${reportPath}`);

  return report;
}

// A later check must not turn an agent's nonzero exit into a generic 1.
export const failureExitCode = (current: string | number | null | undefined): number =>
  typeof current === "number" && current !== 0 ? current : 1;

interface RenderTarget {
  executablePath: string;
  out: string;
  matrix?: Matrix | undefined;
}

// Render each selected comparison and list every missing, empty or invalid
// artifact; the manifest stays in the run directory as evidence.
// One comparison's renders normally take under a minute.
const RENDER_DEADLINE_MS = 10 * 60_000;

export async function renderProblems(root: string, names: readonly string[], render: RenderTarget): Promise<string[]> {
  const manifest = await renderExamples(root, {
    set: "comparison",
    examples: [...names],
    out: render.out,
    executablePath: render.executablePath,
    matrix: render.matrix ?? "full",
    deadlineMs: RENDER_DEADLINE_MS,
  });

  console.error(`Render manifest: ${join(render.out, "comparison", "manifest.json")}`);

  return manifest.failures.map((f) => `${f.scenario}: ${f.reason}`);
}

export async function verifyRepairRenders(root: string, names: readonly string[], render: RenderTarget): Promise<void> {
  const problems = await renderProblems(root, names, render);

  if (problems.length) {
    throw new Error(`Repaired diagrams failed render verification:\n${problems.join("\n")}`);
  }
}
