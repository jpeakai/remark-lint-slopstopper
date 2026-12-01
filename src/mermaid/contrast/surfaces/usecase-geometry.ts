import { type Face, inkOf, textWidth, wrappedLines } from "./text-extent.ts";

// Where Mermaid 12.4.0 draws a use case's label against its body, bounded
// rather than measured: text is no wider than textWidth allows, and a short
// SVG label no wider than its ink in the faces its font stack names. An HTML label
// is centred in its body, which Mermaid sizes from it, so its glyphs never
// leave the body's box. An SVG label starts at the body's centre and runs
// right, so a label wider than half the body runs past its edge. A business
// use case draws its SVG label measured at the root font size but in the
// smaller use case font, so it stays inside. Glyphs past a body land on its
// boundary for as far as Mermaid's layout keeps every other shape and the
// boundary's edge away; beyond that, on anything the layout may put there.

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

// A use case body and boxes its label's glyphs stay within, both about the
// body's centre. The body is an ellipse or a rectangle of these half extents,
// which are also its box's.
export interface BodyLabel {
  form: "ellipse" | "rect";
  rx: number;
  ry: number;
  glyphs: Box[];
}

export interface LabelSpec {
  label: string;
  shape: string;
  stereotype?: string | undefined;
  html: boolean;
  look: string;

  // The font size of the svg root, which an SVG label is measured and drawn
  // in, and of the use case font, which an HTML or business label is drawn in.
  rootSize: number;
  labelSize: number;

  // The usecase config's wrappingWidth and minNodeWidth.
  wrap: number;
  minWidth: number;

  // The faces an SVG label may be drawn in, when its font stack names them.
  faces?: Face[] | undefined;
}

// A use case ellipse pads its label by twice half its padding of 20. A
// rectangle pads it by 16 across and 12 down in the neo look, and otherwise
// by twice its padding of 10 across and that padding down.
const ELLIPSE_PADDING = 20;
const RECT_PADDING = { neo: [16, 12], otherwise: [20, 10] };

// The gap a business use case leaves between its stereotype and its label.
const BUSINESS_GAP = 2;

// SVG text lines are 1.1 ems apart, each at most 1.5 ems tall; HTML lines are
// 1.5 ems apart.
const SVG_PITCH = 1.1;
const SVG_LINE = 1.5;
const HTML_PITCH = 1.5;

// The widest a character is drawn, in ems, so a word Mermaid breaks to fit an
// SVG line leaves no more than this unused at each line's end.
const WIDEST = 1.2;

// An HTML label breaks at each <br>; an SVG label draws one as text, and
// breaks only where Mermaid folds a stereotype above it.
const segmentsOf = (text: string): string[] => text.split(/<br\s*\/?>|\n/i);
const svgSegmentsOf = (text: string): string[] => text.split("\n");

// How many lines an SVG label takes: it wraps at spaces, and breaks a word
// too wide for a line wherever it must.
function svgLines(segment: string, size: number, wrap: number): number {
  let lines = 0;
  const kept: string[] = [];

  for (const word of segment.split(/\s+/).filter(Boolean)) {
    if (textWidth(word, size) > wrap) {
      lines += Math.ceil(textWidth(word, size) / Math.max(1, wrap - WIDEST * size));
    } else {
      kept.push(word);
    }
  }

  return lines + (kept.length ? wrappedLines(kept.join(" "), size, wrap) : 0) || 1;
}

interface Block {
  width: number;
  height: number;
}

// An SVG label's lines are never wider than the wrapping width.
function svgBlock(text: string, size: number, wrap: number): Block {
  const segments = svgSegmentsOf(text);
  const lines = segments.reduce((sum, segment) => sum + svgLines(segment, size, wrap), 0);

  return {
    width: Math.max(...segments.map((segment) => Math.min(textWidth(segment, size), wrap))),
    height: ((lines - 1) * SVG_PITCH + SVG_LINE) * size,
  };
}

// An HTML label wraps at spaces only, so a word wider than the wrapping width
// widens it.
function htmlBlock(text: string, size: number, wrap: number): Block {
  const segments = segmentsOf(text);
  const lines = segments.reduce((sum, segment) => sum + wrappedLines(segment, size, wrap), 0);
  const width = (segment: string) => {
    const longest = Math.max(0, ...segment.split(/\s+/).map((word) => textWidth(word, size)));

    return Math.min(textWidth(segment, size), Math.max(wrap, longest));
  };

  return { width: Math.max(...segments.map(width)), height: lines * HTML_PITCH * size };
}

