import { siteConfig } from "../../compat/api.ts";
import { getter, list } from "../../compat/shapes.ts";
import type { UsecaseLayoutCluster, UsecaseLayoutEdge, UsecaseLayoutNode } from "../../compat/types.ts";
import { getMermaidCore } from "../../parsing/engine.ts";
import { inlinedPropertiesOf } from "../../styling/properties.ts";
import { compositeOver } from "../colors.ts";
import { authoredLabelColour, drawsHtml } from "../label-colour.ts";
import { cast, isHandDrawn, type Shadow, shaded, shadowOf, slotFill, slotPen } from "../look.ts";
import type { Connectors } from "../rendered.ts";
import type { AddSurface, SurfaceContext, TextSurface, ThemeVariables } from "../theme.ts";
import { type BodyLabel, beyond, bodyLabel, clearance, leaves, placedBefore } from "./usecase-geometry.ts";

// Use case diagrams, as Mermaid 12.4.0's usecase stylesheet paints them. Each
// role takes its own theme colour: actors and their labels, use case bodies,
// system boundaries, notes and JSON tables. A colour theme gives every
// boundary its palette slot. Its rotate scheme's body rule precedes the role
// rule of equal specificity, so use case bodies keep their role colour, and
// it only tints actor glyphs. Material's .nodeLabel and .edgeLabel rules
// repaint HTML label text, and its node fill reaches notes, JSON tables and
// actor glyphs; Mermaid's role rules outrank its fill on use case bodies and
// boundaries. Under the handDrawn look every shape is hatched in the pen
// rough.js is given, which the role and Material rules, written for rects and
// ellipses, never reach; only a colour theme's boundary rule restrokes a
// boundary's pen.
//
// A use case label is measured on every backdrop its glyphs may reach, as
// usecase-geometry.ts bounds them: its body, a wide outline it may cross, what
// lies behind the body, and, when it may run further past the body than the
// layout keeps other shapes away, every backdrop the layout may place there.

type Node = UsecaseLayoutNode | UsecaseLayoutCluster;

interface Sizes {
  wrap: number;
  minWidth: number;
  labelSize: number;
  spacings: number[];
}

interface Scene {
  ctx: SurfaceContext;
  nodes: Map<string, Node>;
  edges: UsecaseLayoutEdge[];
  direction: string;
  sizes: Sizes;
  shadow: Shadow | undefined;
}

const SUPPORTED = new Set(["fill", "color", "stroke", "stroke-width", "stroke-dasharray", "font-size", "font-weight"]);

// An outline this wide or wider is a backdrop text can be read against; a
// thinner one is a line.
const WIDE = 4;

function own(node: Node | UsecaseLayoutEdge): Record<string, string> {
  const styles = [...(node.cssCompiledStyles ?? []), ...((node as { cssStyles?: string[] }).cssStyles ?? [])];
  const result = inlinedPropertiesOf([...styles, ...((node as { style?: string[] }).style ?? [])], true);
  const unsupported = Object.keys(result).filter((key) => !SUPPORTED.has(key));

  if (unsupported.length) {
    throw new Error(`usecase ${node.id} has unsupported style properties ${unsupported.join(", ")}`);
  }

  return result;
}

function pixels(value: string | undefined, what: string): number | undefined {
  if (value === undefined) {
    return;
  }

  if (!/^\s*(\d+(\.\d+)?|\.\d+)\s*(px)?\s*$/.test(value)) {
    throw new Error(`usecase ${what} ${value} is not a length in pixels`);
  }

  return Number.parseFloat(value);
}

// The width of a shape's or edge's own outline, when it is wide enough to be a backdrop.
function wide(item: Node | UsecaseLayoutEdge): number {
  const width = pixels(own(item)["stroke-width"], `${item.id} stroke-width`) ?? 0;

  return width >= WIDE ? width : 0;
}

const role = (v: ThemeVariables) => ({
  actorText: v.actorTextColor ?? v.primaryTextColor,
  actorBkg: v.usecaseActorBkg ?? v.actorBkg ?? v.mainBkg,
  bkg: v.usecaseBkg ?? v.mainBkg,
  border: v.usecaseBorder ?? v.nodeBorder ?? v.primaryColor,
  boundaryBkg: v.usecaseBoundaryBkg ?? v.clusterBkg,
  boundaryBorder: v.usecaseBoundaryBorder ?? v.clusterBorder,
});

