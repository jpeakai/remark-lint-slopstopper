import type { MermaidConfig } from "mermaid";
import type { SequenceDB } from "../compat/types.ts";
import { getMermaidCore, type MermaidCore } from "../parsing/engine.ts";
import { parseTraced } from "../styling/declarations.ts";
import { frontmatterLine } from "../styling/source.ts";
import { compositeOver } from "./colors.ts";
import {
  type SequenceBackdrop,
  type SequenceFeatures,
  type SequenceRegion,
  sequenceFeatures,
} from "./sequence-model.ts";
import { GITHUB_CANVAS, resolveThemes, THEMES, type Theme, themeProblem } from "./theme.ts";
import { type HostColours, modeThemes, type Viewer } from "./viewer.ts";

// Sequence surfaces resolved through Mermaid's parser and theme engine.
// Text and connector surfaces are returned; policies own every WCAG decision.

interface SequenceSurface {
  // A connector is a lifeline or message line stroke, not text.
  kind: "text" | "connector";
  selector: string;
  foreground: string;
  background: string;
  line: number;
  theme: Theme;
}
interface ContrastResult {
  pairs: SequenceSurface[];
  skipped: SkippedDirective[];
}
export interface SkippedDirective {
  selector: string;
  line: number;
  reason: string;

  // Unsupported surfaces, styles, or colours prevent a complete contrast audit.
  blocking?: boolean;
}

const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));

type Variables = Record<string, unknown>;

interface ParsedSequence {
  config: MermaidConfig;
  db: SequenceDB;
  lineOf: (key: string) => number;
  rectLines: number[];
  boxLines: number[];
}

const parseSequence = async (mermaid: MermaidCore, source: string): Promise<ParsedSequence | null> => {
  let config: MermaidConfig;

  try {
    ({ config } = await mermaid.parse(source));
  } catch {
    return null;
  }

  const parsed = await parseTraced(source);

  if (!parsed) {
    return null;
  }

  const { tokens, sourceLine, db } = parsed;
  const keywordLine = (tokens[0] && sourceLine(tokens[0].line)) ?? 1;
  const lines = new Map<string, number>();
  const lineOf = (key: string): number => {
    let line = lines.get(key);

    if (line === undefined) {
      line =
        frontmatterLine(source, ["config", "themeVariables", key]) ??
        frontmatterLine(source, ["config", key]) ??
        keywordLine;
      lines.set(key, line);
    }

    return line;
  };

  const linesOf = (name: string): number[] =>
    tokens.filter((t) => t.name === name).map((t) => sourceLine(t.line, t.endColumn) ?? keywordLine);

  return { config, db: db as unknown as SequenceDB, lineOf, rectLines: linesOf("rect"), boxLines: linesOf("box") };
};

const unmodelled = (mermaid: MermaidCore, config: MermaidConfig): { selector: string; reason: string } | null => {
  if (config.themeCSS !== undefined) {
    return {
      selector: "themeCSS",
      reason: "themeCSS restyles the diagram with CSS the audit cannot model",
    };
  }

  const reason = themeProblem(mermaid, config.theme, "sequence");

  return reason ? { selector: "theme", reason } : null;
};

interface SequenceTheme {
  theme: Theme;
  page: string;
  vars: Variables;
  lineOf: (key: string) => number;
  out: ContrastResult;
}

type SequenceBackground = { key: string } | { colour: string } | { stack: readonly string[] };

type SequencePair = (
  fgKey: string,
  bg: SequenceBackground,
  where?: {
    suffix?: string;
    at?: number | undefined;
    fills?: readonly string[];
    kind?: SequenceSurface["kind"];

    // The theme variable an author changes, when the paint key differs.
    variable?: string;
  },
) => void;

// A stack's first fill is the painted region beneath any rect overlays.
function pairBackground(
  bg: SequenceBackground,
  color: (key: string) => string,
  page: string,
  fills: readonly string[],
): string {
  const backdrop = fills.reduce((below, fill) => compositeOver(fill, below), page);

  if ("stack" in bg) {
    return bg.stack.reduce((below, fill) => compositeOver(fill, below), page);
  }

  return compositeOver("key" in bg ? color(bg.key) : bg.colour, backdrop);
}