const centred = (width: number, height: number): Box => ({
  left: -width / 2,
  right: width / 2,
  top: -height / 2,
  bottom: height / 2,
});

// A business use case: its label and its stereotype are separate labels over
// one ellipse, the stereotype centred above the label, and the ellipse sized
// for both. Mermaid places an SVG label by its size in the root font, from its
// top left corner, then its class draws it in the use case font, which grows
// it from that corner only when the use case font is the larger. An SVG
// stereotype wraps at the wrapping width; an HTML one does not.
function businessLabel(spec: LabelSpec): BodyLabel {
  const size = spec.html ? spec.labelSize : spec.rootSize;
  const label = spec.html ? htmlBlock(spec.label, size, spec.wrap) : svgBlock(spec.label, size, spec.wrap);
  const stereotype = spec.stereotype
    ? svgBlock(
        `«${spec.stereotype}»`,
        Math.max(spec.rootSize, spec.labelSize),
        spec.html ? Number.POSITIVE_INFINITY : spec.wrap,
      )
    : { width: 0, height: 0 };
  const width = Math.max(label.width, spec.minWidth, stereotype.width);
  const height = label.height + stereotype.height + (spec.stereotype ? BUSINESS_GAP : 0);
  const scale = spec.html ? 1 : Math.max(1, spec.labelSize / spec.rootSize);

  // A short SVG label is placed by its box widened to the minimum width.
  const left = -Math.max(label.width, spec.minWidth) / 2;
  const drawn: Box = {
    left,
    right: Math.max(label.width / 2, left + label.width * scale),
    top: -height / 2,
    bottom: -height / 2 + height * scale,
  };
  const above: Box = {
    left: -stereotype.width / 2,
    right: stereotype.width / 2,
    top: -height / 2,
    bottom: -height / 2 + stereotype.height,
  };

  return {
    form: "ellipse",
    rx: width / 2 + ELLIPSE_PADDING,
    ry: height / 2 + ELLIPSE_PADDING,
    glyphs: spec.stereotype ? [drawn, above] : [drawn],
  };
}

// The ink of a short SVG label, one line no wider than the minimum width in
// any face its font stack may draw it in, so its body is the minimum width
// and only as tall as the face's line. Mermaid centres the line's box, the
// face's ascent and descent each rounded to a whole unit, on the body, and
// draws its baseline an em below the box's top. Each character's ink is
// bounded in every face, from the line's start, which kerning may pull it
// back towards, and the body by the smallest line any face draws.
function shortSvgLabel(spec: LabelSpec, faces: Face[]): BodyLabel | undefined {
  const size = spec.rootSize;
  const runs = faces.map((of) => ({ of, run: inkOf(spec.label, size, of) }));
  const fits = runs.every(({ run }) => run && run.advance <= Math.min(spec.wrap, spec.minWidth));

  if (spec.stereotype || !fits) {
    return;
  }

  const line = (of: Face) => ((of.ascent + of.descent) / 1000) * size;
  const glyphs = runs.flatMap(({ of, run }) =>
    (run?.ink ?? []).map((ink) => ({
      left: Math.min(0, ink.left),
      right: ink.right,
      top: size - (line(of) + 1) / 2 + ink.top,
      bottom: size - (line(of) - 1) / 2 + ink.bottom,
    })),
  );
  const half = Math.min(...faces.map(line)) / 2 - 0.5;

  if (spec.shape === "rect") {
    const [across, down] = spec.look === "neo" ? RECT_PADDING.neo : RECT_PADDING.otherwise;

    return { form: "rect", rx: spec.minWidth / 2 + across, ry: half + down, glyphs };
  }

  return { form: "ellipse", rx: spec.minWidth / 2 + ELLIPSE_PADDING, ry: half + ELLIPSE_PADDING, glyphs };
}

// The body and its label's glyph bound. An ellipse or rectangle folds its
// stereotype into the label as a first line.
export function bodyLabel(spec: LabelSpec): BodyLabel {
  if (spec.shape === "usecaseBusiness") {
    return businessLabel(spec);
  }

  const short = !spec.html && spec.faces ? shortSvgLabel(spec, spec.faces) : undefined;

  if (short) {
    return short;
  }

  const text = spec.stereotype ? `«${spec.stereotype}»\n${spec.label}` : spec.label;
  const block = spec.html ? htmlBlock(text, spec.labelSize, spec.wrap) : svgBlock(text, spec.rootSize, spec.wrap);
  const width = Math.max(block.width, spec.minWidth);
  const glyphs = centred(block.width, block.height);

  // An SVG label starts at the body's centre.
  if (!spec.html) {
    glyphs.left = 0;
    glyphs.right = block.width;
  }

  if (spec.shape === "rect") {
    const [across, down] = spec.look === "neo" ? RECT_PADDING.neo : RECT_PADDING.otherwise;

    return { form: "rect", rx: width / 2 + across, ry: block.height / 2 + down, glyphs: [glyphs] };
  }

  return {
    form: "ellipse",
    rx: width / 2 + ELLIPSE_PADDING,
    ry: block.height / 2 + ELLIPSE_PADDING,
    glyphs: [glyphs],
  };
}

