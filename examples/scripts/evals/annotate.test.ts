import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { annotate, annotationsDir } from "./annotate.ts";
import { appendHistory, historyPath, type RunRow, readHistory } from "./history.ts";

const TMP = fileURLToPath(new URL("../../../tmp/", import.meta.url));
const NOW = new Date("2026-12-06T09:30:00.000Z");
const CELL = "08.claude.opus-5-5.osakanights.github";

// A checkout whose history holds one run, judged or cancelled, with the
// evidence that run kept in its Cell directory.
async function checkoutWithRun(t: { after: (fn: () => Promise<void>) => void }, judged = true) {
  await mkdir(TMP, { recursive: true });

  const root = await mkdtemp(join(TMP, "annotate-"));

  t.after(() => rm(root, { recursive: true, force: true }));

  const dir = join(root, "tmp", "examples", "evals", "cells", CELL, "20261205T161649Z");

  await mkdir(join(dir, "evidence"), { recursive: true });
  await writeFile(join(dir, "agent.log"), "agent said");
  await writeFile(join(dir, "evidence", "diagram-fixed.md"), "two fences");

  if (judged) {
    await writeFile(join(dir, "evidence", "report.json"), '{"passed":true}');
  }

  const run: RunRow = {
    kind: "run",
    cell_id: CELL,
    shell: "S1",
    at: "2026-12-05T16:20:00.000Z",
    sha: { repo: "12b16f2", dirty: false, skill: "4697f18f58ed" },
    params: {
      example: "08",
      harness: "claude",
      model: "claude-opus-5-5",
      effort: "low",
      flavour: "osakanights",
      host: "github",
    },
    agent: { code: judged ? 0 : null, signal: null, cancelled: judged ? null : "SIGINT" },
    checks: judged ? { lint: true } : null,
    passed: judged,
    wall_s: 136.7,
    dir,
  };

  await appendHistory(historyPath(root), run);

  return { root, dir };
}

const sha = (text: string) => createHash("sha256").update(text).digest("hex");

test("an Annotation appends a row linked to its run, with a hashed copy of the evidence", async (t) => {
  const { root, dir } = await checkoutWithRun(t);
  const row = await annotate(
    root,
    { run: relative(root, dir), tags: ["under-split"], note: " 112 messages split into only 2 fences " },
    NOW,
  );
  const rows = await readHistory(historyPath(root));

  assert.deepEqual(
    rows.map((r) => r.kind),
    ["run", "annotation"],
  );
  assert.deepEqual(rows[1], row);
  assert.equal(row.run, dir);
  assert.equal(row.cell_id, CELL);
  assert.equal(row.note, "112 messages split into only 2 fences");
  assert.equal(row.evidence, join(annotationsDir(root), CELL, "20261206T093000Z"));
  assert.deepEqual(row.files, {
    "agent.log": sha("agent said"),
    "diagram-fixed.md": sha("two fences"),
    "report.json": sha('{"passed":true}'),
  });
  assert.equal(await readFile(join(row.evidence, "diagram-fixed.md"), "utf8"), "two fences");
});

test("a cancelled run's Annotation copies its attempt and log, with no report", async (t) => {
  const { root, dir } = await checkoutWithRun(t, false);
  const row = await annotate(root, { run: dir, tags: ["no-finish"], note: "cancelled mid-repair" }, NOW);

  assert.deepEqual(Object.keys(row.files).sort(), ["agent.log", "diagram-fixed.md"]);
});

test("an Annotation is refused for an unknown run, a bad tag, no note or missing evidence", async (t) => {
  const { root, dir } = await checkoutWithRun(t);
  const note = "observed";

  await assert.rejects(annotate(root, { run: `${dir}-other`, tags: ["x"], note }, NOW), /No run row/);
  await assert.rejects(annotate(root, { run: dir, tags: [], note }, NOW), /at least one --tag/);
  await assert.rejects(annotate(root, { run: dir, tags: ["Under Split"], note }, NOW), /kebab-case/);
  await assert.rejects(annotate(root, { run: dir, tags: ["x"], note: " " }, NOW), /--note/);

  await rm(join(dir, "evidence", "report.json"));
  await assert.rejects(annotate(root, { run: dir, tags: ["x"], note }, NOW), /ENOENT/);
});

test("a history row without a known kind stops the read", async (t) => {
  const { root } = await checkoutWithRun(t);

  await writeFile(historyPath(root), `${await readFile(historyPath(root), "utf8")}{"cell_id":"01"}\n`);
  await assert.rejects(readHistory(historyPath(root)), /history.jsonl:2 has no known kind/);
});
