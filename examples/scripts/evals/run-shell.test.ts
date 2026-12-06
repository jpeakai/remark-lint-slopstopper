import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { prepareClaude } from "../claude-agent.ts";
import type { Options } from "../options.ts";
import type { RepairOutcome, RepairSeam } from "../repair.ts";
import type { RepairFn } from "./cell.ts";
import { parseEvalOptions } from "./cli.ts";
import { historyPath, type RunRow, readHistory } from "./history.ts";
import { heartbeatLine, runShell, type ShellOptions } from "./run-shell.ts";

const TMP = fileURLToPath(new URL("../../../tmp/", import.meta.url));
const FIXTURES = fileURLToPath(new URL("sessions/fixtures/", import.meta.url));
const CLAUDE_SESSION = "c75a9b95-eb21-468b-bd54-6006bf399968";

// Like each Harness, the agent writes a recorded session log where the run
// expects it: Codex under the run's private home, Claude at its derived path.
async function writeSession(run: string, harness: string): Promise<RepairOutcome["sessions"]> {
  if (harness === "claude") {
    const log = join(run, "claude-projects", `${CLAUDE_SESSION}.jsonl`);

    await mkdir(join(run, "claude-projects"), { recursive: true });
    await cp(join(FIXTURES, "claude", `${CLAUDE_SESSION}.jsonl`), log);

    return { harness: "claude", log };
  }

  const home = join(run, "codex-home");

  await cp(join(FIXTURES, "codex-review"), join(home, "sessions", "2026", "12", "06"), { recursive: true });

  return { harness: "codex", home };
}

const INNER = ["01-flowchart--a", "02-flowchart--b", "08-sequenceDiagram--c", "10-erDiagram--d", "30-stateDiagram--e"];

const git = (cwd: string, ...args: string[]) => spawnSync("git", args, { cwd, encoding: "utf8" });

// A real git checkout holding the five inner examples and one outer one.
async function checkout(t: { after: (fn: () => Promise<void>) => void }): Promise<string> {
  await mkdir(TMP, { recursive: true });

  const root = await mkdtemp(join(TMP, "shell-"));

  t.after(() => rm(root, { recursive: true, force: true }));
  git(root, "init", "-q");
  await mkdir(join(root, "node_modules"), { recursive: true });
  await writeFile(join(root, ".gitignore"), "node_modules/\ntmp/\n");

  for (const name of [...INNER, "03-flowchart--outer"]) {
    await mkdir(join(root, "examples", "diagrams", name), { recursive: true });
    await writeFile(join(root, "examples", "diagrams", name, "diagram.md"), `original ${name}`);
    await writeFile(join(root, "examples", "diagrams", name, "diagram-fixed.md"), `earlier repair ${name}`);
  }

  git(root, "add", ".");
  git(root, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "base");

  return root;
}

interface Call {
  root: string;
  options: Options;
  seam: RepairSeam;
}

// A real repair stand-in: it writes a repair into the root it is given and
// reports each Cell as the outcome function decides, recording concurrency.
// The first repairs wait until `together` of them run at once, so a peak does
// not depend on how fast each workspace is copied; a pool that never reaches
// it is released after a few seconds and fails on its peak.
function repairer(outcome: (call: Call) => Partial<RepairOutcome> = () => ({}), together = 1) {
  const calls: Call[] = [];
  let running = 0;
  let peak = 0;
  let release = () => {};
  const gathered = new Promise<void>((resolve) => {
    release = resolve;
    setTimeout(resolve, 5000).unref();
  });
  const repair: RepairFn = async (root, options, seam) => {
    running += 1;
    peak = Math.max(peak, running);
    calls.push({ root, options, seam });

    if (running >= together) {
      release();
    }

    await writeFile(join(root, "examples", "diagrams", options.examples[0] ?? "", "diagram-fixed.md"), "new repair");
    await gathered;
    await new Promise((resolve) => setTimeout(resolve, 20));
    running -= 1;

    const sessions = await writeSession(join(root, "tmp", "run"), options.harness ?? "codex");

    const result: RepairOutcome = {
      agent: { code: 0, signal: null, cancelled: null },
      report: {
        examples: options.examples,
        agent: { code: 0, signal: null, cancelled: null },
        checks: [
          { name: "family", passed: true, problems: [] },
          { name: "lint", passed: true, problems: [] },
        ],
        lint: [],
        passed: true,
      },
      run: join(root, "tmp", "run"),
      sessions,
      wallS: 1.5,
      ...outcome({ root, options, seam }),
    };
    const { code, signal, cancelled } = result.agent;

    // Like the real repair, an agent that did not finish leaves its attempt
    // in the run directory.
    if (cancelled ?? signal ?? code !== 0) {
      const attempt = join(result.run, "attempt", options.examples[0] ?? "");

      await mkdir(attempt, { recursive: true });
      await writeFile(join(attempt, "diagram-fixed.md"), "unfinished attempt");
    }

    return result;
  };

  return { repair, calls, peak: () => peak };
}

