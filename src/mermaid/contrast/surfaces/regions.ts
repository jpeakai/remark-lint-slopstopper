import { darken, isDark, lighten, transparentize } from "khroma";
import type { MermaidConfig } from "mermaid";
import { siteConfig } from "../../compat/api.ts";
import { getter, listGetter } from "../../compat/shapes.ts";
import type { VennDB } from "../../compat/types.ts";
import { getMermaidCore } from "../../parsing/engine.ts";
import type { StyleDirective } from "../../styling/types.ts";
import { alphaOf, compositeOver, withOpacity } from "../colors.ts";
import { isHandDrawn } from "../look.ts";
import type { AddSurface, SurfaceContext } from "../theme.ts";
import {
  across,
  type Box,
  type Circle,
  clip,
  type DebugOutline,
  keyOf,
  type VennArea,
  type VennConfig,
  type VennScene,
  type VennText,
  vennScene,
} from "./venn-geometry.ts";

// Venn text over the regions Mermaid 12.4.0 paints under it. Each circle is a
// translucent fill, each styled intersection an opaque one, and both are drawn
// in their area's group, so a region label sits under every group drawn after
// its own. Positioned text draws over every group. Each text is measured on
// every region its glyphs may reach; when venn.js may start from a random
// layout, on every region it could reach. Under the handDrawn look a circle is
// hatched in a pen Khroma makes 0.7 more transparent, whatever its
// fill-opacity, inside an opaque outline, and a styled intersection is
// cross-hatched in a pen 0.3 more transparent (SLOP-0051).

// An outline narrower than this is a line under the text, not a backdrop.
export const OUTLINE_BACKDROP = 4;

const OUTLINE_OPACITY = 0.95;
const FILL_OPACITY = 0.1;

type Style = Record<string, string>;

// One painted layer: what it paints, where, and when in the drawing order.
interface Layer {
  colour: string;
  order: number;
  what: string;
  covers: (x: number, y: number) => boolean;

  // The sets whose circles decide whether it covers a point, when the layout is random.
  needs?: readonly string[];
}

interface Text {
  name: string;
  colour: string | undefined;
  order: number;
  box: Box;
  line?: number | undefined;
}

interface Paint {
  ctx: SurfaceContext;
  scene: VennScene;
  styles: Map<string, Style>;
  lines: Map<string, number>;
}

// Mermaid's buildStyleByKey: later declarations for the same targets win.
function stylesOf(db: VennDB): Map<string, Style> {
  const styles = new Map<string, Style>();

  for (const entry of listGetter<{ targets: string[]; styles: Style }>(db, "getStyleData")) {
    const key = entry.targets.join("|");

    styles.set(key, { ...styles.get(key), ...entry.styles });
  }

  return styles;
}

const colour = (value: string, what: string): string => {
  try {
    alphaOf(value);
  } catch {
    throw new Error(`Venn style ${what}:${value} is not a CSS colour`);
  }

  return value;
};

const number = (value: string, what: string): number => {
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)(px)?$/.test(value)) {
    throw new Error(`Venn style ${what}:${value} is not a number`);
  }

  return Number.parseFloat(value);
};

// What the renderer places for a parsed diagram, under its merged
// configuration: Mermaid's defaults under the diagram's own.
export async function drawnScene(db: unknown, config: MermaidConfig): Promise<VennScene> {
  const venn: VennConfig = {
    ...(siteConfig(await getMermaidCore()).venn as VennConfig),
    ...(config.venn as Partial<VennConfig>),
  };

  return vennScene(
    listGetter<VennArea>(db, "getSubsetData"),
    listGetter<VennText>(db, "getTextData"),
    venn,
    Boolean(getter<string | undefined>(db, "getDiagramTitle")),
  );
}

const palette = (ctx: SurfaceContext): string[] =>
  [1, 2, 3, 4, 5, 6, 7, 8]
    .map((n) => ctx.vars[`venn${n}`] as string | undefined)
    .filter((c): c is string => Boolean(c));

