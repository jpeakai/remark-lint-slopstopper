import Color from "colorjs.io";
import { sankey as d3Sankey, sankeyCenter, sankeyJustify, sankeyLeft, sankeyRight } from "d3-sankey";
import type { MermaidConfig } from "mermaid";
import { diagramFromText, siteConfig } from "../../compat/api.ts";
import { finite, getter, identifier, list } from "../../compat/shapes.ts";
import { getMermaidCore } from "../../parsing/engine.ts";
import { wcagRatio } from "../colors.ts";
import type { AddSurface, SurfaceContext } from "../theme.ts";
import type { HostColours } from "../viewer.ts";

// Sankey labels sit under the Ribbons: Mermaid draws the links after the
// labels. Each Ribbon is a stroked cubic curve, so the Ribbons over any point
// follow from Mermaid's own d3-sankey layout. Natively a Ribbon multiplies
// each sRGB channel of what lies under it at half opacity; the documented
// recipe blends it normally instead. A gradient Ribbon's colour changes along
// its run. A label is measured at every point of a conservative box around
// it, and its worst pair is its surface.

export const SANKEY_RECIPE = ".link { mix-blend-mode: normal !important; stroke-opacity: 0.16; }";

// Mermaid's d3 schemeTableau10, which colours each node that has no
// nodeColors entry in turn, in the order the nodes are drawn.
const TABLEAU10 = [
  "#4e79a7",
  "#f28e2c",
  "#e15759",
  "#76b7b2",
  "#59a14f",
  "#edc949",
  "#af7aa1",
  "#ff9da7",
  "#9c755f",
  "#bab0ab",
];

const FONT_SIZE = 14;
const LABEL_GAP = 6;
const OUTLINE_WIDTH = 4;

export interface SankeyConfig {
  width?: number;
  height?: number;
  nodeAlignment?: "left" | "right" | "center" | "justify";
  nodeWidth?: number;
  nodePadding?: number;
  showValues?: boolean;
  prefix?: string;
  suffix?: string;
  labelStyle?: "legacy" | "outlined";
  linkColor?: string;
  nodeColors?: Record<string, string>;
}

const ALIGN = { left: sankeyLeft, right: sankeyRight, center: sankeyCenter, justify: sankeyJustify };

// How every Ribbon composites over what Mermaid drew before it.
interface RibbonBlend {
  mode: "multiply" | "normal";
  opacity: number;
}

const NATIVE: RibbonBlend = { mode: "multiply", opacity: 0.5 };
const RECIPE: RibbonBlend = { mode: "normal", opacity: 0.16 };

// Mermaid's own ribbon styling, or the normal-blend recipe as the whole themeCSS.
function ribbonBlend(themeCSS: string | undefined): RibbonBlend {
  const css = (themeCSS ?? "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!css) {
    return NATIVE;
  }

  const declarations = (/^\.link ?\{([^{}]*)\}$/.exec(css)?.[1] ?? "")
    .split(";")
    .map((part) => part.trim().replace(/\s*:\s*/, ": "))
    .filter(Boolean)
    .sort();

  if (JSON.stringify(declarations) !== JSON.stringify(["mix-blend-mode: normal !important", "stroke-opacity: 0.16"])) {
    throw new Error(`custom themeCSS is out of scope; a Sankey diagram's themeCSS may only be "${SANKEY_RECIPE}"`);
  }

  return RECIPE;
}

// A colour as gamma-encoded sRGB channels and alpha, each from 0 to 1.
type Rgba = readonly [number, number, number, number];

function rgba(value: unknown, what: string): Rgba {
  try {
    if (typeof value !== "string") {
      throw new TypeError(what);
    }

    const colour = new Color(value).to("srgb").toGamut({ method: "clip" });
    const [r, g, b] = colour.coords.map((channel) => channel ?? 0);

    return [r ?? 0, g ?? 0, b ?? 0, colour.alpha ?? 1];
  } catch {
    throw new Error(`${what} ${String(value)} is not a CSS colour`);
  }
}