const shell = (overrides: Partial<ShellOptions>): ShellOptions => ({
  shell: "S1",
  allowT4: false,
  inplace: false,
  skills: [],
  ...overrides,
});

// Every row a Shell appends is a run row.
const history = async (root: string): Promise<RunRow[]> =>
  (await readHistory(historyPath(root))).map((row) => {
    assert.equal(row.kind, "run");

    return row as RunRow;
  });

test("isolated Cells run in parallel in their own copies and each appends a row", async (t) => {
  const root = await checkout(t);
  const fake = repairer(undefined, 3);
  const run = await runShell(root, shell({ jobs: 3 }), fake.repair);
  const rows = await history(root);

  assert.equal(run.cancelled, null);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows.map((row) => row.cell_id).sort(), [
    "01.claude.opus-5-5.osakanights.github",
    "02.claude.opus-5-5.osakanights.github",
    "08.claude.opus-5-5.osakanights.github",
    "10.claude.opus-5-5.osakanights.github",
    "30.claude.opus-5-5.osakanights.github",
  ]);
  assert.equal(fake.peak(), 3);

  const [first] = rows;

  assert.ok(first);
  assert.equal(await readFile(join(first.dir, "evidence", "diagram-fixed.md"), "utf8"), "new repair");
  assert.equal(JSON.parse(await readFile(join(first.dir, "evidence", "report.json"), "utf8")).passed, true);
  assert.deepEqual(first.params, {
    example: first.cell_id.slice(0, 2),
    harness: "claude",
    model: "claude-opus-5-5",
    effort: "low",
    flavour: "osakanights",
    host: "github",
  });
  assert.deepEqual(first.checks, { family: true, lint: true });
  assert.equal(first.passed, true);
  assert.equal(first.wall_s, 1.5);
  assert.equal(first.sha.repo, git(root, "rev-parse", "--short", "HEAD").stdout.trim());

  // The session log is kept with the evidence and fills the row's session metrics.
  assert.ok((await readFile(join(first.dir, "evidence", "sessions", `${CLAUDE_SESSION}.jsonl`), "utf8")).length);
  assert.equal(first.session?.cost_usd, 0.623986);
  assert.equal(first.session?.turns, 15);
  assert.equal(first.session?.approvals.approved, 2);

  for (const call of fake.calls) {
    assert.equal(call.seam.priorRoot, root);
    assert.ok(call.root.startsWith(join(root, "tmp", "examples", "evals", "cells")));
    assert.ok(call.root.endsWith("/workspace"));
    assert.equal(call.options.effort, "low");
    assert.equal(call.options.designProfile, "osakanights");
    assert.equal(
      await readFile(
        join(call.root, "examples", "diagrams", call.options.examples[0] ?? "", "diagram-fixed.md"),
        "utf8",
      ),
      "new repair",
    );
  }

  // The checkout itself is untouched; every repair stays in its Cell.
  assert.equal(
    await readFile(join(root, "examples", "diagrams", INNER[0] ?? "", "diagram-fixed.md"), "utf8"),
    `earlier repair ${INNER[0]}`,
  );
});

