import { diagramNames } from "../paths.ts";
import type { Matrix } from "../render.ts";
import { type Cell, cellId, exampleNumber, expandShell } from "./catalogue.ts";
import { type CellContext, type RepairFn, revisions, runCell } from "./cell.ts";
import { appendHistory, historyPath, type RunRow } from "./history.ts";

// Run every Cell of a Shell and append one Eval History row for each. Cells
// run in parallel, each in its own workspace; --inplace runs them one at a
// time in the checkout, so their repairs stay there for review.

export const DEFAULT_JOBS = 2;

export interface ShellOptions {
  shell: string;
  allowT4: boolean;
  inplace: boolean;
  jobs?: number | undefined;
  skills: string[];
  browser?: string | undefined;
  authFile?: string | undefined;
  render?: Matrix | undefined;

  // Narrows the Shell to these Cells, each an example number or a Cell id.
  cells?: string[] | undefined;
}

export interface ShellRun {
  rows: RunRow[];

  // The first cancellation any Cell's agent received; no later Cell started.
  cancelled: NodeJS.Signals | null;
}

// The Hosts the runner can judge so far; every Flavour can be staged.
const SUPPORTED_HOSTS = ["github"];

function assertRunnable(selection: string, cells: readonly Cell[], inplace: boolean): void {
  const hosts = [...new Set(cells.map((cell) => cell.host))].filter((h) => !SUPPORTED_HOSTS.includes(h));

  if (hosts.length) {
    throw new Error(
      `Shell ${selection} needs ${hosts.map((h) => `the ${h} host`).join(" and ")}, which the runner cannot run yet`,
    );
  }

  if (!inplace) {
    return;
  }

  const shared = cells.map((cell) => cell.example).filter((example, index, all) => all.indexOf(example) !== index);

  if (shared.length) {
    throw new Error(
      `--inplace needs every Cell of a Shell to own a different example, but Shell ${selection} runs ${[...new Set(shared)].join(", ")} in more than one Cell`,
    );
  }
}

// A name matches a Cell by its example number or its whole Cell id. A name
// matching no Cell of the Shell is an error, never quietly dropped.
function selectCells(selection: string, cells: readonly Cell[], names: readonly string[] = []): Cell[] {
  if (!names.length) {
    return [...cells];
  }

  const matches = (cell: Cell, name: string) => exampleNumber(cell.example) === name || cellId(cell) === name;
  const unmatched = names.filter((name) => !cells.some((cell) => matches(cell, name)));

  if (unmatched.length) {
    throw new Error(`--cells ${unmatched.join(", ")} names no Cell of Shell ${selection}`);
  }

  return cells.filter((cell) => names.some((name) => matches(cell, name)));
}

const stampOf = (date: Date): string =>
  date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");

// A Shell prints a heartbeat each minute while it runs, so a watcher can tell
// a slow Cell from a hung Shell: a hung Shell stops printing.
const HEARTBEAT_MS = 60_000;

// A stalled agent fails its own Cell; only a cancellation stops the Shell.
const cancellation = (row: RunRow): NodeJS.Signals | null =>
  (row.agent.stalled ? null : (row.agent.cancelled ?? row.agent.signal)) as NodeJS.Signals | null;

const reason = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const outcomeWord = (row: RunRow): string => (row.agent.stalled ? "stalled" : row.passed ? "passed" : "failed");

const elapsed = (since: number): string => {
  const seconds = Math.round((performance.now() - since) / 1000);

  return `${Math.floor(seconds / 60)}m${String(seconds % 60).padStart(2, "0")}s`;
};

export function heartbeatLine(
  shell: string,
  run: ShellRun,
  running: ReadonlyMap<string, number>,
  queue: readonly Cell[],
): string {
  const cells = [...running].map(([id, since]) => `${id} ${elapsed(since)}`).join(", ");

  return `Shell ${shell}: ${run.rows.length} done, ${queue.length} queued, running ${cells || "none"}`;
}

export async function runShell(checkout: string, options: ShellOptions, repair: RepairFn): Promise<ShellRun> {
  const cells = selectCells(
    options.shell,
    expandShell(options.shell, await diagramNames(checkout), { allowT4: options.allowT4 }),
    options.cells,
  );

  assertRunnable(options.shell, cells, options.inplace);

  const context: CellContext = {
    shell: options.shell,
    stamp: stampOf(new Date()),
    inplace: options.inplace,
    skills: options.skills,
    sha: revisions(checkout, options.skills),
    browser: options.browser,
    authFile: options.authFile,
    render: options.render,
    repair,
  };
  const jobs = options.inplace ? 1 : Math.max(1, options.jobs ?? DEFAULT_JOBS);
  const queue = [...cells];
  const run: ShellRun = { rows: [], cancelled: null };

  console.error(`Shell ${options.shell}: ${cells.length} Cells, ${jobs} at a time`);

  const errors: unknown[] = [];
  const running = new Map<string, number>();
  const heartbeat = setInterval(() => console.error(heartbeatLine(options.shell, run, running, queue)), HEARTBEAT_MS);

  heartbeat.unref();

  // Each worker takes the next Cell until the queue empties, a Cell is
  // cancelled or a Cell cannot run at all; Cells already running finish.
  const worker = async () => {
    for (let cell = queue.shift(); cell && !run.cancelled && !errors.length; cell = queue.shift()) {
      console.error(`Cell ${cellId(cell)}: started`);
      running.set(cellId(cell), performance.now());

      try {
        const row = await runCell(checkout, cell, context);

        await appendHistory(historyPath(checkout), row);
        run.rows.push(row);

        run.cancelled ??= cancellation(row);
        console.error(`Cell ${row.cell_id}: ${outcomeWord(row)} in ${row.wall_s}s, ${row.dir}`);
      } catch (error) {
        // Said now, so a watcher sees it while the other Cells finish.
        console.error(`Cell ${cellId(cell)}: could not run: ${reason(error)}`);
        errors.push(error);
      } finally {
        running.delete(cellId(cell));
      }
    }
  };

  try {
    await Promise.all(Array.from({ length: Math.min(jobs, cells.length) }, worker));
  } finally {
    clearInterval(heartbeat);
  }

  if (errors.length) {
    throw errors[0];
  }

  return run;
}