// A colour Mermaid writes into a fill, stroke or stop-color attribute, or
// undefined when it is not a CSS colour: the browser then ignores the
// attribute, so a fill inherits the root text colour, a stroke paints nothing
// and a gradient stop is black.
function attributeColour(value: unknown): Rgba | undefined {
  try {
    return rgba(value, "attribute");
  } catch {
    // The browser ignores the attribute, so no colour is painted from it.
  }
}

const NOTHING: Rgba = [0, 0, 0, 0];
const BLACK: Rgba = [0, 0, 0, 1];

// The browser keeps eight bits a channel after every paint.
const quantised = (channel: number) => Math.round(Math.min(1, Math.max(0, channel)) * 255) / 255;

const opaque = (channel: (i: number) => number): Rgba => [
  quantised(channel(0)),
  quantised(channel(1)),
  quantised(channel(2)),
  1,
];

// Alpha-over onto an opaque backdrop.
const over = (top: Rgba, below: Rgba): Rgba => opaque((i) => top[3] * (top[i] ?? 0) + (1 - top[3]) * (below[i] ?? 0));

// Multiply blending onto an opaque backdrop: each channel of the backdrop
// scaled by the source's channel, mixed in by the source's alpha. Chromium
// truncates the result to eight bits rather than rounding it.
const multiplied = (top: Rgba, below: Rgba): Rgba => {
  const blend = (i: number) => Math.floor((below[i] ?? 0) * (1 - top[3] + top[3] * (top[i] ?? 0)) * 255) / 255;

  return [blend(0), blend(1), blend(2), 1];
};

