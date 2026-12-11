import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { parse } from "yaml";
import { diagramDir } from "./paths.ts";
import { diagramSources } from "./render.ts";

// The profile post-check. A Markdown fence is drawn in the host's light or dark
// mode, so the mermaidjs-diagrams skill's fence contract has each fence carry
// the skill's printed profile outputs: mermaid-config as its frontmatter, every
// colour from group-styles, and for C4 the body-styles lines. The printed output
// is the allow-list: a key or statement passes exactly when the skill printed it.

export interface ProfileExpectation {
  // The frontmatter config a fence of this diagram type carries, as
  // mermaid-config --diagram prints it.
  config: (diagram: string) => Record<string, unknown>;

  // Every colour a fence may use: each shared root, its tint and its rgba() form.
  colours: ReadonlySet<string>;

  // The style statements body-styles prints for a fence body.
  bodyStyles: (body: string) => string[];
}

const SKILL = "mermaidjs-diagrams";
const FORBIDDEN = ["theme", "themeCSS"];
const BODY_STYLE = /^\s*(UpdateElementStyle|UpdateRelStyle)\b/;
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

function printed(root: string, script: string, args: readonly string[], input = ""): string {
  const result = spawnSync("bun", [script, ...args], { cwd: root, encoding: "utf8", input });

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
    bodyStyles: (body) =>
      printed(root, script, ["body-styles", ...profile], body)
        .trim()
        .split("\n"),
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

function configProblems(source: string, expected: ProfileExpectation): string[] {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(source);
  const diagram = diagramType(source);

  if (!match) {
    return [`has no frontmatter; paste design_profile.ts mermaid-config --diagram ${diagram} output under config:`];
  }

  const config = ((parse(match[1] ?? "") ?? {}) as { config?: Record<string, unknown> }).config ?? {};
  const want = expected.config(diagram);
  const problems = FORBIDDEN.filter((key) => key in config && !(key in want)).map(
    (key) => `sets ${key}, which mermaid-config --diagram ${diagram} does not print`,
  );

  // Labels are the profile's choice per diagram type (DT-025): no other htmlLabels.
  if ("htmlLabels" in config && !("htmlLabels" in want)) {
    problems.push(`sets htmlLabels, which mermaid-config --diagram ${diagram} does not print`);
  }

  if ((config.flowchart as Record<string, unknown> | undefined)?.htmlLabels !== undefined) {
    problems.push("sets flowchart.htmlLabels; labels come from mermaid-config's root htmlLabels");
  }

  for (const [key, value] of Object.entries(want)) {
    if (!isDeepStrictEqual(config[key], value)) {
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

// A C4 fence's style statements: exactly the lines body-styles prints for its body.
function bodyStyleProblems(source: string, expected: ProfileExpectation): string[] {
  const lines = source.replace(/^---\n[\s\S]*?\n---\n/, "").split("\n");
  const have = lines.filter((line) => BODY_STYLE.test(line)).map((line) => line.trim());

  if (!diagramType(source).startsWith("C4")) {
    return have.map((line) => `has a style statement body-styles does not print for this type: ${line}`);
  }

  const want = expected.bodyStyles(lines.filter((line) => !BODY_STYLE.test(line)).join("\n"));

  return [
    ...want.filter((line) => !have.includes(line)).map((line) => `lacks body-styles line: ${line}`),
    ...have.filter((line) => !want.includes(line)).map((line) => `has a line body-styles does not print: ${line}`),
  ];
}

// One fence's departures from the profile outputs.
export const fenceProblems = (source: string, expected: ProfileExpectation): string[] => [
  ...configProblems(source, expected),
  ...colourProblems(source, expected),
  ...bodyStyleProblems(source, expected),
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