const sequencePair =
  ({ theme, page, vars, lineOf, out }: SequenceTheme): SequencePair =>
  (fgKey, bg, { suffix = "", at, fills = [], kind = "text", variable = fgKey } = {}) => {
    const color = (key: string): string => {
      const value = vars[key];

      if (typeof value !== "string") {
        throw new Error(`${key} is not a resolved colour`);
      }

      return value;
    };

    const selector = variable + suffix;
    const line = at ?? lineOf(variable);

    try {
      const background = pairBackground(bg, color, page, fills);

      out.pairs.push({
        kind,
        selector,
        foreground: compositeOver(color(fgKey), background),
        background,
        line,
        theme,
      });
    } catch (error) {
      out.skipped.push({
        selector,
        line,
        reason: `${theme} sequence pair unparseable: ${message(error)}`,
        blocking: true,
      });
    }
  };

interface SourceLines {
  rects: number[];
  boxes: number[];
}

const scoreAuthorSequence = (pair: SequencePair, features: SequenceFeatures, lines: SourceLines): void => {
  for (const fills of features.boxedActors) {
    pair("actorTextColor", { key: "actorBkg" }, { fills });
  }

  for (const fills of features.pageActors) {
    pair(
      "actorTextColor",
      { stack: fills },
      {
        suffix: " (unboxed actor label)",
      },
    );
  }

  // A group title is drawn in the root text colour on its own group fill.
  features.groups.forEach((group, index) => {
    if (group.name.trim()) {
      pair("textColor", { stack: [group.fill] }, { suffix: ` (group ${group.name} title)`, at: lines.boxes[index] });
    }
  });

  const measure = measurer(pair, features, lines);

  measure({ foreground: "signalTextColor" }, features.signals);
  measure({ foreground: "noteTextColor", background: "noteBkgColor" }, features.notes);
  measure({ foreground: "labelTextColor", background: "labelBoxBkgColor" }, features.frameLabels);
  measure({ foreground: "loopTextColor" }, features.frameTexts);
  measure({ foreground: "sequenceNumberColor", background: "sequenceNumberBkg" }, features.numbers);
  measure({ foreground: "signalColor", kind: "connector" }, features.messageLines, " (message line)");
  measure(
    { foreground: "themeSignalColor", variable: "signalColor", kind: "connector" },
    features.arrowheads,
    " (arrowhead)",
  );
  measure({ foreground: "actorLineColor", kind: "connector" }, features.lifelines, " (lifeline)");
};

type Measure = (
  keys: { foreground: string; background?: string; kind?: SequenceSurface["kind"]; variable?: string },
  backdrops: SequenceBackdrop[],
  label?: string,
) => void;

// Unnamed groups are numbered from one in declaration order.
function groupSuffix(features: SequenceFeatures, region: SequenceRegion): string {
  if (region.group === undefined) {
    return "";
  }

  return ` (in group ${features.groups[region.group]?.name || region.group + 1})`;
}

// Each backdrop is measured once per region it can overlap: the region's
// fill composited over the page, then any rect fills in statement order.
const measurer =
  (pair: SequencePair, features: SequenceFeatures, lines: SourceLines): Measure =>
  (keys, backdrops, label = "") => {
    const placed = backdrops.flatMap(({ regions, fills, rect }) => regions.map((region) => ({ region, fills, rect })));

    for (const { region, fills, rect } of placed) {
      const stack = [region.fill, ...fills];
      const background: SequenceBackground = keys.background ? { key: keys.background } : { stack };

      const placement = rectPlacement(rect, lines);

      pair(keys.foreground, background, {
        fills: stack,
        suffix: `${label}${placement.suffix}${groupSuffix(features, region)}`,
        at: placement.at,
        kind: keys.kind ?? "text",
        variable: keys.variable ?? keys.foreground,
      });
    }
  };

// Labels inside a rect report at the rect's source line.
function rectPlacement(rect: number | undefined, lines: SourceLines): { suffix: string; at: number | undefined } {
  return rect === undefined ? { suffix: "", at: undefined } : { suffix: " (rect)", at: lines.rects[rect] };
}

// Geometry that cannot be placed blocks every label that depends on it.
function omitUnmeasurableLabels(
  features: SequenceFeatures,
  block: (selector: string, reason: string) => ContrastResult,
): void {
  if (!features.unmeasurable.length) {
    return;
  }

  for (const { selector, reason } of features.unmeasurable) {
    block(selector, reason);
  }

  features.signals = [];
  features.notes = [];
  features.frameLabels = [];
  features.frameTexts = [];
  features.numbers = [];
  features.messageLines = [];
  features.arrowheads = [];
  features.lifelines = [];
}