const hexOf = (colour: Rgba) =>
  `#${[0, 1, 2]
    .map((i) =>
      Math.round((colour[i] ?? 0) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

// An SVG gradient interpolates unpremultiplied channels and alpha.
const between = (from: Rgba, to: Rgba, t: number): Rgba => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
  from[2] + (to[2] - from[2]) * t,
  from[3] + (to[3] - from[3]) * t,
];

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const inside = (box: Box, x: number, y: number) => x > box.left && x < box.right && y > box.top && y < box.bottom;

interface LaidNode {
  id: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  value: number;
  layer: number;
}

interface LaidLink {
  source: LaidNode;
  target: LaidNode;
  y0: number;
  y1: number;
  width: number;
}

export interface SankeyGraph {
  nodes: string[];
  links: { source: string; target: string; value: number }[];
}

// Mermaid's layout: d3-sankey with the renderer's own extent, padding and
// alignment. d3-sankey throws on a circular flow, as Mermaid's renderer does.
function layout({ nodes, links }: SankeyGraph, conf: SankeyConfig) {
  const graph = { nodes: nodes.map((id) => ({ id })), links: links.map((link) => ({ ...link })) };

  d3Sankey<{ id: string }, object>()
    .nodeId((node) => node.id)
    .nodeWidth(conf.nodeWidth ?? 10)
    .nodePadding((conf.nodePadding ?? 12) + (conf.showValues ? 15 : 0))
    .nodeAlign(ALIGN[conf.nodeAlignment ?? "justify"])
    .extent([
      [0, 0],
      [conf.width ?? 600, conf.height ?? 600],
    ])(graph);

  return graph as unknown as { nodes: LaidNode[]; links: LaidLink[] };
}

const labelText = (node: LaidNode, conf: SankeyConfig) =>
  conf.showValues
    ? `${node.id} ${conf.prefix ?? ""}${Math.round(node.value * 100) / 100}${conf.suffix ?? ""}`
    : node.id;

// A conservative box around a label's glyphs: every character up to one em
// wide, a line above and below the anchor, and the outline's reach.
function labelBox(node: LaidNode, conf: SankeyConfig, central: number): Box {
  const outlined = conf.labelStyle === "outlined";
  const start = outlined ? node.layer >= central : node.x0 < (conf.width ?? 600) / 2;
  const anchor = start ? node.x1 + LABEL_GAP : node.x0 - LABEL_GAP;
  const width = labelText(node, conf).length * FONT_SIZE;
  const reach = outlined ? OUTLINE_WIDTH / 2 : 0;
  const middle = (node.y0 + node.y1) / 2;

  return {
    left: (start ? anchor : anchor - width) - reach,
    right: (start ? anchor + width : anchor) + reach,
    top: middle - FONT_SIZE - reach,
    bottom: middle + FONT_SIZE + reach,
  };
}

// The flows from Mermaid's database, each with a finite volume.
export function readSankeyGraph(db: unknown): SankeyGraph {
  const graph = getter<{ nodes?: unknown; links?: unknown }>(db, "getGraph");
  const nodes = list<{ id?: unknown }>(graph.nodes, "getGraph().nodes").map((node) =>
    identifier(node.id, "sankey node id"),
  );
  const links = list<{ source?: unknown; target?: unknown; value?: unknown }>(graph.links, "getGraph().links").map(
    (link) => ({
      source: identifier(link.source, "sankey flow source"),
      target: identifier(link.target, "sankey flow target"),
      value: finite(link.value, "sankey flow value"),
    }),
  );

  return { nodes, links };
}

// Why Mermaid's renderer cannot draw a Sankey diagram that parses, such as a
// circular flow, or null when it can.
export async function sankeyRenderFailure(source: string): Promise<string | null> {
  const graph = readSankeyGraph((await diagramFromText(await getMermaidCore(), source)).db);

  try {
    layout(graph, {});

    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

// The renderer's merged configuration: Mermaid's defaults under the diagram's own.
const sankeyConfig = async (config: MermaidConfig): Promise<SankeyConfig> => ({
  ...(siteConfig(await getMermaidCore()).sankey as SankeyConfig),
  ...(config.sankey as SankeyConfig),
});

// The y-range a stroked curve covers at each x, sampled finely along it. A
// point within half the stroke width of the curve is covered, and butt caps
// end the stroke at both ends, where the curve runs level.
class Stroke {
  private readonly xs: number[] = [];
  private readonly ys: number[] = [];
  private readonly spans = new Map<number, readonly [number, number] | null>();
  private readonly start: number;
  private readonly end: number;
  private readonly half: number;

  constructor([x0, y0]: readonly [number, number], [x1, y1]: readonly [number, number], half: number) {
    this.start = x0;
    this.end = x1;
    this.half = half;

    const middle = (x0 + x1) / 2;
    const count = Math.max(16, Math.ceil((x1 - x0) * 8));

    for (let step = 0; step <= count; step++) {
      const t = step / count;
      const u = 1 - t;

      this.xs.push(u ** 3 * x0 + 3 * u * t * middle + t ** 3 * x1);
      this.ys.push((u ** 3 + 3 * u ** 2 * t) * y0 + (3 * u * t ** 2 + t ** 3) * y1);
    }
  }

  covers(x: number, y: number): boolean {
    if (!this.spans.has(x)) {
      this.spans.set(x, this.measure(x));
    }

    const span = this.spans.get(x);

    return Boolean(span && y > span[0] && y < span[1]);
  }

  private measure(x: number): readonly [number, number] | null {
    if (x < this.start || x > this.end) {
      return null;
    }

    let top = Number.POSITIVE_INFINITY;
    let bottom = Number.NEGATIVE_INFINITY;

    for (let at = this.firstNear(x); at < this.xs.length && (this.xs[at] ?? 0) <= x + this.half; at++) {
      const reach = Math.sqrt(Math.max(0, this.half ** 2 - ((this.xs[at] ?? 0) - x) ** 2));

      top = Math.min(top, (this.ys[at] ?? 0) - reach);
      bottom = Math.max(bottom, (this.ys[at] ?? 0) + reach);
    }

    return [top, bottom];
  }

  // The first sample no further left of x than half the stroke width.
  private firstNear(x: number): number {
    let low = 0;
    let high = this.xs.length;

    while (low < high) {
      const mid = (low + high) >> 1;

      if ((this.xs[mid] ?? 0) < x - this.half) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }

    return low;
  }
}

type Colours = Map<string, Rgba | undefined>;

interface Ribbon {
  name: string;
  stroke: Stroke;

  // The Ribbon's paint at x, with the blend's opacity applied.
  colourAt(x: number): Rgba;
}

export interface SceneLabel {
  id: string;
  box: Box;
  glyph: Rgba;

  // An outlined label's background text: its fill and its outline stroke.
  outline?: { fill: Rgba; stroke: Rgba };
}

export interface SankeyScene {
  canvas: Rgba;
  blend: RibbonBlend;
  nodes: { box: Box; fill: Rgba; stroke?: Rgba }[];
  ribbons: Ribbon[];
  labels: SceneLabel[];
}

// Each node's colour: its nodeColors entry, else Mermaid's next Tableau
// colour, and undefined when the entry is not a CSS colour.
function nodeColours(nodes: LaidNode[], conf: SankeyConfig): Map<string, Rgba | undefined> {
  let next = 0;

  return new Map(
    nodes.map((node) => [node.id, attributeColour(conf.nodeColors?.[node.id] ?? TABLEAU10[next++ % TABLEAU10.length])]),
  );
}

function ribbonPaint(link: LaidLink, colours: Colours, conf: SankeyConfig, blend: RibbonBlend) {
  const linkColor = conf.linkColor ?? "gradient";
  const source = colours.get(link.source.id);
  const target = colours.get(link.target.id);
  const named: Record<string, Rgba | undefined> = {
    source: source ?? NOTHING,
    target: target ?? NOTHING,
    gradient: undefined,
  };
  const fixed = Object.hasOwn(named, linkColor) ? named[linkColor] : (attributeColour(linkColor) ?? NOTHING);
  const faded = (colour: Rgba): Rgba => [colour[0], colour[1], colour[2], colour[3] * blend.opacity];

  // The gradient runs from the source node's edge to the target's, padded beyond.
  const run = link.target.x0 - link.source.x1;

  return (x: number) =>
    faded(fixed ?? between(source ?? BLACK, target ?? BLACK, Math.min(1, Math.max(0, (x - link.source.x1) / run))));
}

function sceneRibbons(links: LaidLink[], colours: Colours, conf: SankeyConfig, blend: RibbonBlend) {
  return links.map(
    (link): Ribbon => ({
      name: `${link.source.id} → ${link.target.id}`,
      stroke: new Stroke([link.source.x1, link.y0], [link.target.x0, link.y1], Math.max(1, link.width) / 2),
      colourAt: ribbonPaint(link, colours, conf, blend),
    }),
  );
}

interface Paint {
  conf: SankeyConfig;
  colours: Colours;
  text: Rgba;
  host: HostColours | undefined;
}

// Material's themeCSS restyles every node rectangle, and its
// text:not([class]):last-child rule the last legacy label.
const sceneNodes = (nodes: LaidNode[], { colours, text, host }: Paint) =>
  nodes
    .filter((node) => node.x1 > node.x0 && node.y1 > node.y0)
    .map((node) => ({
      box: { left: node.x0, right: node.x1, top: node.y0, bottom: node.y1 },
      ...(host
        ? { fill: rgba(host.nodeFill, "host nodeFill"), stroke: rgba(host.accent, "host accent") }
        : { fill: colours.get(node.id) ?? text }),
    }));

function sceneLabels(nodes: LaidNode[], { conf, text, host }: Paint, outline: Rgba): SceneLabel[] {
  const central = nodes.reduce((best, node) => (node.value > best.value ? node : best), { value: 0, layer: 0 }).layer;
  const last = nodes.at(-1);

  return nodes.map((node) => ({
    id: node.id,
    box: labelBox(node, conf, central),
    ...(conf.labelStyle === "outlined"
      ? { glyph: text, outline: { fill: text, stroke: outline } }
      : { glyph: host && node === last ? rgba(host.text, "host text") : text }),
  }));
}

// Everything Mermaid paints for one mode, in its drawing order.
export async function sankeyScene(ctx: SurfaceContext): Promise<SankeyScene> {
  const blend = ribbonBlend(ctx.config.themeCSS);
  const conf = await sankeyConfig(ctx.config);
  const laid = layout(readSankeyGraph(ctx.db), conf);
  const colours = nodeColours(laid.nodes, conf);
  const paint = { conf, colours, text: rgba(ctx.vars.textColor, "textColor"), host: ctx.host };
  const outline = rgba(ctx.vars.mainBkg || ctx.vars.background || "#fff", "mainBkg");

  return {
    canvas: rgba(ctx.page, "canvas"),
    blend,
    nodes: sceneNodes(laid.nodes, paint),
    ribbons: sceneRibbons(laid.links, colours, conf, blend),
    labels: sceneLabels(laid.nodes, paint, outline),
  };
}

// A node rectangle's stroke is one unit wide, centred on its edge.
const onEdge = ({ left, right, top, bottom }: Box, x: number, y: number) =>
  inside({ left: left - 0.5, right: right + 0.5, top: top - 0.5, bottom: bottom + 0.5 }, x, y) &&
  !inside({ left: left + 0.5, right: right - 0.5, top: top + 0.5, bottom: bottom - 0.5 }, x, y);

function nodesAt(scene: SankeyScene, x: number, y: number): Rgba {
  let below = scene.canvas;

  for (const node of scene.nodes) {
    below = inside(node.box, x, y) ? over(node.fill, below) : below;
    below = node.stroke && onEdge(node.box, x, y) ? over(node.stroke, below) : below;
  }

  return below;
}

export interface PointPaint {
  glyph: string;
  backdrop: string;
  under: string[];
}

// The colour of a label's glyph and of the backdrop it is read against at a
// point: the glyph is drawn over whatever lies under it, then every Ribbon
// over the point is blended over both.
export function paintAt(scene: SankeyScene, label: SceneLabel, x: number, y: number): PointPaint {
  const base = nodesAt(scene, x, y);
  let backdrop = label.outline ? over(label.outline.stroke, base) : base;
  let glyph = over(label.glyph, label.outline ? over(label.outline.fill, backdrop) : backdrop);
  const under: string[] = [];
  const blend = scene.blend.mode === "multiply" ? multiplied : over;

  for (const ribbon of scene.ribbons.filter((item) => item.stroke.covers(x, y) && item.colourAt(x)[3] > 0)) {
    const colour = ribbon.colourAt(x);

    glyph = blend(colour, glyph);
    backdrop = blend(colour, backdrop);
    under.push(ribbon.name);
  }

  return { glyph: hexOf(glyph), backdrop: hexOf(backdrop), under };
}

// The lowest-contrast pair over every point of a label's box.
function worstPair(scene: SankeyScene, label: SceneLabel): PointPaint {
  const seen = new Map<string, PointPaint>();
  const { left, right, top, bottom } = label.box;

  for (let y = Math.floor(top) + 0.5; y < bottom; y++) {
    for (let x = Math.floor(left) + 0.5; x < right; x++) {
      const paint = paintAt(scene, label, x, y);

      seen.set(`${paint.glyph} ${paint.backdrop} ${paint.under.join()}`, paint);
    }
  }

  return [...seen.values()].reduce((worst, paint) =>
    wcagRatio(paint.glyph, paint.backdrop) < wcagRatio(worst.glyph, worst.backdrop) ? paint : worst,
  );
}

export async function sankeySurfaces(ctx: SurfaceContext, add: AddSurface): Promise<void> {
  const scene = await sankeyScene(ctx);

  for (const label of scene.labels) {
    const worst = worstPair(scene, label);
    const under = worst.under.length ? ` under ${worst.under.join(", ")}` : "";

    add(`${label.id}${under}`, worst.glyph, worst.backdrop);
  }
}
