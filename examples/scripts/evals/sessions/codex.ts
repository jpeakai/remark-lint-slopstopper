import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { type Approval, pairSpawns, type Spawn, type Spawned, span, type Thread, type Tokens } from "./threads.ts";

// Codex writes one rollout per thread, root and subagent alike (codex-cli
// 0.174.0). A subagent's rollout opens with a copy of its parent's history,
// so a thread's own records are those whose ids its parent's rollout lacks:
// counting the copy would bill the parent's work twice.

interface CodexRecord {
  timestamp?: string;
  type: string;
  payload?: Record<string, unknown>;
}

interface Rollout {
  name: string;
  id: string;
  parent: string | null;
  agentPath: string;

  // A reviewer thread judges the parent's requests to leave the sandbox; no
  // spawn record starts it.
  reviewer: boolean;
  records: CodexRecord[];
}

const str = (value: unknown): string => (typeof value === "string" ? value : "");
const num = (value: unknown): number => (typeof value === "number" ? value : 0);
const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

async function readRollout(dir: string, name: string): Promise<Rollout> {
  const records = (await readFile(join(dir, name), "utf8"))
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as CodexRecord);
  const meta = obj(records.find((record) => record.type === "session_meta")?.payload);
  const subagent = obj(obj(meta.source).subagent);
  const spawn = obj(subagent.thread_spawn);
  const reviewer = subagent.other === "guardian";

  if (!str(meta.id)) {
    throw new Error(`Codex rollout ${name} has no session_meta id`);
  }

  return {
    name,
    id: str(meta.id),
    parent: str(reviewer ? meta.parent_thread_id : spawn.parent_thread_id) || null,
    agentPath: str(spawn.agent_path),
    reviewer,
    records,
  };
}

// Every id a rollout's items and turns carry, so a child can drop its copy.
function idsOf(records: readonly CodexRecord[]): Set<string> {
  const ids = new Set<string>();

  for (const { payload = {} } of records) {
    for (const id of [payload.id, payload.call_id, payload.turn_id]) {
      if (str(id)) {
        ids.add(str(id));
      }
    }
  }

  return ids;
}

const inherited = (record: CodexRecord, parent: ReadonlySet<string>): boolean => {
  const { payload = {} } = record;

  return [payload.id, payload.call_id, payload.turn_id].some((id) => parent.has(str(id)));
};

// OpenAI counts cached and cache-written tokens inside input_tokens; split
// them out so each tier prices once.
function tokensOf(usage: Record<string, unknown>): Tokens {
  const cacheRead = num(usage.cached_input_tokens);
  const cacheWrite = num(usage.cache_write_input_tokens);

  return {
    input: Math.max(num(usage.input_tokens) - cacheRead - cacheWrite, 0),
    output: num(usage.output_tokens),
    cacheRead,
    cacheWrite5m: cacheWrite,
    cacheWrite1h: 0,
    reasoning: num(usage.reasoning_output_tokens),
  };
}

// Items Codex completes that are not something the agent ran.
const NOT_TOOLS = new Set(["AgentMessage", "Reasoning", "UserMessage", "SubAgentActivity"]);

// A thread's spawns: a code-mode spawn completes a CollabAgentToolCall naming
// each new thread's id; a direct spawn_agent call is answered by an output
// naming the new thread's task, which is its agent path.
function spawnsOf(id: string, own: readonly CodexRecord[]): Spawn[] {
  const direct = new Set(
    own
      .filter(
        (r) => r.type === "response_item" && r.payload?.type === "function_call" && r.payload.name === "spawn_agent",
      )
      .map((r) => str(r.payload?.call_id)),
  );

  return own.flatMap(({ type, payload = {} }) => {
    if (type === "response_item" && payload.type === "function_call_output" && direct.has(str(payload.call_id))) {
      const task = taskName(payload.output);

      return task ? [{ thread: id, key: task, required: true }] : [];
    }

    return collabSpawns(id, obj(payload.item));
  });
}

// The threads a code-mode spawn this thread sent names.
function collabSpawns(id: string, item: Record<string, unknown>): Spawn[] {
  if (item.type !== "CollabAgentToolCall" || item.tool !== "spawn_agent" || item.sender_thread_id !== id) {
    return [];
  }

  return ((item.receiver_thread_ids as unknown[] | undefined) ?? []).map((receiver) => ({
    thread: id,
    key: str(receiver),
    required: true,
  }));
}

function taskName(output: unknown): string {
  try {
    return str(obj(JSON.parse(str(output))).task_name);
  } catch {
    // An output that is not JSON names no task: that call spawned nothing.
    return "";
  }
}

