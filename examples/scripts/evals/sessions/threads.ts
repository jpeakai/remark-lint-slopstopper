// The Harness-neutral shape of one session: a thread per root agent and per
// subagent, each with its model calls, tool calls and reviewer decisions.
// Each Harness parser reads its own log into this shape; nothing here knows a
// Harness.

// One model call's tokens, as disjoint tiers so each prices once: input
// excludes cached and cache-written tokens, and reasoning is part of output.
export interface Tokens {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  reasoning: number;
}

// The automatic reviewer's verdict on one command that asked to leave the sandbox.
export interface Approval {
  thread: string;
  command: string;
  decision: "approved" | "refused";
}

export interface Thread {
  id: string;

  // The thread that spawned this one, or null for the root.
  parent: string | null;

  // A reviewer thread judges another thread's requests to leave the sandbox
  // and is not billed.
  reviewer: boolean;
  model: string;
  startedAt: string;
  endedAt: string;

  // One entry per model call; a turn is one model call.
  calls: Tokens[];
  toolCalls: number;
  toolCallsFailed: number;
  approvals: Approval[];
}

export const noTokens = (): Tokens => ({
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite5m: 0,
  cacheWrite1h: 0,
  reasoning: 0,
});

export const addTokens = (a: Tokens, b: Tokens): Tokens => ({
  input: a.input + b.input,
  output: a.output + b.output,
  cacheRead: a.cacheRead + b.cacheRead,
  cacheWrite5m: a.cacheWrite5m + b.cacheWrite5m,
  cacheWrite1h: a.cacheWrite1h + b.cacheWrite1h,
  reasoning: a.reasoning + b.reasoning,
});

// One spawn record: the thread that logged it, and the value the spawned
// thread's transcript names it by.
export interface Spawn {
  thread: string;
  key: string;

  // False for a spawn its tool result reports as failed: it owes no transcript.
  required: boolean;
}

// One subagent transcript, as its own metadata describes it.
export interface Spawned {
  id: string;
  parent: string;

  // Every value a spawn record may name this thread by.
  keys: readonly string[];
}

// Pair every subagent transcript with the one spawn that names it, logged by
// the parent the transcript names. A spawn without a transcript, a transcript
// no spawn names, or a parent that did not spawn it stops the run: a gap
// would bill work the evidence never shows, or show work never billed.
export function pairSpawns(spawns: readonly Spawn[], spawned: readonly Spawned[]): void {
  const byKey = new Map<string, Spawn>();

  for (const spawn of spawns) {
    if (byKey.has(spawn.key)) {
      throw new Error(`Two spawn records name the same thread: ${spawn.key}`);
    }

    byKey.set(spawn.key, spawn);
  }

  const claimed = new Set<string>();

  for (const thread of spawned) {
    const key = spawnKey(thread, byKey);

    if (claimed.has(key)) {
      throw new Error(`Two subagents claim the spawn record ${key}`);
    }

    claimed.add(key);
  }

  const unclaimed = [...byKey].filter(([key, spawn]) => spawn.required && !claimed.has(key)).map(([key]) => key);

  if (unclaimed.length) {
    throw new Error(`Spawn records with no subagent transcript: ${unclaimed.join(", ")}`);
  }
}

// The one spawn record naming a transcript, logged by the parent it names.
function spawnKey(thread: Spawned, byKey: ReadonlyMap<string, Spawn>): string {
  const hits = thread.keys.filter((key) => byKey.has(key));

  if (hits.length !== 1) {
    throw new Error(`Subagent ${thread.id} is named by ${hits.length} spawn records, not exactly one`);
  }

  const key = hits[0] as string;
  const spawn = byKey.get(key) as Spawn;

  if (spawn.thread !== thread.parent) {
    throw new Error(`Subagent ${thread.id} names ${thread.parent} as its parent, but ${spawn.thread} spawned it`);
  }

  return key;
}

// The earliest and latest timestamp a log records, by time, not file order.
export function span(stamps: readonly string[], where: string): { startedAt: string; endedAt: string } {
  const sorted = stamps.filter(Boolean).sort((a, b) => Date.parse(a) - Date.parse(b));

  if (!sorted.length) {
    throw new Error(`${where} records no timestamp, so its span is unknown`);
  }

  return { startedAt: sorted[0] as string, endedAt: sorted.at(-1) as string };
}
