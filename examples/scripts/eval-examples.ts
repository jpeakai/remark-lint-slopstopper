#!/usr/bin/env node
import { fileURLToPath } from "node:url";
import { parseEvalOptions } from "./evals/cli.ts";
import { historyPath } from "./evals/history.ts";
import { runShell } from "./evals/run-shell.ts";
import { repair } from "./repair.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));

async function main(): Promise<void> {
  const { rows, cancelled } = await runShell(root, parseEvalOptions(process.argv.slice(2)), repair);
  const passed = rows.filter((row) => row.passed).length;

  console.error(`${passed} of ${rows.length} Cells passed; rows appended to ${historyPath(root)}`);

  if (cancelled) {
    process.kill(process.pid, cancelled);

    return;
  }

  process.exit(passed === rows.length ? 0 : 1);
}

// The Shell exits as soon as it is done. S5 printed its error, then sat idle
// for two hours with no open file, child or browser left; whatever Bun was
// still holding, a finished Shell does not wait on it.
main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
