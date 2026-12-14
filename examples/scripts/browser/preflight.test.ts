import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { killBrowser, launchBrowser, renderExamples, verifyRenderer } from "../render.ts";

// S2 stalled for 90 minutes in the renderer preflight: two test renders never
// returned, and the Shell ignored SIGTERM while it waited on them.

const executablePath = process.env.CHROME_PATH ?? chromium.executablePath();
const RENDER = new URL("../render.ts", import.meta.url).href;
const REAL = fileURLToPath(new URL("../../../", import.meta.url));

// This process's direct Chromium children, as launchBrowser finds them.
const browserChildren = () =>
  spawnSync("pgrep", ["-P", String(process.pid)], { encoding: "utf8" })
    .stdout.split("\n")
    .filter(Boolean)
    .map(Number)
    .filter((pid) =>
      /chrom|Chrome/.test(spawnSync("ps", ["-o", "comm=", "-p", String(pid)], { encoding: "utf8" }).stdout),
    );

test("a launch past its deadline kills what it started, and the next launch still runs", async () => {
  const before = browserChildren();

  await assert.rejects(launchBrowser(executablePath, 1), /the launch did not finish within 0.001s/);

  for (let waited = 0; browserChildren().length > before.length && waited < 2000; waited += 100) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  assert.deepEqual(browserChildren(), before, "the late launch left no browser behind");

  const browser = await launchBrowser(executablePath);

  await browser.close();
});

test("a killed browser is forgotten, so its signal listeners go with it", async () => {
  const listeners = process.listenerCount("SIGTERM");
  const browser = await launchBrowser(executablePath);

  assert.equal(process.listenerCount("SIGTERM"), listeners + 1);
  killBrowser(browser);
  assert.equal(process.listenerCount("SIGTERM"), listeners);

  // Killing it again finds no process and no entry, and does not throw.
  killBrowser(browser);
});

test("each example has its own render deadline, and one past it fails alone", async (t) => {
  const out = await mkdtemp(join(REAL, "tmp", "render-deadline-"));
  const listeners = process.listenerCount("SIGTERM");

  t.after(() => rm(out, { recursive: true, force: true }));

  const examples = [
    "01-flowchart--shop-architecture--overview-detail-splitting",
    "03-flowchart--unreadable-label--text-against-node-fills",
  ];
  const render = (name: string, deadlineMs?: number) =>
    renderExamples(REAL, {
      set: "comparison",
      examples,
      out: join(out, name),
      executablePath,
      ...(deadlineMs === undefined ? {} : { deadlineMs }),
    });
  const late = await render("late", 1);

  // Both examples ran: the first one's deadline did not end the second.
  assert.equal(late.files.length, 2);
  assert.equal(late.artifacts.length, 0);
  assert.equal(late.failures.length, late.expected);

  for (const example of examples) {
    const mine = late.failures.filter(({ scenario }) => scenario.startsWith(example));

    assert.ok(mine.length > 0);
    assert.ok(mine.every(({ reason }) => /the render did not finish within 0.001s/.test(reason)));
  }

  assert.equal(process.listenerCount("SIGTERM"), listeners, "each late render's browser was killed and forgotten");

  const whole = await render("whole");

  assert.deepEqual(whole.failures, []);
  assert.equal(whole.artifacts.length, whole.expected);
});

test("a preflight that does not finish within its deadline fails, naming the deadline", async () => {
  const started = performance.now();

  await assert.rejects(verifyRenderer(executablePath, 1), /did not finish within 0.001s/);
  assert.ok(performance.now() - started < 5000, "the deadline, not the render, ended the preflight");
});

test("SIGTERM ends a process holding a frozen browser, and the browser with it", async (t) => {
  // A child that launches a browser the way every render does and stalls a
  // page forever, under Bun as eval:examples runs the Shell. Its browser is then
  // frozen, so a graceful close never returns.
  const child = spawn(
    "bun",
    [
      "-e",
      `import { launchBrowser } from ${JSON.stringify(RENDER)};
       const browser = await launchBrowser(${JSON.stringify(executablePath)});
       const page = await browser.newPage();
       console.log("ready");
       await page.evaluate(() => new Promise(() => {}));`,
    ],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  const exited = once(child, "exit") as Promise<[number | null, NodeJS.Signals | null]>;

  // A child that dies before its browser is up fails here instead of hanging.
  const ready = new Promise<void>((resolve, reject) => {
    child.stdout.on("data", (chunk: Buffer) => {
      if (chunk.toString().includes("ready")) {
        resolve();
      }
    });
    exited.then(([code, signal]) => reject(new Error(`the child exited before its browser was up: ${code}/${signal}`)));
  });

  await ready;

  const browsers = spawnSync("pgrep", ["-P", String(child.pid)], { encoding: "utf8" })
    .stdout.split("\n")
    .filter(Boolean)
    .map(Number);

  assert.ok(browsers.length, "the child launched a browser");
  t.after(() => {
    for (const pid of browsers) {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        // Already gone: SIGTERM took the browser with the child.
      }
    }
  });

  for (const pid of browsers) {
    process.kill(pid, "SIGSTOP");
  }

  const started = performance.now();

  child.kill("SIGTERM");

  const timer = setTimeout(() => child.kill("SIGKILL"), 10_000);
  const [code, signal] = await exited;

  clearTimeout(timer);

  assert.ok(signal === "SIGTERM" || code !== 0, `the child exited by SIGTERM, not ${code}/${signal}`);
  assert.ok(performance.now() - started < 5000, "SIGTERM ended the child promptly");

  // A killed process takes a moment to be reaped once its parent is gone.
  const alive = () => browsers.filter((pid) => spawnSync("kill", ["-0", String(pid)]).status === 0);

  for (let waited = 0; alive().length && waited < 2000; waited += 100) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  assert.deepEqual(alive(), [], "the frozen browser went with the child");
});
