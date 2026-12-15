import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { parse } from "yaml";
import { diagramDir } from "./paths.ts";
import { diagramSources } from "./render.ts";

// The profile post-check. A Markdown fence is drawn in the host's light or dark
// mode, so the mermaidjs-diagrams skill's fence contract has each fence carry
// two printed profile outputs: mermaid-config as its frontmatter, and group
// colours from group-styles. Where Mermaid's own colours fail the lint, a fence
// may add theme colours, each one the skill's palette or group-styles command prints.

export interface ProfileExpectation {
  // The frontmatter config a fence of this diagram type carries, as
  // mermaid-config --diagram prints it.
  config: (diagram: string) => Record<string, unknown>;

  // Every group colour: each shared root, its tint and its rgba() form.
  colours: ReadonlySet<string>;

  // Every colour the palette command prints, in either mode. The colours a fence
  // adds in its frontmatter or a C4 style statement come from here or from colours.
  palette: ReadonlySet<string>;
}

const SKILL = "mermaidjs-diagrams";
const C4_STYLE = /^\s*(?:UpdateElementStyle|UpdateRelStyle)\b/;
const C4_COLOUR = /\$\w*Color\s*=\s*"([^"]*)"/g;
const STYLED = /^\s*(classDef|style|linkStyle)\s+\S+\s+(.*)$/;
const SEQUENCE = /^\s*(box|rect)\b(.*)$/;
const COLOUR = /#[\da-f]{3,8}\b|rgba?\([^)]*\)/gi;
const PAINT = new Set(["fill", "stroke", "background", "background-color"]);

const normal = (colour: string): string => colour.toLowerCase().replace(/\s+/g, "");

// The staged skill's own reader, so the check holds a repair to the skill it ran with.
function reader(skills: readonly string[]): string {
  const skill = skills.find((path) => basename(dirname(path)) === SKILL);

  if (!skill) {
    throw new Error(`The profile post-check reads the staged ${SKILL} skill; pass --skill with its path`);
  }

  return join(dirname(skill), "scripts", "design_profile.ts");
}

function printed(root: string, script: string, args: readonly string[]): string {
  const result = spawnSync("bun", [script, ...args], { cwd: root, encoding: "utf8" });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(`design_profile.ts ${args.join(" ")} failed: ${result.stderr.trim()}`);
  }

  return result.stdout;
}

export function profileExpectation(
  root: string,
  skills: readonly string[],
  designProfile?: string,
): ProfileExpectation {
  const script = reader(skills);
  const profile = designProfile ? ["--design-profile", designProfile] : [];
  const names = Array.from({ length: 10 }, (_, i) => `c${i}`).join(",");
  const lines = [
    ...printed(root, script, ["group-styles", ...profile, "--groups", names]).split("\n"),
    ...printed(root, script, ["group-styles", "--sequence", ...profile, "--groups", names]).split("\n"),
  ];

  const configs = new Map<string, Record<string, unknown>>();
  const config = (diagram: string): Record<string, unknown> => {
    if (!configs.has(diagram)) {
      const text = printed(root, script, ["mermaid-config", ...profile, "--diagram", diagram]);

      configs.set(diagram, JSON.parse(text) as Record<string, unknown>);
    }

    return configs.get(diagram) as Record<string, unknown>;
  };

  return {
    config,
    colours: new Set(lines.flatMap((line) => (line.match(COLOUR) ?? []).map(normal))),
    palette: new Set(
      ["light", "dark"].flatMap((mode) =>
        (printed(root, script, ["palette", ...profile, "--mode", mode]).match(COLOUR) ?? []).map(normal),
      ),
    ),
  };
}

// The diagram type a fence's first statement names, after its frontmatter and comments.
export const diagramType = (source: string): string =>
  source
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith("%%"))
    ?.split(/\s/)[0] ?? "";

