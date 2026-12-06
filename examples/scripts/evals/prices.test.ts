import assert from "node:assert/strict";
import { test } from "node:test";
import { MODELS } from "./catalogue.ts";
import { callCost, readPrices, threadCost } from "./prices.ts";
import { noTokens, type Thread, type Tokens } from "./sessions/threads.ts";

const prices = readPrices();

const tokens = (overrides: Partial<Tokens>): Tokens => ({ ...noTokens(), ...overrides });

const thread = (overrides: Partial<Thread>): Thread => ({
  id: "t",
  parent: null,
  reviewer: false,
  model: "gpt-6.2-sol",
  startedAt: "2026-12-06T09:00:00.000Z",
  endedAt: "2026-12-06T09:01:00.000Z",
  calls: [],
  toolCalls: 0,
  toolCallsFailed: 0,
  approvals: [],
  ...overrides,
});

test("every model the catalogue names has a price", () => {
  for (const models of Object.values(MODELS)) {
    for (const [harness, model] of Object.entries(models)) {
      assert.ok(prices.rates[harness]?.[model], `${harness} ${model} has no price`);
    }
  }
});

test("each token tier is priced at its own rate", () => {
  const cost = callCost(
    prices,
    "claude",
    "claude-opus-5-5",
    tokens({ input: 1e6, output: 1e6, cacheRead: 1e6, cacheWrite5m: 1e6, cacheWrite1h: 1e6 }),
  );

  assert.equal(cost, 4 + 20 + 0.2 + 5 + 8);
});

test("a call past the long-context threshold is billed at the long-context rates in full", () => {
  const short = callCost(prices, "codex", "gpt-6.2-sol", tokens({ input: 272_000 }));
  const long = callCost(prices, "codex", "gpt-6.2-sol", tokens({ input: 272_001 }));

  assert.equal(short, (272_000 * 2) / 1e6);
  assert.equal(long, (272_001 * 4) / 1e6);
});

test("an unpriced model stops the run, never a zero cost", () => {
  assert.throws(
    () => callCost(prices, "codex", "gpt-unknown", tokens({ input: 1 })),
    /No price for codex model gpt-unknown/,
  );
});

test("a reviewer thread costs nothing only on a model declared unbilled", () => {
  const calls = [tokens({ input: 1000 })];

  assert.equal(threadCost(prices, "codex", thread({ reviewer: true, model: "codex-auto-review", calls })), 0);
  assert.throws(
    () => threadCost(prices, "codex", thread({ reviewer: true, model: "gpt-6.2-sol", calls })),
    /Reviewer model gpt-6.2-sol is not declared unbilled/,
  );
  assert.throws(
    () => threadCost(prices, "codex", thread({ model: "codex-auto-review", calls })),
    /No price for codex model codex-auto-review/,
  );
});
