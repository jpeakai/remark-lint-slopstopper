#!/usr/bin/env node
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { annotate } from "./evals/annotate.ts";
import { historyPath } from "./evals/history.ts";

// eval:annotate --run CELL_DIR --tag TAG [--tag TAG]... --note TEXT

const root = fileURLToPath(new URL("../../", import.meta.url));

async function main(): Promise<void> {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      run: { type: "string" },
      tag: { type: "string", multiple: true, default: [] },
      note: { type: "string", default: "" },
    },
    strict: true,
  });

  if (!values.run) {
    throw new Error("Expected --run CELL_DIR, the dir of a run row in the Eval History");
  }

  const row = await annotate(root, { run: values.run, tags: values.tag, note: values.note });

  console.error(`Annotated ${row.cell_id} with ${row.tags.join(", ")}; evidence in ${row.evidence}`);
  console.error(`Row appended to ${historyPath(root)}`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
