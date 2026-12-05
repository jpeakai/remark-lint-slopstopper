import { EFFORTS, type Effort, type Harness, type Options, type Variant } from "./options.ts";

export function parseOptions(argv: string[]): Options {
  const args = [...argv];
  const options: Options = { examples: [], skills: [], agentArgs: [] };

  while (args[0] && !args[0].startsWith("-")) {
    options.examples.push(args.shift() as string);
  }

  while (args.length) {
    const arg = args.shift();

    if (arg === "--") {
      options.agentArgs.push(...args);
      break;
    }

    if (arg) {
      consumeOption(arg, args, options);
    }
  }

  return options;
}

// Options that take a path or a name, and where each one lands.
const PATH_OPTIONS: Record<string, (options: Options, value: string) => void> = {
  "--skill": (options, value) => {
    options.skills.push(value);
  },
  "--run-dir": (options, value) => {
    options.runDir = value;
  },
  "--model": (options, value) => {
    options.model = value;
  },
  "--design-profile": (options, value) => {
    options.designProfile = value;
  },
  "--auth-file": (options, value) => {
    options.authFile = value;
  },
  "--browser": (options, value) => {
    options.browser = value;
  },
};

// Options that take one of a fixed set of values, and where each one lands.
const CHOICE_OPTIONS: Record<string, { values: readonly string[]; assign: (options: Options, value: string) => void }> =
  {
    "--render": { values: ["full", "matched"], assign: (o, v) => (o.render = v as Options["render"]) },
    "--harness": { values: ["codex", "claude"], assign: (o, v) => (o.harness = v as Harness) },
    "--variant": { values: ["sandboxed", "escalated"], assign: (o, v) => (o.variant = v as Variant) },
    "--effort": { values: EFFORTS, assign: (o, v) => (o.effort = v as Effort) },
  };

function consumeChoice(arg: string, args: string[], options: Options): boolean {
  const choice = CHOICE_OPTIONS[arg];

  if (!choice) {
    return false;
  }

  const value = args.shift();

  if (!(value && choice.values.includes(value))) {
    throw new Error(`Expected ${choice.values.join(" or ")} after ${arg}`);
  }

  choice.assign(options, value);

  return true;
}

function consumeOption(arg: string, args: string[], options: Options): void {
  if (consumeChoice(arg, args, options)) {
    return;
  }

  const assign = PATH_OPTIONS[arg];

  if (!assign) {
    options.agentArgs.push(arg);

    return;
  }

  const value = args.shift();

  if (!value || value.startsWith("-")) {
    throw new Error(`Expected a value after ${arg}`);
  }

  assign(options, value);
}
