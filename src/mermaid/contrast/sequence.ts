import type { MermaidConfig } from "mermaid";
import type { Appearance } from "../compat/api.ts";
import type { SequenceDB } from "../compat/types.ts";
import { getMermaidCore, type MermaidCore } from "../parsing/engine.ts";
import { parseTraced } from "../styling/declarations.ts";
import { frontmatterLine } from "../styling/source.ts";
import { compositeOver } from "./colors.ts";
import { isColourTheme, type Shadow, shaded, shadowOf, svgShadow } from "./look.ts";
import {
  type SequenceBackdrop,
  type SequenceFeatures,
  type SequenceRegion,
  sequenceFeatures,
} from "./sequence-model.ts";
import { GITHUB_CANVAS, type ModeTheme, resolveThemes, THEMES, type Theme, themeProblem } from "./theme.ts";
import { type HostColours, modeConfigs, type Viewer } from "./viewer.ts";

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
      reason: "custom themeCSS is out of scope",
    };
  }

  const reason = themeProblem(mermaid, config.theme);

  return reason ? { selector: "theme", reason } : null;
};

interface SequenceTheme {
  theme: Theme;
  page: string;
  vars: Variables;
  lineOf: (key: string) => number;
  out: ContrastResult;

  // How each fill of a stack paints over what is beneath it. A stack's first
  // fill is its participant group's box; the rest are rect fills.
  layer: Layer;
}

type Layer = (fill: string, below: string, group: boolean) => string;

// A boxed label's fill, or a theme key for it, and the shadow its shape casts.
type SequenceBackground =
  | { key: string; shadow?: Shadow | undefined }
  | { colour: string; shadow?: Shadow | undefined }
  | { stack: readonly string[] };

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
  { page, layer }: Pick<SequenceTheme, "page" | "layer">,
  fills: readonly string[],
): string {
  const backdrop = fills.reduce((below, fill, index) => layer(fill, below, index === 0), page);

  if ("stack" in bg) {
    return bg.stack.reduce((below, fill, index) => layer(fill, below, index === 0), page);
  }

  return shaded("key" in bg ? color(bg.key) : bg.colour, backdrop, bg.shadow);
}

const sequencePair =
  ({ theme, page, vars, lineOf, out, layer }: SequenceTheme): SequencePair =>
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
      const background = pairBackground(bg, color, { page, layer }, fills);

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

// What Mermaid 12 paints beyond the theme variables: a colour theme fills each
// participant box from its palette, and the neo look draws participant boxes
// through Mermaid's own SVG drop shadow, and notes and frame labels with the
// theme's CSS drop shadow.
interface SequenceLook {
  actorFill: (slot: number) => string | undefined;
  actorShadow: Shadow | undefined;

  // Group boxes always cast it; notes and frame labels only under neo.
  boxShadow: Shadow | undefined;
  labelShadow: Shadow | undefined;
}

const scoreAuthorSequence = (
  pair: SequencePair,
  features: SequenceFeatures,
  lines: SourceLines,
  look: SequenceLook,
): void => {
  for (const { fills, slot } of features.boxedActors) {
    const fill = look.actorFill(slot);

    pair(
      "actorTextColor",
      fill ? { colour: fill, shadow: look.actorShadow } : { key: "actorBkg", shadow: look.actorShadow },
      {
        fills,
      },
    );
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
  measure({ foreground: "noteTextColor", background: "noteBkgColor", shadow: look.labelShadow }, features.notes);
  measure(
    { foreground: "labelTextColor", background: "labelBoxBkgColor", shadow: look.labelShadow },
    features.frameLabels,
  );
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
  keys: {
    foreground: string;
    background?: string;
    shadow?: Shadow | undefined;
    kind?: SequenceSurface["kind"];
    variable?: string;
  },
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
      const background: SequenceBackground = keys.background
        ? { key: keys.background, shadow: keys.shadow }
        : { stack };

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

// Material's sequence rules, measured on Mermaid 12.4.0. They beat theme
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
  sequenceNumberColor: host.accentText,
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
  let modes: Record<Theme, ModeTheme>;

  try {
    ({ themes: variables, modes } = resolveThemes(mermaid, config, "sequence", modeConfigs(viewer)));
  } catch (err) {
    // A colour the theme derives others from, such as actorBorder, fails here.
    return block("themeVariables", `Mermaid could not resolve the theme: ${message(err)}`);
  }

  const host = viewer.name === "mkdocs-material" ? viewer.host : undefined;

  for (const t of THEMES) {
    const appearance = modes[t];
    const vars = modeVariables(variables[t], host?.[t], appearance);
    const look = sequenceLook(appearance, variables[t]);

    // Without a host, arrowheads share the message line's signalColor, which is already measured.
    const themed = host ? hostFeatures(db, host[t], features) : { ...features, arrowheads: [] };
    const layer: Layer = (fill, below, group) => shaded(fill, below, group ? look.boxShadow : undefined);
    const pair = sequencePair({ theme: t, page: canvas[t], vars, lineOf, out, layer });

    scoreAuthorSequence(pair, themed, { rects: rectLines, boxes: boxLines }, look);
  }

  return out;
};

// The number badge sits on the message colour unless a host repaints it.
// Mermaid's marker path rule outranks Material's, so arrowheads keep the theme.
// Under the neo look Mermaid's rect.note[data-look] rule outranks Material's
// note fill, though not its note text colour.
const modeVariables = (vars: Variables, host: HostColours | undefined, appearance: Appearance): Variables => {
  if (!host) {
    return { ...vars, sequenceNumberBkg: vars.signalColor };
  }

  const neo = appearance.look === "neo" ? { noteBkgColor: vars.noteBkgColor } : {};

  return { ...vars, ...materialVariables(host), themeSignalColor: vars.signalColor, ...neo };
};

// Mermaid's sequence renderer gives each participant box an inline palette
// fill under a colour theme, which no stylesheet outranks, and under the neo
// look its own SVG shadow, black for redux and redux-color and white for every
// other theme. Group boxes take the theme's drop shadow through Mermaid's
// g rect.rect rule in every look, which misses the rects a rect statement
// draws at the top level, and notes and frame labels take it under neo; a redux theme's
// url(#drop-shadow) names no filter in a sequence diagram, so it draws nothing.
function sequenceLook(appearance: Appearance, vars: Variables): SequenceLook {
  const palette = isColourTheme(appearance, vars) ? (vars.bkgColorArray as string[]) : [];
  const css = String(vars.dropShadow ?? "").includes("url(")
    ? undefined
    : shadowOf({ ...appearance, look: "neo" }, vars);
  const black = appearance.theme === "redux" || appearance.theme === "redux-color";

  return {
    actorFill: (slot) => (palette.length ? palette[slot % palette.length] : undefined),
    actorShadow: appearance.look === "neo" ? svgShadow(!black) : undefined,
    boxShadow: css,
    labelShadow: appearance.look === "neo" ? css : undefined,
  };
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