async function sceneOf(ctx: SurfaceContext): Promise<Scene> {
  const layout = getter<{ nodes: unknown; edges: unknown; direction?: string }>(ctx.db, "getData");
  const nodes = list<Node>(layout.nodes, "getData().nodes");
  const usecase = { ...siteConfig(await getMermaidCore()).usecase, ...ctx.config.usecase };
  const top = ctx.config as { nodeSpacing?: unknown; rankSpacing?: unknown };
  const spacings = [top.nodeSpacing, top.rankSpacing, usecase.nodeSpacing, usecase.rankSpacing].filter(
    (spacing): spacing is number => typeof spacing === "number",
  );

  return {
    ctx,
    nodes: new Map(nodes.map((node) => [node.id, node])),
    edges: list<UsecaseLayoutEdge>(layout.edges, "getData().edges"),
    direction: layout.direction ?? "LR",
    sizes: {
      wrap: usecase.wrappingWidth ?? 120,
      minWidth: usecase.minNodeWidth ?? 120,
      labelSize: usecase.usecaseFontSize ?? 12,
      spacings,
    },
    shadow: shadowOf(ctx.appearance, ctx.vars),
  };
}

const isBoundary = (node: Node): node is UsecaseLayoutCluster => node.shape === "usecaseSystemBoundary";

// A boundary's fill, or under the handDrawn look its pen.
function boundaryFill(node: Node, ctx: SurfaceContext): string {
  if (isHandDrawn(ctx.appearance)) {
    return slotPen(ctx.appearance, ctx.vars, node.colorIndex) ?? own(node).fill ?? ctx.vars.clusterBkg;
  }

  return own(node).fill ?? slotFill(ctx.appearance, ctx.vars, node.colorIndex) ?? role(ctx.vars).boundaryBkg;
}

// The fill of a system boundary, over the page.
function boundaryBackdrop(id: string | undefined, scene: Scene): string {
  const { ctx } = scene;
  const node = id ? scene.nodes.get(id) : undefined;

  return node ? shaded(boundaryFill(node, ctx), ctx.page, scene.shadow) : ctx.page;
}

// A use case body's fill, or under the handDrawn look its pen.
const bodyFill = (node: UsecaseLayoutNode, ctx: SurfaceContext): string =>
  own(node).fill ?? (isHandDrawn(ctx.appearance) ? ctx.vars.mainBkg : role(ctx.vars).bkg);

// A use case body: an ellipse, which the neo look draws without a shadow, or
// a rectangle, which casts one.
function bodyBackdrop(node: UsecaseLayoutNode, scene: Scene): string {
  const fill = bodyFill(node, scene.ctx);
  const behind = boundaryBackdrop(node.parentId, scene);

  return node.shape === "rect" ? shaded(fill, behind, scene.shadow) : compositeOver(fill, behind);
}

// A note's or JSON table's fill: its own, Material's node fill, else the theme's.
const boxFill = (node: UsecaseLayoutNode, fill: string, scene: Scene): string =>
  own(node).fill ?? (isHandDrawn(scene.ctx.appearance) ? undefined : scene.ctx.host?.nodeFill) ?? fill;

// A note or JSON table, on every shadowed layer the label sits on.
function boxBackdrop(node: UsecaseLayoutNode, fill: string, layers: number, scene: Scene): string {
  let backdrop = boundaryBackdrop(node.parentId, scene);

  for (let layer = 0; layer < layers; layer++) {
    backdrop = shaded(boxFill(node, fill, scene), backdrop, scene.shadow);
  }

  return backdrop;
}

// The SVG shadow a shape casts past its edge, onto what lies behind it.
const strip = (fill: string, behind: string, scene: Scene): string[] => {
  const shadow = cast(fill, behind, scene.shadow);

  return shadow ? [shadow] : [];
};

// An actor glyph's filled parts: Material's node fill, which reaches even the
// hollow variant; otherwise its own fill, its rotate palette slot or the role
// colour, and nothing for the hollow variant, whose parts keep fill="none".
function actorBackdrops(node: UsecaseLayoutNode, scene: Scene): string[] {
  const { ctx } = scene;
  const behind = boundaryBackdrop(node.parentId, scene);

  if (ctx.host && !isHandDrawn(ctx.appearance)) {
    return [compositeOver(ctx.host.nodeFill, behind)];
  }

  if (node.shape === "usecaseActorHollow") {
    return [];
  }

  const rotate = ctx.config.usecase?.colorScheme === "rotate";
  const slot = rotate ? slotFill(ctx.appearance, ctx.vars, (node as { colorIndex?: number }).colorIndex) : undefined;

  return [compositeOver(own(node).fill ?? slot ?? role(ctx.vars).actorBkg, behind)];
}