test("a failed Cell still appends a row, marked failed with each check's result", async (t) => {
  const root = await checkout(t);
  const fake = repairer(({ options }) =>
    options.examples[0]?.startsWith("08-")
      ? {
          agent: { code: 1, signal: null, cancelled: null },
          report: {
            examples: options.examples,
            agent: { code: 1, signal: null, cancelled: null },
            checks: [{ name: "lint", passed: false, problems: ["finding"] }],
            lint: [],
            passed: false,
          },
        }
      : {},
  );

  await runShell(root, shell({}), fake.repair);

  const failed = (await history(root)).filter((row) => !row.passed);

  assert.equal(failed.length, 1);
  assert.equal(failed[0]?.cell_id, "08.claude.opus-5-5.osakanights.github");
  assert.deepEqual(failed[0]?.checks, { lint: false });
  assert.equal(failed[0]?.agent.code, 1);
});

test("--inplace repairs the checkout one Cell at a time and refuses shared examples", async (t) => {
  const root = await checkout(t);
  const fake = repairer();

  await assert.rejects(
    runShell(root, shell({ shell: "inner-t3-osakanights-github-*", inplace: true }), fake.repair),
    /--inplace needs every Cell of a Shell to own a different example, but Shell inner-t3-osakanights-github-\* runs 01-flowchart--a/,
  );
  assert.equal(fake.calls.length, 0);

  await runShell(root, shell({ inplace: true, jobs: 4 }), fake.repair);

  assert.equal(fake.peak(), 1);
  assert.ok(fake.calls.every((call) => call.root === root));
  assert.equal(
    await readFile(join(root, "examples", "diagrams", INNER[0] ?? "", "diagram-fixed.md"), "utf8"),
    "new repair",
  );
  assert.equal((await history(root)).length, 5);
});

test("a cancelled Cell stops the Shell starting more, and its row has no checks", async (t) => {
  const root = await checkout(t);
  const fake = repairer(() => ({ agent: { code: null, signal: null, cancelled: "SIGINT" }, report: null }));
  const run = await runShell(root, shell({ jobs: 1 }), fake.repair);
  const rows = await history(root);

  assert.equal(run.cancelled, "SIGINT");
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.checks, null);
  assert.equal(rows[0]?.passed, false);

  // The unfinished attempt is the evidence, and no report was written.
  const evidence = join(rows[0]?.dir ?? "", "evidence");

  assert.equal(await readFile(join(evidence, "diagram-fixed.md"), "utf8"), "unfinished attempt");
  await assert.rejects(readFile(join(evidence, "report.json")), /ENOENT/);
});

test("a stalled Cell fails its own row and the Shell runs the rest", async (t) => {
  const root = await checkout(t);
  const fake = repairer(({ options }) =>
    options.examples[0]?.startsWith("08-")
      ? { agent: { code: null, signal: "SIGTERM", cancelled: null, stalled: true }, report: null }
      : {},
  );
  const run = await runShell(root, shell({ jobs: 1 }), fake.repair);
  const rows = await history(root);
  const stalled = rows.find((row) => row.cell_id.startsWith("08."));

  assert.equal(run.cancelled, null);
  assert.equal(rows.length, 5);
  assert.equal(stalled?.agent.stalled, true);
  assert.equal(stalled?.checks, null);
  assert.equal(stalled?.passed, false);
  assert.equal(await readFile(join(stalled?.dir ?? "", "evidence", "diagram-fixed.md"), "utf8"), "unfinished attempt");
  assert.ok(fake.calls.every((call) => call.seam.deadlineMs === 20 * 60_000));
});

test("a heartbeat names each running Cell and how long it has run", () => {
  const now = performance.now();
  const line = heartbeatLine(
    "S5",
    { rows: [], cancelled: null },
    new Map([["08.claude.opus-5-5.raw.github", now - 125_000]]),
    [],
  );

  assert.equal(line, "Shell S5: 0 done, 0 queued, running 08.claude.opus-5-5.raw.github 2m05s");
  assert.match(heartbeatLine("S5", { rows: [], cancelled: null }, new Map(), []), /running none$/);
});