// The base colour of each circle, by its place among the circles drawn.
function circleBases(paint: Paint): Map<VennArea, string> {
  const colours = palette(paint.ctx);
  const circles = paint.scene.groups.filter((area) => area.sets.length === 1);

  return new Map(
    circles.map((area, i) => {
      const own = paint.styles.get(keyOf(area.sets))?.fill;
      const base = own || colours[i % colours.length] || paint.ctx.vars.primaryColor;

      return [area, colour(String(base), "fill")];
    }),
  );
}

const inside = (circle: Circle) => (x: number, y: number) => Math.hypot(x - circle.x, y - circle.y) < circle.radius;

const ring = (x0: number, y0: number, radius: number, width: number) => (x: number, y: number) =>
  Math.abs(Math.hypot(x - x0, y - y0) - radius) <= width / 2;

function circleLayers(area: VennArea, group: number, base: string, paint: Paint): Layer[] {
  const set = area.sets[0] ?? "";
  const circle = paint.scene.circles.get(set) as Circle;
  const style = paint.styles.get(set) ?? {};

  const pens = isHandDrawn(paint.ctx.appearance);
  const opacity = style["fill-opacity"] === undefined ? FILL_OPACITY : number(style["fill-opacity"], "fill-opacity");
  const fill: Layer = {
    colour: pens ? transparentize(base, 0.7) : withOpacity(base, Math.min(1, Math.max(0, opacity))),
    order: 2 * group,
    what: set,
    covers: inside(circle),
    needs: [set],
  };
  const width = style["stroke-width"] ? number(style["stroke-width"], "stroke-width") : 5 * paint.scene.scale;

  if (width < OUTLINE_BACKDROP) {
    return [fill];
  }

  return [
    fill,
    {
      colour: withOpacity(colour(style.stroke || base, "stroke"), pens ? 1 : OUTLINE_OPACITY),
      order: 2 * group + 0.5,
      what: `the outline of ${set}`,
      covers: ring(circle.x, circle.y, circle.radius, width),
    },
  ];
}

function intersectionLayers(area: VennArea, group: number, paint: Paint): Layer[] {
  const fill = paint.styles.get(keyOf(area.sets))?.fill;

  if (!fill) {
    return [];
  }

  const covers = area.sets.map((set) => inside(paint.scene.circles.get(set) as Circle));

  return [
    {
      colour: isHandDrawn(paint.ctx.appearance) ? transparentize(colour(fill, "fill"), 0.3) : colour(fill, "fill"),
      order: 2 * group,
      what: keyOf(area.sets),
      covers: (x, y) => covers.every((test) => test(x, y)),
      needs: area.sets,
    },
  ];
}

function debugLayers(outline: DebugOutline, after: number): Layer[] {
  if (outline.width < OUTLINE_BACKDROP) {
    return [];
  }

  if (outline.kind === "circle") {
    return [
      {
        colour: "purple",
        order: after + outline.order,
        what: "a debug circle",
        covers: ring(outline.x, outline.y, outline.radius, outline.width),
      },
    ];
  }

  const { box, width } = outline;
  const half = width / 2;
  const near = (v: number, edge: number) => Math.abs(v - edge) <= half;
  const within = (v: number, from: number, to: number) => v >= from - half && v <= to + half;

  return [
    {
      colour: "teal",
      order: after + outline.order,
      what: "a debug cell",
      covers: (x, y) =>
        ((near(x, box.left) || near(x, box.right)) && within(y, box.top, box.bottom)) ||
        ((near(y, box.top) || near(y, box.bottom)) && within(x, box.left, box.right)),
    },
  ];
}

// Everything after the areas' groups: the positioned texts and their debug outlines.
const afterAreas = (scene: VennScene): number => 2 * scene.groups.length + 1;

// Every layer Mermaid paints, in drawing order.
function layersOf(paint: Paint, bases: Map<VennArea, string>): Layer[] {
  return [
    ...paint.scene.groups.flatMap((area, group) => {
      const base = bases.get(area);

      return base ? circleLayers(area, group, base, paint) : intersectionLayers(area, group, paint);
    }),
    ...paint.scene.debug.flatMap((outline) => debugLayers(outline, afterAreas(paint.scene))),
  ];
}

