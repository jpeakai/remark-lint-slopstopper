import {
  computeTextCentres,
  greedyLayout,
  type ICircle,
  type IPoint,
  type ISetOverlap,
  lossFunction,
  normalizeSolution,
  scaleSolution,
  venn,
} from "@upsetjs/venn.js";
import { textWidth, wrappedLines } from "./text-extent.ts";

// Where Mermaid 12.4.0's Venn renderer puts each circle, each region label and
// each positioned text, computed with the venn.js layout it draws with. The
// circles and region labels come from venn.js's VennDiagram, which pads by 15;
// positioned text comes from a second venn.js layout padded by venn.padding.
// Glyph extents are bounded, not measured: text is no wider than textWidth
// allows, and every line of positioned text at most LINE_PITCH ems tall.

const LINE_PITCH = 1.5;

// The svg text line spacing and baseline shift venn.js's wrapText writes, in ems.
const WRAP_LINE = 1.1;
const WRAP_BASELINE = 0.35;

// How far a glyph reaches above and below its baseline, in ems.
const ASCENT = 1;
const DESCENT = 0.5;

// venn.js's VennDiagram pads its layout by its own default, whatever Mermaid's padding.
const DIAGRAM_PADDING = 15;

// venn.js takes constrained MDS over its greedy start only when it beats the
// greedy loss by this much, and only for this many areas or more.
const MDS_MARGIN = 1e-8;
const MDS_AREAS = 8;

export interface VennArea {
  sets: string[];
  size: number;
  label?: string | undefined;
}

export interface VennText {
  sets: string[];
  id: string;
  label?: string | undefined;
}

export interface VennConfig {
  width: number;
  height: number;
  padding: number;
  useDebugLayout: boolean;
}

export interface Circle {
  set: string;
  x: number;
  y: number;
  radius: number;
}

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

// A label venn.js draws in an area's group, after the area's own path.
export interface AreaLabel {
  group: number;
  area: VennArea;
  text: string;

  // The text point venn.js floors to anchor it, and a box its glyphs stay within.
  at: IPoint;
  box: Box;
}

// A positioned text Mermaid draws over every area, in its own cell.
export interface PlacedText {
  node: VennText;
  key: string;
  text: string;

  // The foreignObject Mermaid centres it in, and a box its glyphs stay within.
  object: Box;
  box: Box;

  // Its place among the text group's children, which draw after every area.
  order: number;
}

// An outline Mermaid draws only with venn.useDebugLayout: the circle the texts
// of one area fit in, and each text's cell.
export type DebugOutline =
  | { kind: "circle"; x: number; y: number; radius: number; width: number; order: number }
  | { kind: "cell"; box: Box; width: number; order: number };

export interface VennScene {
  scale: number;
  titleHeight: number;

  // The drawn areas in drawing order: a circle for one set, else an intersection.
  groups: VennArea[];
  circles: Map<string, Circle>;
  labels: AreaLabel[];
  texts: PlacedText[];
  debug: DebugOutline[];

  // The part of the drawing the svg shows, in the areas' own coordinates.
  view: Box;

  // True when venn.js may start either layout from a random one, so where
  // anything sits is not reproducible.
  random: boolean;
}

export const keyOf = (sets: readonly string[]): string => [...sets].sort().join("|");

// The pairs inside one union, in Mermaid's order.
const pairsOf = (sets: readonly string[]): [string, string][] => {
  const members = [...sets].sort();

  return members.flatMap((a, i) => members.slice(i + 1).map((b): [string, string] => [a, b]));
};

// Mermaid's ensurePairwiseSubsets: every pair inside a union of three or more
// sets gets an unlabelled area of its own, so venn.js lays the pair out.
export function withPairs(areas: readonly VennArea[]): VennArea[] {
  const keys = new Set(areas.map((area) => keyOf(area.sets)));
  const sizes = new Map(areas.filter((area) => area.sets.length === 1).map((area) => [area.sets[0], area.size]));
  const synthetic: VennArea[] = [];

  for (const [a, b] of areas.filter((item) => item.sets.length >= 3).flatMap((item) => pairsOf(item.sets))) {
    const [sizeA, sizeB] = [sizes.get(a), sizes.get(b)];

    if (!keys.has(keyOf([a, b]))) {
      keys.add(keyOf([a, b]));
      synthetic.push({
        sets: [a, b],
        size: sizeA !== undefined && sizeB !== undefined ? Math.min(sizeA, sizeB) / 4 : 2.5,
        label: "",
      });
    }
  }

  return [...areas, ...synthetic];
}

interface Solved {
  circles: Record<string, ICircle>;
  centres: Record<string, IPoint & { disjoint?: boolean }>;
  random: boolean;
}