test("a Cell that cannot run stops the Shell after the running Cells finish", async (t) => {
  const root = await checkout(t);
  const fake = repairer(({ options }) => {
    if (options.examples[0]?.startsWith("02-")) {
      throw new Error("No browser");
    }

    return {};
  });

  await assert.rejects(runShell(root, shell({ jobs: 2 }), fake.repair), /No browser/);
  assert.ok((await history(root)).length < 5);
});

test("unsupported Flavours, Hosts and tier 4 stop a Shell before any Cell", async (t) => {
  const root = await checkout(t);
  const fake = repairer();

  await assert.rejects(runShell(root, shell({ shell: "S13" }), fake.repair), /needs the mkdocs host/);
  await assert.rejects(runShell(root, shell({ shell: "S15" }), fake.repair), /runs tier 4 models/);
  assert.equal(fake.calls.length, 0);
});

test("a raw Cell stages no skill and no design profile, and launches without a skill plugin", async (t) => {
  const root = await checkout(t);
  const skill = join(root, "skills", "mermaidjs-diagrams");

  await mkdir(skill, { recursive: true });
  await writeFile(join(skill, "SKILL.md"), "# Skill\n");

  const fake = repairer();

  await runShell(root, shell({ shell: "S5", cells: ["01"], skills: [skill] }), fake.repair);

  const [call] = fake.calls;
  const [row] = await history(root);

  assert.ok(call && row);
  assert.equal(call.options.raw, true);
  assert.deepEqual(call.options.skills, []);
  assert.equal(call.options.designProfile, undefined);
  assert.equal(row.params.flavour, "raw");
  assert.equal(row.sha.skill, null);

  // The options a raw Cell hands the repair reach the Harness with no skill to stage.
  const run = join(root, "tmp", "raw-run");

  await mkdir(run, { recursive: true });

  const prepared = await prepareClaude({
    root: call.root,
    run,
    sources: call.options.skills,
    agentArgs: [],
    options: call.options,
  });

  assert.deepEqual(prepared.skills, []);
  assert.equal(prepared.launch.args.includes("--plugin-dir"), false);
});

test("the eval options name a Shell and reject what the runner cannot use", () => {
  assert.deepEqual(
    parseEvalOptions(["--shell", "S1", "--jobs", "2", "--inplace", "--allow-t4", "--skill", "a", "--skill", "b"]),
    { shell: "S1", jobs: 2, inplace: true, allowT4: true, skills: ["a", "b"] },
  );
  assert.equal(parseEvalOptions(["--shell", "S1", "--render", "matched"]).render, "matched");
  assert.deepEqual(parseEvalOptions(["--shell", "S2", "--cells", "10, 30"]).cells, ["10", "30"]);
  assert.throws(() => parseEvalOptions([]), /Expected --shell NAME/);
  assert.throws(() => parseEvalOptions(["--shell"]), /Expected a value after --shell/);
  assert.throws(() => parseEvalOptions(["--shell", "S1", "--jobs", "1.5"]), /whole number of jobs/);
  assert.throws(() => parseEvalOptions(["--shell", "S1", "--variant", "sandboxed"]), /Unknown option --variant/);
  assert.throws(() => parseEvalOptions(["--shell", "S1", "--render", "fast"]), /Expected full or matched/);
});

test("--cells runs only the named Cells of a Shell, by example number or Cell id", async (t) => {
  const root = await checkout(t);
  const fake = repairer();

  await runShell(root, shell({ cells: ["10", "30.claude.opus-5-5.osakanights.github"] }), fake.repair);

  assert.deepEqual((await history(root)).map((row) => row.cell_id).sort(), [
    "10.claude.opus-5-5.osakanights.github",
    "30.claude.opus-5-5.osakanights.github",
  ]);
});

test("--cells naming no Cell of the Shell stops before any Cell runs", async (t) => {
  const root = await checkout(t);
  const fake = repairer();

  await assert.rejects(
    runShell(root, shell({ cells: ["10", "03"] }), fake.repair),
    /--cells 03 names no Cell of Shell S1/,
  );
  assert.equal(fake.calls.length, 0);
});