function threadOf(rollout: Rollout, own: readonly CodexRecord[]): Thread {
  const usage = own.filter((r) => r.type === "token_usage_record" && obj(r.payload).thread_id === rollout.id);
  const models = new Set(usage.map((r) => str(obj(r.payload).model)));
  const tools = own.map((r) => obj(obj(r.payload).item)).filter((item) => item.type && !NOT_TOOLS.has(str(item.type)));

  if (models.size > 1) {
    throw new Error(`Codex rollout ${rollout.name} answers from more than one model: ${[...models].join(", ")}`);
  }

  return {
    id: rollout.id,
    parent: rollout.parent,
    reviewer: rollout.reviewer,
    model: [...models][0] ?? "",
    ...span(
      own.map((r) => str(r.timestamp)),
      `Codex rollout ${rollout.name}`,
    ),
    calls: usage.map((r) => tokensOf(obj(obj(r.payload).usage))),
    toolCalls: tools.length,
    toolCallsFailed: tools.filter((item) => item.status === "failed").length,
    approvals: rollout.reviewer ? reviewsOf(rollout, own) : [],
  };
}

// The reviewer's outcome for each action it was shown, one per review turn.
const OUTCOMES: Readonly<Record<string, Approval["decision"]>> = { allow: "approved", deny: "refused" };

// Each review turn shows the reviewer an approval request whose action JSON
// names the command, and ends with the reviewer's JSON verdict.
function reviewsOf(rollout: Rollout, own: readonly CodexRecord[]): Approval[] {
  const approvals: Approval[] = [];
  let action = "";

  for (const { type, payload = {} } of own) {
    if (type === "response_item" && payload.type === "message" && payload.role === "user") {
      action = actionOf(payload.content) || action;
    } else if (type === "event_msg" && payload.type === "task_complete") {
      approvals.push(verdictOf(rollout, payload, action));
      action = "";
    }
  }

  return approvals;
}

function verdictOf(rollout: Rollout, payload: Record<string, unknown>, command: string): Approval {
  const verdict = str(obj(JSON.parse(str(payload.last_agent_message))).outcome);
  const decision = OUTCOMES[verdict];

  if (!decision) {
    throw new Error(`Codex reviewer ${rollout.name} gave an unknown outcome ${JSON.stringify(verdict)}`);
  }

  if (!command) {
    throw new Error(`Codex reviewer ${rollout.name} gave a verdict with no approval request`);
  }

  return { thread: rollout.parent ?? rollout.id, command, decision };
}

// The command an approval request's action JSON names, or "" for a message
// that holds no request.
function actionOf(content: unknown): string {
  const text = ((content as { text?: string }[] | undefined) ?? []).map((part) => part.text ?? "").join("\n");
  const json = [...text.matchAll(/action JSON:\s*(\{[\s\S]*?\})\s*>>> APPROVAL REQUEST END/gi)].at(-1)?.[1];

  if (!json) {
    return "";
  }

  const command = obj(JSON.parse(json)).command;

  return Array.isArray(command) ? String(command.at(-1)) : str(command);
}

// Every thread in a folder of one session's rollouts, each subagent paired
// with the spawn that started it.
export async function parseCodex(dir: string): Promise<Thread[]> {
  const names = (await readdir(dir)).filter((name) => /^rollout-.*\.jsonl$/.test(name)).sort();
  const rollouts = await Promise.all(names.map((name) => readRollout(dir, name)));
  const byId = new Map(rollouts.map((rollout) => [rollout.id, rollout]));
  const roots = rollouts.filter((rollout) => !rollout.parent);

  if (roots.length !== 1) {
    throw new Error(`Expected one root Codex rollout in ${dir}, found ${roots.length}`);
  }

  const spawns: Spawn[] = [];
  const spawned: Spawned[] = [];
  const threads = rollouts.map((rollout) => {
    const parent = rollout.parent ? byId.get(rollout.parent) : undefined;

    if (rollout.parent && !parent) {
      throw new Error(`Codex rollout ${rollout.name} names a parent ${rollout.parent} with no rollout`);
    }

    const parentIds = parent ? idsOf(parent.records) : new Set<string>();
    const own = rollout.records.filter((record) => !inherited(record, parentIds));

    spawns.push(...spawnsOf(rollout.id, own));

    if (rollout.parent && !rollout.reviewer) {
      spawned.push({ id: rollout.id, parent: rollout.parent, keys: [rollout.id, rollout.agentPath].filter(Boolean) });
    }

    return threadOf(rollout, own);
  });

  pairSpawns(spawns, spawned);

  return threads;
}