// A wide outline, painted over the fill inside it and what lies outside it.
function outlineBackdrops(node: Node, scene: Scene): string[] {
  const { ctx } = scene;

  if (!wide(node)) {
    return [];
  }

  if (isBoundary(node)) {
    const stroke =
      own(node).stroke ?? slotPen(ctx.appearance, ctx.vars, node.colorIndex) ?? role(ctx.vars).boundaryBorder;

    return [compositeOver(stroke, boundaryBackdrop(node.id, scene)), compositeOver(stroke, ctx.page)];
  }

  const stroke = own(node).stroke ?? role(ctx.vars).border;

  return [
    compositeOver(stroke, bodyBackdrop(node as UsecaseLayoutNode, scene)),
    compositeOver(stroke, boundaryBackdrop(node.parentId, scene)),
  ];
}

type NodeSurfaces = (node: UsecaseLayoutNode, scene: Scene, text: string | undefined, add: AddSurface) => void;

const label = (node: Node): string => String(node.label ?? node.id);

const actorSurface: NodeSurfaces = (node, scene, text, add) =>
  add(label(node), text ?? role(scene.ctx.vars).actorText, boundaryBackdrop(node.parentId, scene));

const noteSurface: NodeSurfaces = (node, scene, text, add) =>
  add(
    `note ${label(node)}`,
    text ?? scene.ctx.vars.noteTextColor,
    boxBackdrop(node, scene.ctx.vars.noteBkgColor, 1, scene),
  );

// A JSON table's title and rows sit on its cells, over its border box.
const tableSurfaces: NodeSurfaces = (node, scene, text, add) => {
  const { vars: v } = scene.ctx;
  const backdrop = boxBackdrop(node, v.mainBkg, 2, scene);

  add(label(node), text ?? v.primaryTextColor, backdrop);

  for (const row of node.jsonRows ?? []) {
    add(`${label(node)} ${row.accessibleKey}`, text ?? v.primaryTextColor, backdrop);
  }
};

// Where a use case's label is drawn against its body, from its text, its
// label form, the look, and the fonts and sizes Mermaid lays it out with.
function bodyGeometry(node: UsecaseLayoutNode, scene: Scene): BodyLabel {
  const { ctx, sizes } = scene;
  const size = pixels(own(node)["font-size"], `${node.id} font-size`);
  const root = pixels(String(ctx.vars.fontSize ?? "16px"), "fontSize") ?? 16;

  return bodyLabel({
    label: label(node),
    shape: node.shape,
    stereotype: node.stereotype,
    html: drawsHtml(ctx.config, "node"),
    look: ctx.appearance.look,
    rootSize: size ?? root,
    labelSize: size ?? sizes.labelSize,
    wrap: sizes.wrap,
    minWidth: sizes.minWidth,
  });
}

// What a boundary paints: its fill, its wide outline and its shadow on the page.
function boundaryBackdrops(node: Node, scene: Scene): string[] {
  const { ctx } = scene;

  return [
    boundaryBackdrop(node.id, scene),
    ...outlineBackdrops(node, scene),
    ...strip(boundaryFill(node, ctx), ctx.page, scene),
  ];
}

// What a note or JSON table paints: each layer of it, and its shadow.
function boxBackdrops(node: UsecaseLayoutNode, fill: string, layers: number, scene: Scene): string[] {
  const all = Array.from({ length: layers }, (_, layer) => boxBackdrop(node, fill, layer + 1, scene));

  return [...all, ...strip(boxFill(node, fill, scene), boundaryBackdrop(node.parentId, scene), scene)];
}

// What a use case body paints: its fill, its wide outline and a rectangle's shadow.
function bodyBackdrops(node: UsecaseLayoutNode, scene: Scene): string[] {
  const shadow =
    node.shape === "rect" ? strip(bodyFill(node, scene.ctx), boundaryBackdrop(node.parentId, scene), scene) : [];

  return [bodyBackdrop(node, scene), ...outlineBackdrops(node, scene), ...shadow];
}

function shapeBackdrops(node: Node, before: Set<string>, scene: Scene): string[] {
  const { vars: v } = scene.ctx;

  if (isBoundary(node)) {
    const members = [...scene.nodes.values()].filter((item) => item.parentId === node.id);

    return members.length && members.every((item) => before.has(item.id)) ? [] : boundaryBackdrops(node, scene);
  }

  const item = node as UsecaseLayoutNode;

  if (item.shape.startsWith("usecaseActor")) {
    return actorBackdrops(item, scene);
  }

  if (item.shape === "note") {
    return boxBackdrops(item, v.noteBkgColor, 1, scene);
  }

  if (item.shape === "usecaseJsonTable") {
    return boxBackdrops(item, v.mainBkg, 2, scene);
  }

  return bodyBackdrops(item, scene);
}

