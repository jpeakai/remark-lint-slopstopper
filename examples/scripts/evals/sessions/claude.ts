import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { type Approval, pairSpawns, type Spawn, type Spawned, span, type Thread, type Tokens } from "./threads.ts";

// Claude Code writes a root transcript and, under subagents/, one transcript
// per subagent with an agent-<id>.meta.json sidecar naming the tool call that
// spawned it (claude 2.1.337). Each content block of a message is its own
// record, so a model call is one message id, whose usage the records repeat.

interface Block {
  type?: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
  tool_use_id?: string;
  is_error?: boolean;
}

interface ClaudeRecord {
  type?: string;
  uuid?: string;
  timestamp?: string;
  message?: { id?: string; model?: string; usage?: Record<string, unknown>; content?: unknown };
  permissionDecision?: { decision?: string; reasonType?: string };
}

interface Meta {
  toolUseId?: string;
  parentAgentId?: string;
}

// The tools whose call spawns a subagent; Task is the earlier name.
const SPAWN_TOOLS = new Set(["Agent", "Task"]);

const SYNTHETIC = "<synthetic>";

const num = (value: unknown): number => (typeof value === "number" ? value : 0);

const blocksOf = (record: ClaudeRecord): Block[] =>
  Array.isArray(record.message?.content) ? (record.message.content as Block[]) : [];

async function readJsonl(path: string): Promise<ClaudeRecord[]> {
  return (await readFile(path, "utf8"))
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as ClaudeRecord);
}

// Claude counts input, cache reads and cache writes apart already.
function tokensOf(usage: Record<string, unknown> = {}): Tokens {
  const creation = (usage.cache_creation ?? {}) as Record<string, unknown>;
  const written = num(usage.cache_creation_input_tokens);
  const oneHour = num(creation.ephemeral_1h_input_tokens);

  return {
    input: num(usage.input_tokens),
    output: num(usage.output_tokens),
    cacheRead: num(usage.cache_read_input_tokens),
    cacheWrite5m: written - oneHour,
    cacheWrite1h: oneHour,
    reasoning: num((usage.output_tokens_details as Record<string, unknown> | undefined)?.thinking_tokens),
  };
}

const isCall = (record: ClaudeRecord): boolean =>
  record.type === "assistant" && Boolean(record.message?.id) && record.message?.model !== SYNTHETIC;

// One entry per message id. A subagent transcript streams a message's usage,
// so the record furthest along, by output tokens, is the call's.
function callsOf(records: readonly ClaudeRecord[]): Map<string, Tokens> {
  const calls = new Map<string, Tokens>();

  for (const record of records.filter(isCall)) {
    const id = record.message?.id as string;
    const tokens = tokensOf(record.message?.usage);

    if ((calls.get(id)?.output ?? -1) < tokens.output) {
      calls.set(id, tokens);
    }
  }

  return calls;
}

const toolUses = (records: readonly ClaudeRecord[]): Map<string, Block> =>
  new Map(
    records
      .filter(isCall)
      .flatMap(blocksOf)
      .filter((block) => block.type === "tool_use" && block.id)
      .map((block) => [block.id as string, block]),
  );

const toolResults = (records: readonly ClaudeRecord[]): { record: ClaudeRecord; block: Block }[] =>
  records
    .filter((record) => record.type === "user")
    .flatMap((record) => blocksOf(record).map((block) => ({ record, block })))
    .filter(({ block }) => block.type === "tool_result");

// The reviewer's decisions as Claude Code records them.
const DECISIONS: Readonly<Record<string, Approval["decision"]>> = { accept: "approved", reject: "refused" };

