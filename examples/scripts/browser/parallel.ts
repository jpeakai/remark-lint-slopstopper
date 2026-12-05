import { spawn } from "node:child_process";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Runs the browser tests in parallel on one machine: the viewer verifier as
// RENDER_SHARD=k/n processes, the same split CI uses across jobs, beside the
// other browser test files. Each shard owns a Chromium, binds its own port
// and only reads the built site, so the shards never share state.
// RENDER_JOBS sets the shard count; extra arguments pass to every run.

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..", "..");
const LOGS = join(ROOT, "tmp", "browser-tests");
const VIEWER = join(HERE, "viewer.test.ts");

// Half the cores: each shard drives its own multi-process Chromium, and a full
// set of shards starves the Material pages of time to render.
const jobs = Number(process.env.RENDER_JOBS ?? Math.max(1, Math.floor(availableParallelism() / 2)));

if (!Number.isInteger(jobs) || jobs < 1) {
  throw new Error(`RENDER_JOBS must be a positive integer, not ${process.env.RENDER_JOBS}`);
}

interface Run {
  name: string;
  args: string[];
  env: Record<string, string>;
}

interface Outcome {
  name: string;
  code: number | null;
  log: string;
  output: string;
}

const others = (await readdir(HERE))
  .filter((file) => file.endsWith(".test.ts") && file !== "viewer.test.ts")
  .map((file) => join(HERE, file));

const extra = process.argv.slice(2);
const runs: Run[] = [
  { name: "other browser tests", args: ["--test", ...extra, ...others], env: {} },
  ...Array.from({ length: jobs }, (_, i) => ({
    name: `viewer shard ${i + 1}/${jobs}`,
    args: ["--test", ...extra, VIEWER],
    env: { RENDER_SHARD: `${i + 1}/${jobs}` },
  })),
];

function execute(run: Run, index: number): Promise<Outcome> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, run.args, {
      cwd: ROOT,
      env: { ...process.env, ...run.env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";

    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk;
    });
    child.stderr.on("data", (chunk: Buffer) => {
      output += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      const log = join(LOGS, `${index}.log`);

      writeFile(log, output).then(() => resolve({ name: run.name, code, log, output }), reject);
    });
  });
}

const count = (output: string, label: string): number =>
  Number(new RegExp(`^ℹ ${label} (\\d+)`, "m").exec(output)?.[1] ?? 0);

await mkdir(LOGS, { recursive: true });

const started = Date.now();

console.log(`Running ${runs.length} browser test processes; logs in ${LOGS}`);

const outcomes = await Promise.all(runs.map(execute));
const failed = outcomes.filter((outcome) => outcome.code !== 0);

for (const outcome of outcomes) {
  console.log(
    `${outcome.code === 0 ? "pass" : "FAIL"}  ${outcome.name.padEnd(22)} ${count(outcome.output, "pass")} passed, ${count(outcome.output, "fail")} failed  ${outcome.log}`,
  );
}

for (const outcome of failed) {
  const failures = outcome.output
    .split("\n")
    .filter((line) => line.startsWith("✖ ") && !line.startsWith("✖ failing tests"));

  console.log(
    `\n${outcome.name}:\n${[...new Set(failures)].join("\n") || "  exited without a test summary; see its log"}`,
  );
}

console.log(`\n${((Date.now() - started) / 1000).toFixed(0)}s across ${runs.length} processes`);
process.exitCode = failed.length ? 1 : 0;
