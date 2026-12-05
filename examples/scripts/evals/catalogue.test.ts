import assert from "node:assert/strict";
import { test } from "node:test";
import { type Cell, cellId, expandShell, parseShell, SHELLS } from "./catalogue.ts";

// Folder names shaped like examples/diagrams/: the five inner examples and
// two outer-only ones.
const EXAMPLES = [
  "01-flowchart--shop",
  "02-flowchart--loan",
  "03-flowchart--label",
  "08-sequenceDiagram--lifecycle",
  "10-erDiagram--ledger",
  "13-architecture--checkout",
  "30-stateDiagram--payment",
];

// The issue's table of every cell, by the first Shell that runs it. Columns:
// inner claude, inner codex, outer claude, outer codex; "-" means no Shell.
const FIRST_SHELL = `
t3 osakanights github S1 S2 - -
t3 osakanights mkdocs S7 S7 S13 S14
t3 osakanights richdocs S8 S8 - -
t3 v2ai github S3 S4 - -
t3 v2ai mkdocs S7 S7 - -
t3 v2ai richdocs S8 S8 - -
t3 raw github S5 S6 - -
t3 raw mkdocs S7 S7 - -
t3 raw richdocs S8 S8 - -
t2 osakanights github S9 S9 S12 S12
t2 osakanights mkdocs S9 S9 S12 S12
t2 osakanights richdocs S9 S9 S12 S12
t2 v2ai github S9 S9 S12 S12
t2 v2ai mkdocs S9 S9 S12 S12
t2 v2ai richdocs S9 S9 S12 S12
t2 raw github S9 S9 S12 S12
t2 raw mkdocs S9 S9 S12 S12
t2 raw richdocs S9 S9 S12 S12
t1 osakanights github S10 S10 S11 S11
t1 osakanights mkdocs S10 S10 S11 S11
t1 osakanights richdocs S10 S10 S11 S11
t1 v2ai github S10 S10 S11 S11
t1 v2ai mkdocs S10 S10 S11 S11
t1 v2ai richdocs S10 S10 S11 S11
t1 raw github S10 S10 S11 S11
t1 raw mkdocs S10 S10 S11 S11
t1 raw richdocs S10 S10 S11 S11
t4 osakanights github S15 S16 S17 S18
t4 osakanights mkdocs S15 S16 S17 S18
t4 osakanights richdocs S15 S16 S17 S18
t4 v2ai github S15 S16 S17 S18
t4 v2ai mkdocs S15 S16 S17 S18
t4 v2ai richdocs S15 S16 S17 S18
t4 raw github S15 S16 S17 S18
t4 raw mkdocs S15 S16 S17 S18
t4 raw richdocs S15 S16 S17 S18
`;

const COLUMNS = [
  { example: "01-flowchart--shop", harness: "claude" },
  { example: "01-flowchart--shop", harness: "codex" },
  { example: "03-flowchart--label", harness: "claude" },
  { example: "03-flowchart--label", harness: "codex" },
] as const;

const matches = (cell: Cell, row: { tier: string; flavour: string; host: string }, column: (typeof COLUMNS)[number]) =>
  cell.example === column.example &&
  cell.harness === column.harness &&
  cell.tier === row.tier &&
  cell.flavour === row.flavour &&
  cell.host === row.host;

test("every cell is first run by the Shell the issue's table names", () => {
  const expanded = Object.entries(SHELLS).map(([id]) => [id, expandShell(id, EXAMPLES, { allowT4: true })] as const);
  const rows = FIRST_SHELL.trim().split("\n");

  assert.equal(rows.length, 36);

  for (const line of rows) {
    const [tier = "", flavour = "", host = "", ...expected] = line.split(" ");
    const row = { tier, flavour, host };
    const actual = COLUMNS.map(
      (column) => expanded.find(([, cells]) => cells.some((cell) => matches(cell, row, column)))?.[0] ?? "-",
    );

    assert.deepEqual(actual, expected, line);
  }
});

test("a Shell expands to one Cell per example, harness, flavour and host", () => {
  const s1 = expandShell("S1", EXAMPLES);

  assert.deepEqual(s1.map(cellId), [
    "01.claude.opus-5-5.osakanights.github",
    "02.claude.opus-5-5.osakanights.github",
    "08.claude.opus-5-5.osakanights.github",
    "10.claude.opus-5-5.osakanights.github",
    "30.claude.opus-5-5.osakanights.github",
  ]);
  assert.deepEqual(s1[0], {
    example: "01-flowchart--shop",
    harness: "claude",
    tier: "t3",
    model: "claude-opus-5-5",
    flavour: "osakanights",
    host: "github",
  });
  assert.equal(expandShell("inner-t3-*-mkdocs-*", EXAMPLES).length, 5 * 3 * 2);
  assert.equal(expandShell("S11", EXAMPLES).length, 7 * 3 * 3 * 2);
});

test("a Cell id shortens Codex models by their dots and Claude models by their prefix", () => {
  const [codex] = expandShell("outer-t3-raw-richdocs-codex", ["30-stateDiagram--payment"]);
  const [claude] = expandShell("outer-t1-v2ai-mkdocs-claude", ["30-stateDiagram--payment"]);

  assert.ok(codex && claude);
  assert.equal(cellId(codex), "30.codex.gpt-6-2-sol.raw.richdocs");
  assert.equal(cellId(claude), "30.claude.haiku-5-5.v2ai.mkdocs");
});

test("a tier 4 Shell runs only when allowed", () => {
  assert.throws(() => expandShell("S15", EXAMPLES), /Shell S15 runs tier 4 models; pass --allow-t4 to run it/);
  assert.throws(() => expandShell("inner-*-raw-github-codex", EXAMPLES), /runs tier 4 models/);
  assert.equal(expandShell("S15", EXAMPLES, { allowT4: true }).length, 5 * 3 * 3);
});

test("a malformed Shell or a missing inner example fails before any Cell", () => {
  assert.throws(() => parseShell("inner-t3-osakanights-github"), /Expected a Shell id or <scope>/);
  assert.throws(() => parseShell("S99"), /Expected a Shell id or <scope>/);
  assert.throws(
    () => parseShell("inner-t3-solarized-github-claude"),
    /unknown flavour solarized: expected osakanights, v2ai, raw or \*/,
  );
  assert.throws(() => parseShell("middle-t3-raw-github-claude"), /unknown scope middle/);
  assert.throws(
    () => expandShell("S1", ["01-flowchart--shop", "03-flowchart--label"]),
    /needs examples 02, 08, 10, 30/,
  );
});