// A command that asked to leave the sandbox, and the reviewer's verdict on it.
function approvalsOf(thread: string, records: readonly ClaudeRecord[], uses: Map<string, Block>): Approval[] {
  return toolResults(records).flatMap(({ record, block }) => {
    const use = uses.get(block.tool_use_id ?? "");

    if (!use?.input?.dangerouslyDisableSandbox) {
      return [];
    }

    const recorded = record.permissionDecision?.decision;
    const decision = Object.hasOwn(DECISIONS, recorded ?? "") ? DECISIONS[recorded as string] : undefined;

    if (!decision) {
      throw new Error(`Unknown reviewer decision ${JSON.stringify(recorded)} on tool call ${use.id}`);
    }

    return [{ thread, command: String(use.input.command ?? ""), decision }];
  });
}

function threadOf(id: string, parent: string | null, records: readonly ClaudeRecord[], where: string): Thread {
  const models = new Set(records.filter(isCall).map((record) => record.message?.model as string));
  const uses = toolUses(records);

  if (models.size > 1) {
    throw new Error(`${where} answers from more than one model: ${[...models].join(", ")}`);
  }

  return {
    id,
    parent,
    reviewer: false,
    model: [...models][0] ?? "",
    ...span(
      records.map((record) => record.timestamp ?? ""),
      where,
    ),
    calls: [...callsOf(records).values()],
    toolCalls: uses.size,
    toolCallsFailed: toolResults(records).filter(({ block }) => block.is_error).length,
    approvals: approvalsOf(id, records, uses),
  };
}

const spawnsOf = (thread: string, records: readonly ClaudeRecord[]): Spawn[] => {
  const failed = new Set(
    toolResults(records)
      .filter(({ block }) => block.is_error)
      .map(({ block }) => block.tool_use_id),
  );

  return [...toolUses(records).values()]
    .filter((use) => SPAWN_TOOLS.has(use.name ?? ""))
    .map((use) => ({ thread, key: use.id as string, required: !failed.has(use.id) }));
};

// A forked subagent opens with its parent's history, keeping each record's
// uuid and message id; those records are the parent's, not its own.
function ownRecords(records: readonly ClaudeRecord[], parent: readonly ClaudeRecord[]): ClaudeRecord[] {
  const uuids = new Set(parent.map((record) => record.uuid).filter(Boolean));
  const messages = new Set(parent.map((record) => record.message?.id).filter(Boolean));

  return records.filter((record) => !(uuids.has(record.uuid) || messages.has(record.message?.id)));
}

interface Transcript {
  id: string;
  meta: Meta;
  records: ClaudeRecord[];
}

async function readSubagents(dir: string): Promise<Transcript[]> {
  const subagents = join(dir, "subagents");
  const names = await readdir(subagents).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  });

  return Promise.all(
    names
      .filter((name) => /^agent-.*\.jsonl$/.test(name))
      .sort()
      .map(async (name) => {
        const id = name.replace(/^agent-/, "").replace(/\.jsonl$/, "");
        const sidecar = join(subagents, name.replace(/\.jsonl$/, ".meta.json"));
        const meta = JSON.parse(await readFile(sidecar, "utf8")) as Meta;

        return { id, meta, records: await readJsonl(join(subagents, name)) };
      }),
  );
}

// Every thread of one captured session: the root transcript, named by its
// session id, and each subagent paired with the tool call that spawned it.
export async function parseClaude(dir: string, sessionId: string): Promise<Thread[]> {
  const root = await readJsonl(join(dir, `${sessionId}.jsonl`));
  const subagents = await readSubagents(dir);
  const byId = new Map(subagents.map((sub) => [sub.id, sub.records]));
  const spawns = spawnsOf(sessionId, root);
  const spawned: Spawned[] = [];
  const threads = [threadOf(sessionId, null, root, `Claude transcript ${sessionId}`)];

  for (const sub of subagents) {
    const parent = sub.meta.parentAgentId || sessionId;
    const records = ownRecords(sub.records, byId.get(parent) ?? root);

    spawns.push(...spawnsOf(sub.id, records));
    spawned.push({ id: sub.id, parent, keys: [sub.meta.toolUseId ?? ""].filter(Boolean) });
    threads.push(threadOf(sub.id, parent, records, `Claude subagent ${sub.id}`));
  }

  pairSpawns(spawns, spawned);

  return threads;
}
