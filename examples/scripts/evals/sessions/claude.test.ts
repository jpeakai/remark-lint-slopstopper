import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseClaude } from "./claude.ts";

const TMP = fileURLToPath(new URL("../../../../tmp/", import.meta.url));
const FIXTURE = fileURLToPath(new URL("fixtures/claude/", import.meta.url));
const SESSION = "c75a9b95-eb21-468b-bd54-6006bf399968";

async function scratch(t: { after: (fn: () => Promise<void>) => void }): Promise<string> {
  await mkdir(TMP, { recursive: true });

  const dir = await mkdtemp(join(TMP, "claude-session-"));

  t.after(() => rm(dir, { recursive: true, force: true }));

  return dir;
}

const lines = (records: unknown[]): string => `${records.map((r) => JSON.stringify(r)).join("\n")}\n`;

const assistant = (id: string, output: number, content: unknown[] = [], uuid = `${id}-${output}`) => ({
  type: "assistant",
  uuid,
  timestamp: "2026-12-06T09:00:00.000Z",
  message: { id, model: "claude-opus-5-5", usage: { input_tokens: 1, output_tokens: output }, content },
});

const agentUse = (id: string) => ({ type: "tool_use", id, name: "Agent", input: {} });

test("a recorded Claude session reads as one thread with the CLI's own token totals", async () => {
  const [root] = await parseClaude(FIXTURE, SESSION);

  assert.ok(root);
  assert.equal(root.parent, null);
  assert.equal(root.model, "claude-opus-5-5");
  assert.equal(root.calls.length, 15);
  assert.equal(root.toolCalls, 15);

  // The totals Claude Code itself recorded for this session.
  const sum = (key: keyof (typeof root.calls)[number]) => root.calls.reduce((total, call) => total + call[key], 0);

  assert.deepEqual(
    [sum("input"), sum("output"), sum("cacheRead"), sum("cacheWrite1h"), sum("cacheWrite5m")],
    [30, 6874, 653292, 44466, 0],
  );
});

test("each command the reviewer let leave the sandbox is an approved decision", async () => {
  const [root] = await parseClaude(FIXTURE, SESSION);

  assert.equal(root?.approvals.length, 2);
  assert.ok(root?.approvals.every((approval) => approval.decision === "approved" && approval.thread === SESSION));
  assert.match(root?.approvals[1]?.command ?? "", /^make site/);
});

test("a call whose usage streams across records counts its furthest record once", async (t) => {
  const dir = await scratch(t);

  await writeFile(join(dir, "s.jsonl"), lines([assistant("m1", 4), assistant("m1", 917), assistant("m2", 3)]));

  const [root] = await parseClaude(dir, "s");

  assert.deepEqual(
    root?.calls.map((call) => call.output),
    [917, 3],
  );
});

test("a subagent pairs with its spawn, and a forked one drops its copy of the parent", async (t) => {
  const dir = await scratch(t);
  const spawn = assistant("m1", 10, [agentUse("toolu_1")]);

  await mkdir(join(dir, "subagents"));
  await writeFile(join(dir, "s.jsonl"), lines([spawn]));
  await writeFile(join(dir, "subagents", "agent-a1.meta.json"), JSON.stringify({ toolUseId: "toolu_1" }));
  await writeFile(join(dir, "subagents", "agent-a1.jsonl"), lines([spawn, assistant("m9", 5)]));

  const threads = await parseClaude(dir, "s");

  assert.deepEqual(
    threads.map((thread) => [thread.id, thread.parent, thread.calls.length]),
    [
      ["s", null, 1],
      ["a1", "s", 1],
    ],
  );
});

test("a spawn whose subagent transcript is missing stops the parse", async (t) => {
  const dir = await scratch(t);

  await writeFile(join(dir, "s.jsonl"), lines([assistant("m1", 10, [agentUse("toolu_1")])]));

  await assert.rejects(parseClaude(dir, "s"), /Spawn records with no subagent transcript: toolu_1/);
});

test("a subagent transcript no spawn names stops the parse", async (t) => {
  const dir = await scratch(t);

  await cp(join(FIXTURE, `${SESSION}.jsonl`), join(dir, "s.jsonl"));
  await mkdir(join(dir, "subagents"));
  await writeFile(join(dir, "subagents", "agent-a1.meta.json"), JSON.stringify({ toolUseId: "toolu_x" }));
  await writeFile(join(dir, "subagents", "agent-a1.jsonl"), lines([assistant("m9", 5)]));

  await assert.rejects(parseClaude(dir, "s"), /Subagent a1 is named by 0 spawn records/);
});

// A session whose one command asked to leave the sandbox and got this decision.
async function escalation(t: { after: (fn: () => Promise<void>) => void }, decision: string): Promise<string> {
  const dir = await scratch(t);
  const use = {
    type: "tool_use",
    id: "toolu_1",
    name: "Bash",
    input: { command: "ls", dangerouslyDisableSandbox: true },
  };
  const result = {
    type: "user",
    timestamp: "2026-12-06T09:00:01.000Z",
    permissionDecision: { decision, reasonType: "classifier" },
    message: { content: [{ type: "tool_result", tool_use_id: "toolu_1", is_error: true }] },
  };

  await writeFile(join(dir, "s.jsonl"), lines([assistant("m1", 3, [use]), result]));

  return dir;
}

test("a command the reviewer rejected is a refused decision", async (t) => {
  // As recorded by Claude Code 2.1.337 in a live eval Cell.
  const [root] = await parseClaude(await escalation(t, "reject"), "s");

  assert.deepEqual(root?.approvals, [{ thread: "s", command: "ls", decision: "refused" }]);
});

test("a reviewer decision the parser does not know stops the parse", async (t) => {
  await assert.rejects(
    parseClaude(await escalation(t, "something-new"), "s"),
    /Unknown reviewer decision "something-new"/,
  );
  await assert.rejects(parseClaude(await escalation(t, "toString"), "s"), /Unknown reviewer decision "toString"/);
});