// Every backdrop the layout may place beside a use case: everything the
// diagram paints, but the shapes it places wholly before it along its label's
// run, the edges between them and a boundary holding only those.
function besideBackdrops(node: UsecaseLayoutNode, scene: Scene): string[] {
  const parentOf = (id: string) => scene.nodes.get(id)?.parentId;
  const before = placedBefore(node.id, parentOf, scene.edges, scene.direction);
  const passed = (id: string) => before.has(id) || id === node.id;
  const backdrops = [scene.ctx.page];

  for (const other of scene.nodes.values()) {
    if (other.id !== node.id && !before.has(other.id)) {
      backdrops.push(...shapeBackdrops(other, before, scene));
    }
  }

  for (const edge of scene.edges) {
    const between = passed(edge.start) && passed(edge.end) && (before.has(edge.start) || before.has(edge.end));

    if (!between) {
      backdrops.push(...edgeBackdrops(edge, scene));
    }
  }

  return backdrops;
}

// Each backdrop a use case's label may reach.
function labelBackdrops(node: UsecaseLayoutNode, scene: Scene): string[] {
  const body = bodyGeometry(node, scene);
  const backdrops = [bodyBackdrop(node, scene)];
  const outline = wide(node);
  const boundary = node.parentId ? scene.nodes.get(node.parentId) : undefined;

  if (outline && leaves(body, outline / 2)) {
    backdrops.push(...outlineBackdrops(node, scene));
  }

  if (leaves(body)) {
    const behind = boundaryBackdrop(node.parentId, scene);
    const shadow = node.shape === "rect" ? strip(bodyFill(node, scene.ctx), behind, scene) : [];

    backdrops.push(behind, ...shadow);
  }

  if (beyond(body) > clearance(scene.sizes.spacings) - (boundary ? wide(boundary) / 2 : 0)) {
    backdrops.push(...besideBackdrops(node, scene));
  }

  return [...new Set(backdrops)];
}

// A use case's label takes the theme's text colour from its .nodeLabel or
// .usecase-label rule; an SVG label of an ellipse or rectangle has neither
// class and inherits the svg root's textColor fill. Its stereotype keeps the
// theme's text colour, which its own rule sets on the span folded into the
// label. A business use case draws the stereotype as a label of its own,
// which takes the label's colour.
const bodySurfaces: NodeSurfaces = (node, scene, text, add) => {
  const { vars: v } = scene.ctx;
  const stereotype = node.shape === "usecaseBusiness" ? text : undefined;
  const plain = !drawsHtml(scene.ctx.config, "node") && node.shape !== "usecaseBusiness";
  const colour = text ?? (plain ? v.textColor : v.primaryTextColor);

  for (const backdrop of labelBackdrops(node, scene)) {
    add(label(node), colour, backdrop);

    if (node.stereotype) {
      add(`${label(node)} stereotype`, stereotype ?? v.primaryTextColor, backdrop);
    }
  }
};

function surfacesFor(shape: string): NodeSurfaces {
  if (shape.startsWith("usecaseActor")) {
    return actorSurface;
  }

  return shape === "note" ? noteSurface : shape === "usecaseJsonTable" ? tableSurfaces : bodySurfaces;
}

function nodeSurfaces(node: Node, scene: Scene, add: AddSurface): void {
  const { vars: v, host } = scene.ctx;

  // Material's .nodeLabel rule repaints an HTML label over its authored
  // colour; an SVG label keeps it.
  const boundary = isBoundary(node);
  const html = drawsHtml(scene.ctx.config, boundary ? "container" : "node");
  const text = authoredLabelColour(own(node).color, html, host) ?? host?.text;

  if (boundary) {
    add(label(node), text ?? v.titleColor ?? v.primaryTextColor, boundaryBackdrop(node.id, scene));

    return;
  }

  const item = node as UsecaseLayoutNode;

  surfacesFor(item.shape)(item, scene, text, add);
}