// Material's sequence rules, measured on Mermaid 11.17.2. They beat theme
// variables; its lifeline rule matches nothing, so lifelines keep the theme.
// Its number badge rule names #sequencenumber, but Mermaid prefixes marker ids
// with the diagram's, so the badge takes Material's marker rule: the edge colour.
const materialVariables = (host: HostColours): Variables => ({
  actorBkg: host.canvas,
  actorTextColor: host.text,
  signalTextColor: host.edge,
  signalColor: host.edge,
  noteBkgColor: host.canvas,
  noteTextColor: host.edge,
  loopTextColor: host.edge,
  labelTextColor: host.accent,
  labelBoxBkgColor: host.nodeFill,
  textColor: host.edge,
  sequenceNumberBkg: host.edge,
  ...(host.accentText === undefined ? {} : { sequenceNumberColor: host.accentText }),
});

const GITHUB: Viewer = { name: "github", canvas: GITHUB_CANVAS };

export const scoreSequence = async (source: string, viewer: Viewer = GITHUB): Promise<ContrastResult> => {
  const { canvas } = viewer;
  const out: ContrastResult = { pairs: [], skipped: [] };
  const mermaid = await getMermaidCore();
  const parsed = await parseSequence(mermaid, source);

  if (!parsed) {
    return out;
  }

  const { config, db, lineOf, rectLines, boxLines } = parsed;

  const block = (selector: string, reason: string): ContrastResult => {
    out.skipped.push({
      selector,
      line: lineOf(selector),
      reason,
      blocking: true,
    });

    return out;
  };

  const problem = unmodelled(mermaid, config);

  if (problem) {
    return block(problem.selector, problem.reason);
  }

  const features = sequenceFeatures(db);

  if (features.unsupportedActorTypes.length) {
    return block("actor", `participant label geometry is not modeled for ${features.unsupportedActorTypes.join(", ")}`);
  }

  omitUnmeasurableLabels(features, block);

  let variables: Record<Theme, Variables>;

  try {
    variables = resolveThemes(mermaid, config, modeThemes(viewer)).themes;
  } catch (err) {
    // A colour the theme derives others from, such as actorBorder, fails here.
    return block("themeVariables", `Mermaid could not resolve the theme: ${message(err)}`);
  }

  const host = viewer.name === "mkdocs-material" ? viewer.host : undefined;

  requireBadgeText(host, features, block);

  for (const t of THEMES) {
    const vars = modeVariables(variables[t], host?.[t]);

    // Without a host, arrowheads share the message line's signalColor, which is already measured.
    const themed = host ? hostFeatures(db, host[t], features) : { ...features, arrowheads: [] };
    const pair = sequencePair({ theme: t, page: canvas[t], vars, lineOf, out });

    scoreAuthorSequence(pair, themed, { rects: rectLines, boxes: boxLines });
  }

  return out;
};

// The number badge sits on the message colour unless a host repaints it.
// Mermaid's marker path rule outranks Material's, so arrowheads keep the theme.
const modeVariables = (vars: Variables, host: HostColours | undefined): Variables =>
  host
    ? { ...vars, ...materialVariables(host), themeSignalColor: vars.signalColor }
    : { ...vars, sequenceNumberBkg: vars.signalColor };

// Material's number badge text is a palette colour only the host can supply.
function requireBadgeText(
  host: Readonly<Record<Theme, HostColours>> | undefined,
  features: SequenceFeatures,
  block: (selector: string, reason: string) => ContrastResult,
): void {
  if (host && features.numbers.length && THEMES.some((t) => host[t].accentText === undefined)) {
    block(
      "autonumber",
      "mkdocs-material needs host.light.accentText and host.dark.accentText to measure sequence numbers",
    );
    features.numbers = [];
  }
}

// Material repaints every group box and rect with its node fill, so the model
// is rebuilt per mode, dropping whatever the shared model already dropped.
function hostFeatures(db: SequenceDB, host: HostColours, shared: SequenceFeatures): SequenceFeatures {
  const themed = sequenceFeatures(db, host.nodeFill);
  const omitted = (labels: unknown[], kept: unknown[]) => (kept.length ? labels : []);

  return {
    ...themed,
    signals: omitted(themed.signals, shared.signals) as SequenceBackdrop[],
    notes: omitted(themed.notes, shared.notes) as SequenceBackdrop[],
    frameLabels: omitted(themed.frameLabels, shared.frameLabels) as SequenceBackdrop[],
    frameTexts: omitted(themed.frameTexts, shared.frameTexts) as SequenceBackdrop[],
    numbers: omitted(themed.numbers, shared.numbers) as SequenceBackdrop[],
    messageLines: omitted(themed.messageLines, shared.messageLines) as SequenceBackdrop[],
    arrowheads: omitted(themed.arrowheads, shared.arrowheads) as SequenceBackdrop[],
    lifelines: omitted(themed.lifelines, shared.lifelines) as SequenceBackdrop[],
  };
}
