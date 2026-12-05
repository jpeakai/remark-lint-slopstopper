import type { ShellOptions } from "./run-shell.ts";

// eval:examples --shell NAME [--allow-t4] [--inplace] [--jobs N] [--skill PATH]...
//   [--browser PATH] [--auth-file PATH] [--render full|matched] [--cells 10,30]

type Draft = Partial<ShellOptions> & Pick<ShellOptions, "skills" | "allowT4" | "inplace">;

function jobsOf(text: string): number {
  const jobs = Number(text);

  if (!Number.isInteger(jobs) || jobs < 1) {
    throw new Error(`Expected a whole number of jobs of at least 1, not ${text}`);
  }

  return jobs;
}

function renderOf(text: string): "full" | "matched" {
  if (text !== "full" && text !== "matched") {
    throw new Error(`Expected full or matched after --render, not ${text}`);
  }

  return text;
}

// Flags that take no value.
const SWITCHES: Record<string, (options: Draft) => void> = {
  "--allow-t4": (o) => {
    o.allowT4 = true;
  },
  "--inplace": (o) => {
    o.inplace = true;
  },
};

// Flags that take one value, and where it lands.
const VALUES: Record<string, (options: Draft, value: string) => void> = {
  "--shell": (o, v) => {
    o.shell = v;
  },
  "--jobs": (o, v) => {
    o.jobs = jobsOf(v);
  },
  "--skill": (o, v) => {
    o.skills.push(v);
  },
  "--browser": (o, v) => {
    o.browser = v;
  },
  "--auth-file": (o, v) => {
    o.authFile = v;
  },
  "--cells": (o, v) => {
    o.cells = v
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
  },
  "--render": (o, v) => {
    o.render = renderOf(v);
  },
};

function consume(flag: string, args: string[], options: Draft): void {
  const toggle = SWITCHES[flag];

  if (toggle) {
    toggle(options);

    return;
  }

  const assign = VALUES[flag];

  if (!assign) {
    throw new Error(`Unknown option ${flag}`);
  }

  const value = args.shift();

  if (!value || value.startsWith("-")) {
    throw new Error(`Expected a value after ${flag}`);
  }

  assign(options, value);
}

export function parseEvalOptions(argv: readonly string[]): ShellOptions {
  const args = [...argv];
  const options: Draft = { allowT4: false, inplace: false, skills: [] };

  for (let flag = args.shift(); flag !== undefined; flag = args.shift()) {
    consume(flag, args, options);
  }

  if (!options.shell) {
    throw new Error("Expected --shell NAME, a Shell id such as S1 or <scope>-<tier>-<flavour>-<host>-<harness>");
  }

  return { ...options, shell: options.shell };
}