function labelColour(area: VennArea, bases: Map<VennArea, string>, paint: Paint): string | undefined {
  const own = paint.styles.get(keyOf(area.sets))?.color;
  const base = bases.get(area);

  if (own) {
    return colour(own, "color");
  }

  if (!base) {
    return paint.ctx.vars.vennSetTextColor ?? paint.ctx.vars.primaryTextColor ?? paint.ctx.vars.textColor;
  }

  // Mermaid 12.4.0 derives a circle's label from its fill with Khroma.
  return isDark(paint.ctx.vars.background || "#f4f4f4") ? lighten(base, 30) : darken(base, 30);
}

function textsOf(paint: Paint, bases: Map<VennArea, string>): Text[] {
  return [
    ...paint.scene.labels.map(({ group, area, box }) => ({
      name: `region ${keyOf(area.sets)}`,
      colour: labelColour(area, bases, paint),
      order: 2 * group + 1,
      box,
      line: paint.lines.get(keyOf(area.sets)),
    })),
    ...paint.scene.texts.map(({ node, key, text, box, order }) => {
      const own = paint.styles.get(node.id)?.color;

      return {
        name: `text ${text} on ${key}`,
        colour: own ? colour(own, "color") : paint.ctx.vars.vennSetTextColor,
        order: afterAreas(paint.scene) + order,
        box,
        line: paint.lines.get(node.id) ?? paint.lines.get(key),
      };
    }),
  ];
}

// The layers over each point a text's glyphs may reach.
function cellsUnder(box: Box, layers: Layer[], view: Box): Layer[][] {
  const shown = clip(box, view);
  const cells = new Map<string, Layer[]>();

  if (!shown) {
    return [];
  }

  for (const { x, y } of across(shown)) {
    const covering = layers.filter((layer) => layer.covers(x, y));

    cells.set(covering.map((layer) => layers.indexOf(layer)).join(","), covering);
  }

  return [...cells.values()];
}

// Every combination of circles a text could lie in, with every outline that
// could run under it, for a layout that is not reproducible.
function everyCell(layers: Layer[], sets: string[]): Layer[][] {
  const free = layers.filter((layer) => !layer.needs);
  const cells: Layer[][] = [];

  for (let mask = 0; mask < 2 ** sets.length; mask++) {
    const within = new Set(sets.filter((_, i) => mask & (1 << i)));

    for (let extra = 0; extra < 2 ** free.length; extra++) {
      const chosen = new Set(free.filter((_, i) => extra & (1 << i)));

      cells.push(
        layers.filter((layer) => (layer.needs ? layer.needs.every((set) => within.has(set)) : chosen.has(layer))),
      );
    }
  }

  return cells;
}

const describe = (cell: Layer[]): string => cell.map((layer) => layer.what).join(", ") || "the page";

function measure(text: Text, cells: Layer[][], page: string, add: AddSurface): void {
  for (const cell of cells) {
    const over = (base: string, layers: Layer[]) =>
      layers.reduce((under, layer) => compositeOver(layer.colour, under), base);
    const backdrop = over(
      page,
      cell.filter((layer) => layer.order < text.order),
    );
    const above = cell.filter((layer) => layer.order > text.order);
    const name = cells.length > 1 ? `${text.name} over ${describe(cell)}` : text.name;

    add(
      name,
      text.colour === undefined ? undefined : over(compositeOver(text.colour, backdrop), above),
      over(backdrop, above),
      text.line,
    );
  }
}

// The line of each style statement, by the targets it styles.
const linesOf = (directives: readonly StyleDirective[]): Map<string, number> =>
  new Map(directives.map((directive) => [directive.selector, directive.line]));

export async function vennSurfaces(ctx: SurfaceContext, add: AddSurface): Promise<void> {
  const db = ctx.db as VennDB;
  const scene = await drawnScene(db, ctx.config);
  const paint: Paint = { ctx, scene, styles: stylesOf(db), lines: linesOf(ctx.directives ?? []) };
  const bases = circleBases(paint);
  const layers = layersOf(paint, bases);

  for (const text of textsOf(paint, bases)) {
    const cells = scene.random
      ? everyCell(layers, [...scene.circles.keys()])
      : cellsUnder(text.box, layers, scene.view);

    measure(text, cells, ctx.page, add);
  }
}
