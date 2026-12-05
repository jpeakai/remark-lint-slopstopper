import type { Harness } from "../options.ts";

// The eval matrix: every Cell is one example repaired once by one Harness and
// model, staged with one Flavour and judged for one Host. A Shell names a set
// of Cells, with "*" standing for every value of a part.

export const HARNESSES = ["claude", "codex"] as const satisfies readonly Harness[];
export const FLAVOURS = ["osakanights", "v2ai", "raw"] as const;
export const HOSTS = ["github", "mkdocs", "richdocs"] as const;
export const TIERS = ["t1", "t2", "t3", "t4"] as const;
const SCOPES = ["inner", "outer"] as const;

export type Flavour = (typeof FLAVOURS)[number];
export type Host = (typeof HOSTS)[number];
export type Tier = (typeof TIERS)[number];
type Scope = (typeof SCOPES)[number];

// The model each Harness runs at each Model Tier, cheapest first.
export const MODELS: Readonly<Record<Tier, Readonly<Record<Harness, string>>>> = {
  t1: { claude: "claude-haiku-5-5", codex: "gpt-6-luna" },
  t2: { claude: "claude-sonnet-5-5", codex: "gpt-6.1-terra" },
  t3: { claude: "claude-opus-5-5", codex: "gpt-6.2-sol" },
  t4: { claude: "claude-fable-5-2", codex: "gpt-6.2-astra" },
};

// The inner scope's examples, by number; the outer scope is every example.
const INNER = ["01", "02", "08", "10", "30"];

export interface Cell {
  // The example's folder name under examples/diagrams/.
  example: string;
  harness: Harness;
  tier: Tier;
  model: string;
  flavour: Flavour;
  host: Host;
}

// Every Shell in run order, by its id.
export const SHELLS: Readonly<Record<string, string>> = {
  S1: "inner-t3-osakanights-github-claude",
  S2: "inner-t3-osakanights-github-codex",
  S3: "inner-t3-v2ai-github-claude",
  S4: "inner-t3-v2ai-github-codex",
  S5: "inner-t3-raw-github-claude",
  S6: "inner-t3-raw-github-codex",
  S7: "inner-t3-*-mkdocs-*",
  S8: "inner-t3-*-richdocs-*",
  S9: "inner-t2-*-*-*",
  S10: "inner-t1-*-*-*",
  S11: "outer-t1-*-*-*",
  S12: "outer-t2-*-*-*",
  S13: "outer-t3-osakanights-mkdocs-claude",
  S14: "outer-t3-osakanights-mkdocs-codex",
  S15: "inner-t4-*-*-claude",
  S16: "inner-t4-*-*-codex",
  S17: "outer-t4-*-*-claude",
  S18: "outer-t4-*-*-codex",
};

// An example's number, the part of its folder name before the first dash.
export const exampleNumber = (folder: string): string => folder.slice(0, folder.indexOf("-"));

// A model id inside a Cell id: no claude- prefix, and dashes for dots.
export const shortModel = (model: string): string => model.replace(/^claude-/, "").replaceAll(".", "-");

// <example>.<harness>.<model>.<flavour>.<host>
export const cellId = (cell: Cell): string =>
  [exampleNumber(cell.example), cell.harness, shortModel(cell.model), cell.flavour, cell.host].join(".");

// One part of a Shell name: every value it stands for.
function part<T extends string>(name: string, what: string, value: string, values: readonly T[]): readonly T[] {
  if (value === "*") {
    return values;
  }

  if (!values.includes(value as T)) {
    throw new Error(`Shell ${name} names an unknown ${what} ${value}: expected ${values.join(", ")} or *`);
  }

  return [value as T];
}

interface ShellParts {
  scopes: readonly Scope[];
  tiers: readonly Tier[];
  flavours: readonly Flavour[];
  hosts: readonly Host[];
  harnesses: readonly Harness[];
}

// <scope>-<tier>-<flavour>-<host>-<harness>, or a Shell id such as S7.
export function parseShell(selection: string): ShellParts {
  const name = SHELLS[selection] ?? selection;
  const parts = name.split("-");

  if (parts.length !== 5) {
    throw new Error(`Expected a Shell id or <scope>-<tier>-<flavour>-<host>-<harness>, not ${selection}`);
  }

  const [scope, tier, flavour, host, harness] = parts as [string, string, string, string, string];

  return {
    scopes: part(name, "scope", scope, SCOPES),
    tiers: part(name, "tier", tier, TIERS),
    flavours: part(name, "flavour", flavour, FLAVOURS),
    hosts: part(name, "host", host, HOSTS),
    harnesses: part(name, "harness", harness, HARNESSES),
  };
}

// The example folders a scope covers, failing when an inner example is missing.
function scoped(scopes: readonly Scope[], examples: readonly string[]): string[] {
  if (scopes.includes("outer")) {
    return [...examples];
  }

  const inner = examples.filter((folder) => INNER.includes(exampleNumber(folder)));
  const missing = INNER.filter((number) => !inner.some((folder) => exampleNumber(folder) === number));

  if (missing.length) {
    throw new Error(`The inner scope needs examples ${missing.join(", ")}`);
  }

  return inner;
}

export interface ExpandOptions {
  allowT4?: boolean;
}

// Every Cell a Shell names over the given example folders. Tier 4 models are
// the most expensive, so a Shell that reaches one runs only when allowed.
export function expandShell(selection: string, examples: readonly string[], options: ExpandOptions = {}): Cell[] {
  const parts = parseShell(selection);

  if (parts.tiers.includes("t4") && !options.allowT4) {
    throw new Error(`Shell ${selection} runs tier 4 models; pass --allow-t4 to run it`);
  }

  return scoped(parts.scopes, examples).flatMap((example) =>
    parts.tiers.flatMap((tier) =>
      parts.harnesses.flatMap((harness) =>
        parts.flavours.flatMap((flavour) =>
          parts.hosts.map((host) => ({ example, harness, tier, model: MODELS[tier][harness], flavour, host })),
        ),
      ),
    ),
  );
}
