import { basename } from "node:path";
import { type Prices, threadCost } from "./prices.ts";
import type { SessionSource } from "./sessions/capture.ts";
import { parseClaude } from "./sessions/claude.ts";
import { parseCodex } from "./sessions/codex.ts";
import { type Approval, addTokens, noTokens, type Thread, type Tokens } from "./sessions/threads.ts";

// A run row's session metrics, every figure read from the captured session
// log: the billed threads' tokens and cost, each thread on its own, and every
// decision the automatic reviewer made.

export interface RowTokens {
  input: number;
  output: number;
  cache_read: number;
  cache_write_5m: number;
  cache_write_1h: number;
  reasoning: number;
}

export interface ThreadMetrics {
  id: string;
  parent: string | null;
  reviewer: boolean;
  model: string;
  wall_s: number;
  turns: number;
  tool_calls: number;
  tool_calls_failed: number;
  tokens: RowTokens;
  cost_usd: number;
}

export interface SessionMetrics {
  // Totals over the agent threads, root and subagents; reviewer threads are not billed.
  tokens: RowTokens;
  cost_usd: number;
  turns: number;
  tool_calls: number;
  tool_calls_failed: number;

  // Tokens the unbilled reviewer threads used.
  reviewer_tokens: RowTokens;
  approvals: { approved: number; refused: number; decisions: Approval[] };
  threads: ThreadMetrics[];
}

const rowTokens = (t: Tokens): RowTokens => ({
  input: t.input,
  output: t.output,
  cache_read: t.cacheRead,
  cache_write_5m: t.cacheWrite5m,
  cache_write_1h: t.cacheWrite1h,
  reasoning: t.reasoning,
});

const sumTokens = (threads: readonly Thread[]): Tokens =>
  threads.flatMap((thread) => thread.calls).reduce(addTokens, noTokens());

// Rounded to a millionth of a dollar, the precision of a per-token rate.
const dollars = (value: number): number => Math.round(value * 1e6) / 1e6;

function threadMetrics(prices: Prices, harness: string, thread: Thread): ThreadMetrics {
  return {
    id: thread.id,
    parent: thread.parent,
    reviewer: thread.reviewer,
    model: thread.model,
    wall_s: (Date.parse(thread.endedAt) - Date.parse(thread.startedAt)) / 1000,
    turns: thread.calls.length,
    tool_calls: thread.toolCalls,
    tool_calls_failed: thread.toolCallsFailed,
    tokens: rowTokens(sumTokens([thread])),
    cost_usd: dollars(threadCost(prices, harness, thread)),
  };
}

export function rollup(prices: Prices, harness: string, threads: readonly Thread[]): SessionMetrics {
  const agents = threads.filter((thread) => !thread.reviewer);
  const metrics = threads.map((thread) => threadMetrics(prices, harness, thread));
  const decisions = threads.flatMap((thread) => thread.approvals);
  const count = (key: "turns" | "tool_calls" | "tool_calls_failed") =>
    metrics.filter((m) => !m.reviewer).reduce((sum, m) => sum + m[key], 0);

  return {
    tokens: rowTokens(sumTokens(agents)),
    cost_usd: dollars(agents.reduce((sum, thread) => sum + threadCost(prices, harness, thread), 0)),
    turns: count("turns"),
    tool_calls: count("tool_calls"),
    tool_calls_failed: count("tool_calls_failed"),
    reviewer_tokens: rowTokens(sumTokens(threads.filter((thread) => thread.reviewer))),
    approvals: {
      approved: decisions.filter((d) => d.decision === "approved").length,
      refused: decisions.filter((d) => d.decision === "refused").length,
      decisions,
    },
    threads: metrics,
  };
}

// Every thread of a session captured into a Cell's evidence.
export function parseSession(source: SessionSource, dir: string): Promise<Thread[]> {
  return source.harness === "claude" ? parseClaude(dir, basename(source.log, ".jsonl")) : parseCodex(dir);
}