// An edge label's box, over each backdrop the edge crosses and over the line
// that runs through it. An HTML label's .labelBkg box and its paragraph are
// both painted with edgeLabelBackground; SVG text sits on one background rect
// of it. Material fills an HTML label's box with its canvas, and its
// .edgeLabel .label rect rule clears an SVG label's, so SVG text sits straight
// on the edge's backdrops and its line.
function labelBoxBackdrops(edge: UsecaseLayoutEdge, scene: Scene): string[] {
  const { ctx } = scene;
  const html = drawsHtml(ctx.config, "edge");

  if (ctx.host && html) {
    return [ctx.host.canvas];
  }

  const line = edgeStroke(edge, ctx);
  const layers = ctx.host ? 0 : html ? 2 : 1;

  return crossed(edge, scene).flatMap((under) =>
    [under, compositeOver(line, under)].map((behind) => boxed(ctx.vars.edgeLabelBackground, behind, layers)),
  );
}

// A backdrop under this many layers of a fill.
function boxed(fill: string, behind: string, layers: number): string {
  let backdrop = behind;

  for (let layer = 0; layer < layers; layer++) {
    backdrop = compositeOver(fill, backdrop);
  }

  return backdrop;
}

// What an edge paints that text beside it may sit on: its label's box, and
// its line when that is wide.
function edgeBackdrops(edge: UsecaseLayoutEdge, scene: Scene): string[] {
  const under = crossed(edge, scene);
  const line = wide(edge) ? under.map((behind) => compositeOver(edgeStroke(edge, scene.ctx), behind)) : [];

  return [...(edge.label ? labelBoxBackdrops(edge, scene) : []), ...line];
}

// An edge label takes the theme's text colour from the .edgeLabel rule, never
// its edge's own styles, which Mermaid sets on the line alone. Material's
// .edgeLabel p rule colours HTML text with its edge colour, and its
// text:not([class]):last-child rule fills SVG text with its label colour.
function edgeSurfaces(edge: UsecaseLayoutEdge, scene: Scene, add: AddSurface): void {
  const { ctx } = scene;
  const { vars: v, host } = ctx;

  if (!edge.label) {
    return;
  }

  const html = drawsHtml(ctx.config, "edge");
  const colour = host ? (html ? host.edge : host.text) : v.primaryTextColor;

  for (const backdrop of new Set(labelBoxBackdrops(edge, scene))) {
    add(`edge ${edge.label}`, colour, backdrop);
  }
}

// An edge runs over the page and over the boundary of each end it leaves.
function crossed(edge: UsecaseLayoutEdge, scene: Scene): string[] {
  const parents = [edge.start, edge.end].map((id) => scene.nodes.get(id)?.parentId);

  return [...new Set([scene.ctx.page, ...parents.map((id) => boundaryBackdrop(id, scene))])];
}

const RELATION_LINES: Record<string, string> = {
  include: "usecaseIncludeLine",
  extend: "usecaseExtendLine",
};

// A handDrawn edge also carries the transition class, which Material's edge
// rule strokes, after the role rules, in its edge colour.
function edgeStroke(edge: UsecaseLayoutEdge, ctx: SurfaceContext): string {
  const { vars: v } = ctx;
  const host = isHandDrawn(ctx.appearance) ? ctx.host?.edge : undefined;

  return own(edge).stroke ?? host ?? v[RELATION_LINES[edge.relationshipType] ?? "lineColor"] ?? v.lineColor;
}

export async function usecaseSurfaces(ctx: SurfaceContext, add: AddSurface): Promise<void> {
  const scene = await sceneOf(ctx);

  for (const node of scene.nodes.values()) {
    nodeSurfaces(node, scene, add);
  }

  for (const edge of scene.edges) {
    edgeSurfaces(edge, scene, add);
  }
}

// Each relationship's line takes its role colour; a point, circle or cross
// head takes lineColor and Material's marker rule, and a generalization head
// is hollow, its outline in lineColor.
export async function usecaseConnectors(ctx: SurfaceContext): Promise<Connectors> {
  const scene = await sceneOf(ctx);
  const surfaces: TextSurface[] = [];

  for (const edge of scene.edges) {
    const name = `usecase relationship ${edge.start} → ${edge.end}`;

    for (const background of crossed(edge, scene)) {
      surfaces.push({ name: `${name} line`, foreground: edgeStroke(edge, ctx), background });
    }

    if (edge.arrowTypeEnd !== "none" || edge.arrowTypeStart !== "none") {
      surfaces.push({
        name: `${name} arrowhead`,
        foreground: own(edge).stroke ?? ctx.host?.edge ?? ctx.vars.lineColor,
        background: ctx.page,
      });
    }
  }

  return { surfaces, unsupported: [] };
}