// Whether a glyph may lie outside the body shrunk by an inset on every side,
// as the inner edge of a wide outline is.
export function leaves(body: BodyLabel, inset = 0): boolean {
  const rx = body.rx - inset;
  const ry = body.ry - inset;

  if (rx <= 0 || ry <= 0) {
    return true;
  }

  return body.glyphs.some(({ left, right, top, bottom }) => {
    const xs = [left, right];
    const ys = [top, bottom];

    if (body.form === "rect") {
      return xs.some((x) => Math.abs(x) > rx) || ys.some((y) => Math.abs(y) > ry);
    }

    return xs.some((x) => ys.some((y) => (x / rx) ** 2 + (y / ry) ** 2 > 1));
  });
}

// How far past its laid-out box a glyph may run, sideways. Mermaid lays a
// node out as wide as everything it draws, label included, centred on the
// body: a label that runs past one side of the body widens the box on both
// sides, so it runs past the box by half as far as past the body.
export function beyond(body: BodyLabel): number {
  const left = Math.min(-body.rx, ...body.glyphs.map((box) => box.left));
  const right = Math.max(body.rx, ...body.glyphs.map((box) => box.right));

  return Math.abs(left + right) / 2;
}

// Mermaid's layout insets a system boundary 24 units from the laid-out box of
// each shape inside it, and ranks and places shapes at least half its rank
// and node spacing apart. A glyph no further past its box than this lands
// only on what is behind the body.
const BOUNDARY_INSET = 24;

export const clearance = (spacings: number[]): number =>
  Math.min(BOUNDARY_INSET, ...spacings.map((spacing) => spacing / 2)) - 1;

export interface Link {
  start: string;
  end: string;
}

// The directions Mermaid's dagre layout ranks along. A boundary no edge
// crosses is laid out on its own, across its diagram's direction.
const across = (direction: string): string => (direction === "TB" ? "LR" : "TB");

function hasCycle(links: Link[]): boolean {
  const next = new Map<string, string[]>();

  for (const { start, end } of links) {
    next.set(start, [...(next.get(start) ?? []), end]);
  }

  const state = new Map<string, "open" | "done">();
  const visit = (id: string): boolean => {
    if (state.get(id) === "open") {
      return true;
    }

    if (state.get(id) === "done") {
      return false;
    }

    state.set(id, "open");

    const found = (next.get(id) ?? []).some(visit);

    state.set(id, "done");

    return found;
  };

  return [...next.keys()].some(visit);
}

function reachable(from: string, links: Link[], forward: boolean): Set<string> {
  const seen = new Set<string>();
  const queue = [from];

  while (queue.length) {
    const at = queue.pop() as string;

    for (const link of links) {
      const [here, there] = forward ? [link.start, link.end] : [link.end, link.start];

      if (here === at && !seen.has(there)) {
        seen.add(there);
        queue.push(there);
      }
    }
  }

  return seen;
}

// The shapes the layout places wholly before a node along the direction its
// SVG label runs, to its right: in a left-to-right layout every shape an edge
// path leads from to it is ranked, and so placed, left of it; right to left,
// every shape it leads to. Nothing is excluded when the layout ranks across
// the label's run, or when a cycle lets dagre reverse an edge.
export function placedBefore(id: string, parent: (id: string) => string | undefined, links: Link[], direction: string) {
  const boundary = parent(id);
  const loops = links.filter((link) => link.start !== link.end);
  const inside = (node: string) => parent(node) === boundary;
  const alone = boundary !== undefined && !loops.some((link) => inside(link.start) !== inside(link.end));
  const graph = alone ? loops.filter((link) => inside(link.start)) : loops;
  const rankdir = alone ? across(direction) : direction;

  if ((rankdir !== "LR" && rankdir !== "RL") || hasCycle(graph)) {
    return new Set<string>();
  }

  return reachable(id, graph, rankdir === "RL");
}