// venn.js's layout from its greedy start, which is the start it uses unless
// the greedy loss leaves room for a random constrained-MDS start to win.
function solve(data: readonly ISetOverlap[], width: number, height: number, padding: number): Solved {
  let areas: readonly ISetOverlap[] = [];
  const solution = venn(data, {
    lossFunction,
    initialLayout: (all: readonly ISetOverlap[], params: unknown) => {
      areas = all;

      return greedyLayout(all, params);
    },
  });
  const random = areas.length >= MDS_AREAS && lossFunction(greedyLayout(areas, { lossFunction }), areas) > MDS_MARGIN;
  const circles = scaleSolution(normalizeSolution(solution, Math.PI / 2), width, height, padding);

  return { circles, centres: computeTextCentres(circles, data), random };
}

// The whole units venn.js may floor a text point to. The browser and this
// process can round the same layout a hair apart, so a point within a hair of
// a whole unit may land on either side of it.
export const anchors = (value: number): [number, number] => [Math.floor(value - 1e-6), Math.floor(value + 1e-6)];

// A box around svg text anchored at its middle, with venn.js's wrapText lines:
// a label longer than its circle's radius may break at each space.
function labelBox(text: string, at: IPoint, em: number, radius: number): Box {
  const [left, top] = [anchors(at.x)[0], anchors(at.y)[0]];
  const [right, bottom] = [anchors(at.x)[1], anchors(at.y)[1]];
  const width = textWidth(text, em);
  const lines = width <= radius ? 1 : text.split(/\s+/).length;
  const spread = ((lines - 1) * WRAP_LINE) / 2;

  return {
    left: left - width / 2,
    right: right + width / 2,
    top: top + (WRAP_BASELINE - spread - ASCENT) * em,
    bottom: bottom + (WRAP_BASELINE + spread + DESCENT) * em,
  };
}

// A box around HTML text centred in a cell it wraps within: it stays on one
// line when it fits, else breaks at its spaces and may overflow by a long word.
function textBox(text: string, at: IPoint, em: number, cell: number): Box {
  const full = textWidth(text, em);
  const longest = Math.max(...text.split(/\s+/).map((word) => textWidth(word, em)));
  const width = full <= cell ? full : Math.min(full, Math.max(cell, longest));
  const height = (full <= cell ? 1 : wrappedLines(text, em, cell)) * LINE_PITCH * em;

  return { left: at.x - width / 2, right: at.x + width / 2, top: at.y - height / 2, bottom: at.y + height / 2 };
}

// venn.js's label for an area: its own, else a single set's name.
const labelOf = (area: VennArea): string => area.label || (area.sets.length === 1 ? (area.sets[0] ?? "") : "");

// The groups VennDiagram draws, without any area of a set sized zero.
function drawnAreas(areas: readonly VennArea[]): VennArea[] {
  const empty = new Set(areas.filter((area) => area.size === 0 && area.sets.length === 1).map((area) => area.sets[0]));

  return areas.filter((area) => !area.sets.some((set) => empty.has(set)));
}

interface Frame {
  width: number;
  height: number;
  scale: number;
}

function drawLabels(
  groups: VennArea[],
  frame: Frame,
): { circles: Map<string, Circle>; labels: AreaLabel[]; random: boolean } {
  if (!groups.length) {
    return { circles: new Map(), labels: [], random: false };
  }

  const solved = solve(groups, frame.width, frame.height, DIAGRAM_PADDING);
  const circles = new Map(
    Object.entries(solved.circles).map(([set, c]) => [set, { set, x: c.x, y: c.y, radius: c.radius }] as const),
  );
  const labels = groups.flatMap((area, group): AreaLabel[] => {
    const text = labelOf(area).trim() ? labelOf(area) : "";
    const at = solved.centres[String(area.sets)] as IPoint;
    const radius = (circles.get(area.sets[0] ?? "") as Circle).radius;

    return text ? [{ group, area, text, at, box: labelBox(text, at, 48 * frame.scale, radius || 50) }] : [];
  });

  return { circles, labels, random: solved.random };
}

interface Placement {
  texts: PlacedText[];
  debug: DebugOutline[];

  // How many of the text group's children are drawn so far.
  drawn: number;
}

type Laid = Solved & { areas: readonly VennArea[] };

interface Grid {
  key: string;
  centre: IPoint;
  inner: number;
  left: number;
  top: number;
  cols: number;
  cellWidth: number;
  cellHeight: number;
}

