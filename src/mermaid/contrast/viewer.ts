import type { MermaidConfig } from "mermaid";
import type { RuleOptions } from "../../types.ts";
import { alphaOf } from "./colors.ts";
import { type Canvas, canvasColourProblem, GITHUB_CANVAS, THEMES, type Theme } from "./theme.ts";

// A viewer profile describes how a host paints Mermaid. GitHub renders the
// default and dark themes on its canvas and colours linked node text. Material
// for MkDocs initialises Mermaid with no theme in both palettes and restyles diagrams
// with its own CSS, whose colours come from the site's palette, so they must
// be measured. Each family's surface adapter models the rules that reach it.
// examples/scripts/browser/viewer.test.ts checks both models against a
// browser's computed paint.

// Measured values of Material's --md-mermaid-* and palette custom properties.
export interface HostColours {
  // --md-default-bg-color, behind the diagram and every label box.
  canvas: string;

  // --md-mermaid-label-fg-color, for node, cluster, title and state note text.
  text: string;

  // --md-mermaid-edge-color, for edges, edge labels, messages, notes and
  // sequence number badges.
  edge: string;

  // --md-mermaid-node-bg-color, usually a translucent accent.
  nodeFill: string;

  // --md-mermaid-node-fg-color, for sequence frame labels.
  accent: string;

  // --md-default-fg-color--lightest, for flowchart clusters.
  clusterFill: string;

  // --md-accent-bg-color, for sequence numbers.
  accentText: string;

  // --md-mermaid-sequence-actor-line-color, which Material's bare line rule
  // paints unclassed SVG lines with, such as a C4 relationship
  // and a requirement containment marker's cross.
  line: string;

  // --md-typeset-color, inherited by HTML label text that sets no colour of
  // its own, such as an event modeling card.
  pageText: string;
}

export type Viewer =
  | { name: "github"; canvas: Canvas }
  | { name: "mkdocs-material"; canvas: Canvas; host: Readonly<Record<Theme, HostColours>> };

// GitHub's --fgColor-accent in each mode. Its viewer stylesheet paints linked
// node text with it; nothing else in that stylesheet reaches a diagram.
export const GITHUB_LINK: Readonly<Record<Theme, string>> = { light: "#0969da", dark: "#4493f8" };

const REQUIRED: readonly (keyof HostColours)[] = [
  "canvas",
  "text",
  "edge",
  "nodeFill",
  "accent",
  "clusterFill",
  "accentText",
  "line",
  "pageText",
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function hostColours(value: unknown, theme: Theme): HostColours {
  if (!isRecord(value)) {
    throw new TypeError(`mkdocs-material needs host.${theme} with measured ${REQUIRED.join(", ")} colours`);
  }

  const missing = REQUIRED.filter((key) => value[key] === undefined);

  if (missing.length) {
    throw new TypeError(`mkdocs-material host.${theme} is missing ${missing.join(", ")}`);
  }

  for (const [key, colour] of Object.entries(value).filter(([, entry]) => entry !== undefined)) {
    if (!REQUIRED.includes(key as keyof HostColours)) {
      throw new TypeError(`mkdocs-material host.${theme}.${key} is not a known anchor`);
    }

    if (typeof colour !== "string") {
      throw new TypeError(`mkdocs-material host.${theme}.${key} is not a colour string`);
    }

    try {
      alphaOf(colour);
    } catch {
      throw new TypeError(`mkdocs-material host.${theme}.${key} is not a CSS colour`);
    }
  }

  const problem = canvasColourProblem(value.canvas);

  if (problem) {
    throw new TypeError(`mkdocs-material host.${theme}.canvas ${problem}`);
  }

  return value as unknown as HostColours;
}

function githubCanvas(options: RuleOptions): Canvas {
  const canvas = { ...GITHUB_CANVAS, ...options.canvas };

  for (const [theme, color] of Object.entries(canvas)) {
    const problem = canvasColourProblem(color);

    if (problem) {
      throw new TypeError(`${theme} canvas ${problem}`);
    }
  }

  return canvas;
}

export function resolveViewer(options: RuleOptions): Viewer {
  const name = options.viewer ?? "github";

  if (name === "github") {
    if (options.host !== undefined) {
      throw new TypeError("host colours apply only to the mkdocs-material viewer");
    }

    return { name, canvas: githubCanvas(options) };
  }

  if (name !== "mkdocs-material") {
    throw new TypeError(`viewer ${String(name)} is not github or mkdocs-material`);
  }

  if (options.canvas !== undefined) {
    throw new TypeError("mkdocs-material takes its canvas from host.light.canvas and host.dark.canvas");
  }

  const raw = isRecord(options.host) ? options.host : {};
  const host = Object.fromEntries(THEMES.map((theme) => [theme, hostColours(raw[theme], theme)])) as Record<
    Theme,
    HostColours
  >;

  return { name, canvas: { light: host.light.canvas, dark: host.dark.canvas }, host };
}

// How each viewer mode initialises Mermaid. GitHub names the default or dark
// theme; Material names none, so each family renders with the theme and look
// Mermaid's own defaults give it, which for most families in Mermaid 12 are
// redux-color and neo.
export const modeConfigs = (viewer: Viewer): Record<Theme, MermaidConfig> =>
  viewer.name === "github" ? { light: { theme: "default" }, dark: { theme: "dark" } } : { light: {}, dark: {} };
