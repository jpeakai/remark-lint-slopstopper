import { readFileSync } from "node:fs";
import { parse } from "smol-toml";
import type { Thread, Tokens } from "./sessions/threads.ts";

// The local price snapshot: USD per million tokens, per Harness and model.

interface Rates {
  input: number;
  output: number;
  cache_read: number;
  cache_write: number;
  cache_write_1h: number;
}

interface Row extends Rates {
  long_context?: Rates & { above_prompt_tokens: number };
}

export interface Prices {
  rates: Readonly<Record<string, Readonly<Record<string, Row>>>>;

  // Per Harness, the models never billed, each with the reason.
  unbilled: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

const PER_MILLION = 1_000_000;

export const pricesPath = new URL("prices.toml", import.meta.url);

export function readPrices(path: URL | string = pricesPath): Prices {
  const { fetched: _fetched, unbilled = {}, ...rates } = parse(readFileSync(path, "utf8"));

  return { rates, unbilled } as unknown as Prices;
}

const promptOf = (tokens: Tokens): number =>
  tokens.input + tokens.cacheRead + tokens.cacheWrite5m + tokens.cacheWrite1h;

// One model call's cost. A call whose prompt passes the long-context
// threshold is billed at the long-context rates in full. A model with no
// row stops the run, never a zero cost.
export function callCost(prices: Prices, harness: string, model: string, tokens: Tokens): number {
  const row = prices.rates[harness]?.[model];

  if (!row) {
    throw new Error(`No price for ${harness} model ${model} in prices.toml`);
  }

  const rates = row.long_context && promptOf(tokens) > row.long_context.above_prompt_tokens ? row.long_context : row;

  return (
    (tokens.input * rates.input +
      tokens.output * rates.output +
      tokens.cacheRead * rates.cache_read +
      tokens.cacheWrite5m * rates.cache_write +
      tokens.cacheWrite1h * rates.cache_write_1h) /
    PER_MILLION
  );
}

// A thread's cost, each call at the thread's own model's rates. A reviewer
// thread costs nothing only when its model is declared unbilled.
export function threadCost(prices: Prices, harness: string, thread: Thread): number {
  if (thread.reviewer) {
    if (!prices.unbilled[harness]?.[thread.model]) {
      throw new Error(`Reviewer model ${thread.model} is not declared unbilled for ${harness} in prices.toml`);
    }

    return 0;
  }

  return thread.calls.reduce((sum, tokens) => sum + callCost(prices, harness, thread.model, tokens), 0);
}
