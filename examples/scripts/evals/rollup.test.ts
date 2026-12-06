import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { historyPath, readHistory } from "./history.ts";
import { readPrices } from "./prices.ts";
import { rollup } from "./rollup.ts";
import { parseClaude } from "./sessions/claude.ts";
import { parseCodex } from "./sessions/codex.ts";
import { pairSpawns } from "./sessions/threads.ts";

const TMP = fileURLToPath(new URL("../../../tmp/", import.meta.url));
const FIXTURES = fileURLToPath(new URL("sessions/fixtures/", import.meta.url));
const prices = readPrices();

test("a Claude session's cost is the cost Claude Code itself recorded", async () => {
  const session = rollup(
    prices,
    "claude",
    await parseClaude(join(FIXTURES, "claude"), "c75a9b95-eb21-468b-bd54-6006bf399968"),
  );

  // Claude Code's own cost-state record for this session says $0.6239864.
  assert.equal(session.cost_usd, 0.623986);
  assert.equal(session.turns, 15);
  assert.deepEqual(session.approvals.approved, 2);
});

test("a subagent's cost and tokens roll up into the row's totals", async () => {
  const session = rollup(prices, "codex", await parseCodex(join(FIXTURES, "codex-spawn")));
  const [root, child] = session.threads;

  assert.equal(session.threads.length, 2);
  assert.equal(session.cost_usd, Math.round(((root?.cost_usd ?? 0) + (child?.cost_usd ?? 0)) * 1e6) / 1e6);
  assert.ok((child?.cost_usd ?? 0) > 0);
  assert.equal(session.turns, (root?.turns ?? 0) + (child?.turns ?? 0));
  assert.equal(session.tokens.cache_read, (root?.tokens.cache_read ?? 0) + (child?.tokens.cache_read ?? 0));
});

test("a reviewer's decisions are counted, and its tokens are kept apart and unbilled", async () => {
  const session = rollup(prices, "codex", await parseCodex(join(FIXTURES, "codex-review")));
  const root = session.threads.find((thread) => !thread.reviewer);

  assert.deepEqual([session.approvals.approved, session.approvals.refused], [1, 1]);
  assert.equal(session.cost_usd, root?.cost_usd);
  assert.equal(session.turns, root?.turns);
  assert.equal(session.reviewer_tokens.cache_read, 11776);
});

test("spawns and transcripts must pair one to one, by the parent that logged the spawn", () => {
  const spawn = { thread: "root", key: "k1", required: true };

  assert.doesNotThrow(() => pairSpawns([spawn], [{ id: "a", parent: "root", keys: ["k1"] }]));
  assert.doesNotThrow(() => pairSpawns([{ ...spawn, required: false }], []));
  assert.throws(() => pairSpawns([spawn], []), /Spawn records with no subagent transcript: k1/);
  assert.throws(() => pairSpawns([], [{ id: "a", parent: "root", keys: ["k1"] }]), /named by 0 spawn records/);
  assert.throws(() => pairSpawns([spawn], [{ id: "a", parent: "other", keys: ["k1"] }]), /but root spawned it/);
  assert.throws(
    () =>
      pairSpawns(
        [spawn],
        [
          { id: "a", parent: "root", keys: ["k1"] },
          { id: "b", parent: "root", keys: ["k1"] },
        ],
      ),
    /Two subagents claim the spawn record k1/,
  );
});

test("a row written before session metrics still reads, with its session absent", async (t) => {
  await mkdir(TMP, { recursive: true });

  const root = await mkdtemp(join(TMP, "rollup-"));

  t.after(() => rm(root, { recursive: true, force: true }));

  const path = historyPath(root);

  await mkdir(join(root, "tmp", "examples", "evals"), { recursive: true });
  await writeFile(path, `${JSON.stringify({ kind: "run", cell_id: "01.claude.opus-5-5.raw.github", wall_s: 90 })}\n`);

  const [row] = await readHistory(path);

  assert.equal(row?.kind, "run");
  assert.equal(row?.kind === "run" ? row.session : "not a run", undefined);
});