// Mermaid's renderTextNodes grid: the texts of one area share the square inside
// the largest circle around the area's text point, shifted below its label.
function gridOf(key: string, count: number, solved: Laid, scale: number): Grid | undefined {
  const area = solved.areas.findLast((item) => keyOf(item.sets) === key);
  const centre = area && solved.centres[String(area.sets)];

  if (!(area && centre)) {
    return;
  }

  const circles = area.sets.map((set) => solved.circles[set]).filter((c): c is ICircle => c !== undefined);
  const minimum = Math.min(...circles.map((c) => c.radius));
  const raw = Math.min(...circles.map((c) => c.radius - Math.hypot(centre.x - c.x, centre.y - c.y)));
  const clear = Number.isFinite(raw) ? Math.max(0, raw) : 0;
  const inner = clear === 0 && Number.isFinite(minimum) ? minimum * 0.6 : clear;
  const innerWidth = Math.max(80 * scale, inner * 2 * 0.95);
  const innerHeight = Math.max(60 * scale, inner * 2 * 0.95);
  const offset = (area.label ? Math.min(32 * scale, inner * 0.25) : 0) + (count <= 2 ? 30 * scale : 0);
  const cols = Math.max(1, Math.ceil(Math.sqrt(count)));
  const rows = Math.max(1, Math.ceil(count / cols));

  return {
    key,
    centre,
    inner,
    left: centre.x - innerWidth / 2,
    top: centre.y - innerHeight / 2 + offset,
    cols,
    cellWidth: innerWidth / cols,
    cellHeight: innerHeight / rows,
  };
}

// One area's texts, each centred in its cell, after the area's debug circle.
function placeArea(grid: Grid, nodes: VennText[], scale: number, out: Placement): void {
  const { centre, inner, left, top, cols, cellWidth, cellHeight } = grid;

  out.debug.push({ kind: "circle", x: centre.x, y: centre.y, radius: inner, width: 1.5 * scale, order: out.drawn++ });

  nodes.forEach((node, i) => {
    const cell = {
      left: left + cellWidth * (i % cols),
      right: left + cellWidth * ((i % cols) + 1),
      top: top + cellHeight * Math.floor(i / cols),
      bottom: top + cellHeight * (Math.floor(i / cols) + 1),
    };
    const at = { x: (cell.left + cell.right) / 2, y: (cell.top + cell.bottom) / 2 };
    const [width, height] = [cellWidth * 0.9, cellHeight * 0.9];
    const object = {
      left: at.x - width / 2,
      right: at.x + width / 2,
      top: at.y - height / 2,
      bottom: at.y + height / 2,
    };
    const text = node.label ?? node.id;

    out.debug.push({ kind: "cell", box: cell, width: scale, order: out.drawn++ });

    const order = out.drawn++;

    if (text.trim()) {
      out.texts.push({ node, key: grid.key, text, object, box: textBox(text, at, 40 * scale, width), order });
    }
  });
}

function placeTexts(
  areas: VennArea[],
  nodes: readonly VennText[],
  frame: Frame & { padding: number },
): Placement & { random: boolean } {
  const out: Placement = { texts: [], debug: [], drawn: 0 };

  if (!(nodes.length && areas.length)) {
    return { ...out, random: false };
  }

  const solved = { ...solve(areas, frame.width, frame.height, frame.padding), areas };
  const byArea = new Map<string, VennText[]>();

  for (const node of nodes) {
    const key = node.sets.join("|");

    byArea.set(key, [...(byArea.get(key) ?? []), node]);
  }

  for (const [key, grouped] of byArea) {
    const grid = gridOf(key, grouped.length, solved, frame.scale);

    if (grid) {
      placeArea(grid, grouped, frame.scale, out);
    }
  }

  return { ...out, random: solved.random };
}

// Everything the renderer places, from the parser's areas and texts.
export function vennScene(
  subsets: readonly VennArea[],
  nodes: readonly VennText[],
  config: VennConfig,
  titled: boolean,
): VennScene {
  const scale = config.width / 1600;
  const titleHeight = titled ? 48 * scale : 0;
  const frame = { width: config.width, height: config.height - titleHeight, scale };
  const areas = withPairs(subsets);
  const groups = drawnAreas(areas);
  const drawn = drawLabels(groups, frame);
  const placed = placeTexts(areas, nodes, { ...frame, padding: config.padding });

  return {
    scale,
    titleHeight,
    groups,
    circles: drawn.circles,
    labels: drawn.labels,
    texts: placed.texts,
    debug: config.useDebugLayout ? placed.debug : [],
    view: { left: 0, right: config.width, top: -titleHeight, bottom: config.height - titleHeight },
    random: drawn.random || placed.random,
  };
}

// The part of a box the svg shows, or null when none of it is shown.
export function clip(box: Box, view: Box): Box | null {
  const out = {
    left: Math.max(box.left, view.left),
    right: Math.min(box.right, view.right),
    top: Math.max(box.top, view.top),
    bottom: Math.min(box.bottom, view.bottom),
  };

  return out.left < out.right && out.top < out.bottom ? out : null;
}

// Points across a box every user unit, and along its edges.
export function* across(box: Box): Generator<IPoint> {
  const steps = (from: number, to: number) => [
    ...Array.from({ length: Math.floor(to - from) + 1 }, (_, i) => from + i),
    to,
  ];

  for (const x of steps(box.left, box.right)) {
    for (const y of steps(box.top, box.bottom)) {
      yield { x, y };
    }
  }
}