// An added theme colour is a palette colour or a group colour, such as a tint
// that lets the canvas show through in either mode.
const themeColours = (expected: ProfileExpectation): ReadonlySet<string> =>
  new Set([...expected.palette, ...expected.colours]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// Every theme variable the fence adds to the printed ones is a theme colour.
// Tree view nests its variables one level down.
function addedVariables(
  have: Record<string, unknown>,
  want: Record<string, unknown>,
  palette: ReadonlySet<string>,
): string[] {
  const problems: string[] = [];

  for (const [key, value] of Object.entries(have)) {
    if (isRecord(value)) {
      problems.push(...addedVariables(value, {}, palette));
    } else if (!(key in want || palette.has(normal(String(value))))) {
      problems.push(`themeVariables.${key} is ${String(value)}, not a palette or group-styles colour`);
    }
  }

  return problems;
}

// Printed theme variables stay as printed; added ones take theme colours.
function variableProblems(have: unknown, want: unknown, diagram: string, palette: ReadonlySet<string>): string[] {
  const stated = isRecord(have) ? have : {};
  const base = isRecord(want) ? want : {};
  const changed = Object.entries(base)
    .filter(([key, value]) => !isDeepStrictEqual(stated[key], value))
    .map(
      ([key]) =>
        `config.themeVariables.${key} differs from design_profile.ts mermaid-config --diagram ${diagram}: ${JSON.stringify(stated[key])}`,
    );

  return [...changed, ...addedVariables(stated, base, palette)];
}

// Colours stated in the rest of the frontmatter, such as c4. The lint holds
// themeCSS to its own audited recipes, white outline included.
const settingProblems = (config: Record<string, unknown>, palette: ReadonlySet<string>): string[] =>
  Object.entries(config)
    .filter(([key]) => key !== "themeVariables" && key !== "themeCSS")
    .flatMap(([key, value]) =>
      (JSON.stringify(value).match(COLOUR) ?? [])
        .filter((colour) => !palette.has(normal(colour)))
        .map((colour) => `config.${key} uses ${colour}, which is not a palette or group-styles colour`),
    );

// Labels are the profile's choice per diagram type (DT-025): no other htmlLabels.
function labelProblems(config: Record<string, unknown>, want: Record<string, unknown>, diagram: string): string[] {
  const problems: string[] = [];

  if ("htmlLabels" in config && !("htmlLabels" in want)) {
    problems.push(`sets htmlLabels, which mermaid-config --diagram ${diagram} does not print`);
  }

  if ((config.flowchart as Record<string, unknown> | undefined)?.htmlLabels !== undefined) {
    problems.push("sets flowchart.htmlLabels; labels come from mermaid-config's root htmlLabels");
  }

  return problems;
}

function configProblems(source: string, expected: ProfileExpectation): string[] {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(source);
  const diagram = diagramType(source);

  if (!match) {
    return [`has no frontmatter; paste design_profile.ts mermaid-config --diagram ${diagram} output under config:`];
  }

  const config = ((parse(match[1] ?? "") ?? {}) as { config?: Record<string, unknown> }).config ?? {};
  const want = expected.config(diagram);
  const problems = "theme" in config ? ["sets theme; the host's theme draws a fence, so the profile pins none"] : [];

  problems.push(...labelProblems(config, want, diagram));
  problems.push(...variableProblems(config.themeVariables, want.themeVariables, diagram, themeColours(expected)));
  problems.push(...settingProblems(config, themeColours(expected)));

  for (const [key, value] of Object.entries(want)) {
    if (key !== "themeVariables" && !isDeepStrictEqual(config[key], value)) {
      problems.push(
        `config.${key} differs from design_profile.ts mermaid-config --diagram ${diagram}: ${JSON.stringify(config[key])}`,
      );
    }
  }

  return problems;
}

// A classDef, style or linkStyle property: no text colour, and paint from group-styles.
function propertyProblem(property: string, expected: ProfileExpectation): string | null {
  const [key = "", value = ""] = property.split(":").map((part) => part.trim());

  if (key === "color") {
    return "sets a text colour; the host theme picks text for either mode";
  }

  return PAINT.has(key) && !expected.colours.has(normal(value)) ? `${value} is not a group-styles colour` : null;
}

function lineProblems(line: string, expected: ProfileExpectation): string[] {
  const problems = /^\s*%%\{/.test(line) ? ["has an init directive; the frontmatter is mermaid-config output"] : [];
  const properties = STYLED.exec(line)?.[2]?.split(/,(?![^(]*\))/) ?? [];
  const sequence = SEQUENCE.exec(line)?.[2]?.match(COLOUR) ?? [];
  const c4 = C4_STYLE.test(line) ? [...line.matchAll(C4_COLOUR)].map((match) => match[1] ?? "") : [];

  problems.push(
    ...c4
      .filter((c) => !themeColours(expected).has(normal(c)))
      .map((c) => `${c} is not a palette or group-styles colour`),
  );
  problems.push(...properties.flatMap((property) => propertyProblem(property, expected) ?? []));
  problems.push(
    ...sequence
      .filter((colour) => !expected.colours.has(normal(colour)))
      .map((c) => `${c} is not a group-styles colour`),
  );

  return problems.map((problem) => `${problem}: ${line.trim()}`);
}

const colourProblems = (source: string, expected: ProfileExpectation): string[] =>
  source.split("\n").flatMap((line) => lineProblems(line, expected));

// One fence's departures from the profile outputs.
export const fenceProblems = (source: string, expected: ProfileExpectation): string[] => [
  ...configProblems(source, expected),
  ...colourProblems(source, expected),
];

export async function profileProblems(
  root: string,
  names: readonly string[],
  expected: ProfileExpectation,
): Promise<string[]> {
  const problems: string[] = [];

  for (const name of names) {
    const markdown = await readFile(join(diagramDir(root, name), "diagram-fixed.md"), "utf8");

    for (const fence of diagramSources(markdown)) {
      const at = `${name}: fence ${fence.index} (line ${fence.line})`;

      for (const problem of fenceProblems(fence.source, expected)) {
        problems.push(`${at} ${problem}`);
      }
    }
  }

  return problems;
}
