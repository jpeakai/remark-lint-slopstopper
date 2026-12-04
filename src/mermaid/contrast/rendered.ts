import Color from "colorjs.io";
import type { MermaidConfig } from "mermaid";
import type { Appearance } from "../compat/api.ts";
import type { LayoutEdge as Edge, LayoutData, LayoutNode as Node } from "../compat/types.ts";
import { inlinedPropertiesOf } from "../styling/properties.ts";
import type { StyleDirective } from "../styling/types.ts";
import { alphaOf, compositeOver, withOpacity } from "./colors.ts";
import { authoredLabelColour, drawsHtml, type LabelRole } from "./label-colour.ts";
import { laneOrder } from "./lane-order.ts";
import {
  erColourLabelBox,
  erLabelBox,
  isHandDrawn,
  isReduxTheme,
  type Shadow,
  shaded,
  shadowOf,
  slotFill,
  slotPen,
} from "./look.ts";
import { drawsLabel, glyphColour, labelBackdrop } from "./node-shapes.ts";
import type { TextSurface, ThemeVariables } from "./theme.ts";
import type { HostColours } from "./viewer.ts";

type RenderNode = Node & { styles?: string[]; attributes?: readonly unknown[]; colorIndex?: number };
interface PaintContext {
  kind: string;

  // The declared diagram type, where a variant such as swimlane paints
  // differently from the family it is analysed as.
  type?: string | undefined;
  data: LayoutData;
  vars: ThemeVariables;

  // The theme and look this mode renders with.
  appearance: Appearance;
  page: string;
  config: MermaidConfig;
  directives: StyleDirective[];

  // Material for MkDocs colours, when its CSS restyles this family. Its rules
  // beat theme variables but lose to authored inline styles.
  host?: HostColours | undefined;

  // GitHub's viewer colours the text of a linked node with its accent. The
  // rule is !important, so only an authored colour, which Mermaid also marks
  // !important inline, beats it.
  link?: string | undefined;
}

const SUPPORTED_PROPERTIES = new Set([
  "fill",
  "color",
  "stroke",
  "stroke-width",
  "stroke-dasharray",
  "font-size",
  "font-weight",
  "rx",
  "ry",
]);
const isContainer = (node: RenderNode): boolean => node.isGroup && node.shape !== "noteGroup";

// A swimlane lane: a top-level container. Mermaid 12.4.0 draws a container
// nested in a lane as a flowchart subgraph box.
const isLane = (node: RenderNode, ctx: PaintContext): boolean =>
  ctx.type === "swimlane" && isContainer(node) && !node.parentId;

// A class or state note. A flowchart draws the note shape as an ordinary node,
// whose fill and text follow the node rules.
const isNote = (node: RenderNode, ctx: PaintContext): boolean => node.shape === "note" && ctx.kind !== "flowchart";

// The composite shape, placed as a flowchart node, never reads the node's
// style statements; only its classes reach it, through their stylesheet rules.
const classesOnly = (node: RenderNode): boolean => node.shape === "composite" && !node.isGroup;

// Every family here but class diagrams appends !important to the styles it
// inlines on a node, its label and an edge label.
const appendsImportant = (ctx: PaintContext): boolean => ctx.kind !== "classDiagram";

// A class note takes no style statement; the styles Mermaid sets on it are
// its theme's, which defaultFill and defaultText resolve in each mode.
const unstyled = (node: RenderNode, ctx: PaintContext): boolean =>
  classesOnly(node) || (isNote(node, ctx) && ctx.kind === "classDiagram");

function properties(node: RenderNode, ctx: PaintContext): Record<string, string> {
  const authored = unstyled(node, ctx) ? [] : [...(node.styles ?? []), ...(node.cssStyles ?? [])];
  const result = inlinedPropertiesOf([...(node.cssCompiledStyles ?? []), ...authored], appendsImportant(ctx));
  const unsupported = Object.keys(result).filter((key) => !SUPPORTED_PROPERTIES.has(key));

  if (unsupported.length) {
    throw new Error(`${node.id} has unsupported style properties ${unsupported.join(", ")}`);
  }

  return result;
}

// Material's .node, .cluster and .statediagram-cluster rules, measured on
// Mermaid 12.4.0: class notes keep the theme, state notes take the node fill,
// and a composite state's inner box shows the label background.
function hostFill(node: RenderNode, ctx: PaintContext): string | undefined {
  const { host } = ctx;

  if (!host || (isNote(node, ctx) && ctx.kind === "classDiagram")) {
    return;
  }

  if (!isContainer(node)) {
    return host.nodeFill;
  }

  return ctx.kind === "stateDiagram" ? host.canvas : host.clusterFill;
}

function defaultFill(node: RenderNode, ctx: PaintContext): string {
  if (node.shape === "noteGroup") {
    return "transparent";
  }

  if (isHandDrawn(ctx.appearance)) {
    return handDrawnPen(node, ctx);
  }

  const slot = paletteFill(node, ctx);

  if (slot) {
    return slot;
  }

  const hosted = hostFill(node, ctx);

  if (hosted) {
    return hosted;
  }

  if (isNote(node, ctx)) {
    return ctx.vars.noteBkgColor;
  }

  if (isContainer(node)) {
    return containerFill(node, ctx);
  }

  return ctx.kind === "stateDiagram" ? ctx.vars.stateBkg : ctx.vars.mainBkg;
}

function containerFill(node: RenderNode, ctx: PaintContext): string {
  // An agentflow flow container is outlined, not filled.
  if (ctx.type === "agentflow") {
    return "transparent";
  }

  if (ctx.kind !== "stateDiagram") {
    return ctx.vars.clusterBkg;
  }

  if (node.cssClasses?.includes("statediagram-cluster-alt")) {
    return ctx.vars.altBackground ?? "#efefef";
  }

  return ctx.vars.compositeBackground;
}

// The pen a handDrawn shape hatches its fill with, from Mermaid 12.4.0's
// shapes and clusters: a node's is mainBkg and a note's noteBkgColor. A
// flowchart container's is clusterBkg until a colour theme's palette rule
// strokes its paths in the slot's border colour. A swimlane lane hatches its
// body with no pen of its own, which a colour theme's palette rule strokes in
// the slot's fill, and an agentflow flow nothing, so what is behind shows
// through. A composite state's body is a solid box, as in the classic look.
function handDrawnPen(node: RenderNode, ctx: PaintContext): string {
  if (isNote(node, ctx)) {
    return ctx.vars.noteBkgColor;
  }

  if (!isContainer(node)) {
    return ctx.vars.mainBkg;
  }

  if (isLane(node, ctx)) {
    return slotFill(ctx.appearance, ctx.vars, node.colorIndex) ?? "transparent";
  }

  if (ctx.type === "agentflow") {
    return "transparent";
  }

  if (ctx.kind === "stateDiagram") {
    return containerFill(node, ctx);
  }

  return slotPen(ctx.appearance, ctx.vars, node.colorIndex) ?? ctx.vars.clusterBkg;
}

// A node's fill, authored or its default. A handDrawn note shape hatches in
// noteBkgColor whatever its style, which Mermaid 12.4.0 applies to classic
// notes only. A handDrawn lane's body is never filled; an authored fill
// reaches only its title strip.
function nodeFill(node: RenderNode, ctx: PaintContext, own: Record<string, string>): string {
  if (node.shape === "note" && isHandDrawn(ctx.appearance)) {
    return ctx.vars.noteBkgColor;
  }

  if (isLane(node, ctx) && isHandDrawn(ctx.appearance)) {
    return defaultFill(node, ctx);
  }

  return own.fill ?? defaultFill(node, ctx);
}

// A handDrawn lane's title strip is hatched in clusterBkg, or in a colour
// theme with a fill palette, the slot's fill, by a rule that strokes the
// strip's first path. An authored fill restrokes it inline.
function lanePen(node: RenderNode, ctx: PaintContext, own: Record<string, string>): string {
  return own.fill ?? slotFill(ctx.appearance, ctx.vars, node.colorIndex) ?? ctx.vars.clusterBkg;
}

// A swimlane draws each edge label as a Label Node, Mermaid 12.4.0's
// labelRect shape, placed in a lane on the edge's route.
const labelNodes = (ctx: PaintContext): boolean => ctx.type === "swimlane";

// HTML labels inherit `color`; SVG text ignores it. A swimlane's Label Node
// reads the node setting.
const htmlLabels = (ctx: PaintContext): boolean => drawsHtml(ctx.config, labelNodes(ctx) ? "node" : "edge");

function labelRole(node: RenderNode, ctx: PaintContext): LabelRole {
  if (!isContainer(node)) {
    return "node";
  }

  return isLane(node, ctx) ? "lane" : "container";
}

const linkText = (node: RenderNode, ctx: PaintContext, html: boolean): string | undefined =>
  node.link && html ? ctx.link : undefined;

// The colour a style statement or class gives a label. A container drawn as
// SVG text takes a class's colour through its stylesheet rule, but Mermaid
// never applies a style statement's colour to it.
function authoredText(node: RenderNode, own: Record<string, string>, html: boolean): string | undefined {
  return isContainer(node) && !html ? inlinedPropertiesOf(node.cssCompiledStyles ?? [], true).color : own.color;
}

// Material's label colour reaches every node, note and container label.
function defaultText(node: RenderNode, ctx: PaintContext, html: boolean): string {
  if (ctx.host) {
    return ctx.host.text;
  }

  return html ? themeText(node, ctx) : svgThemeText(node, ctx);
}

// Drawn as SVG text, a state label and an ER entity take the diagram's
// textColor and a class note its classText, from the rules that fill
// unclassed text. An ER entity's nodeTextColor reaches only HTML labels.
function svgThemeText(node: RenderNode, ctx: PaintContext): string {
  if (ctx.kind === "stateDiagram" || (ctx.kind === "erDiagram" && !isContainer(node))) {
    return ctx.vars.textColor;
  }

  return isNote(node, ctx) ? ctx.vars.classText : themeText(node, ctx);
}

function themeText(node: RenderNode, ctx: PaintContext): string {
  if (isNote(node, ctx)) {
    return ctx.vars.noteTextColor;
  }

  if (isContainer(node)) {
    return ctx.kind === "stateDiagram" ? ctx.vars.stateLabelColor : ctx.vars.titleColor;
  }

  const byKind: Record<string, string> = {
    classDiagram: "classText",
    stateDiagram: "stateLabelColor",
  };

  return ctx.vars[byKind[ctx.kind] ?? "nodeTextColor"] ?? ctx.vars.textColor;
}

function directiveLine(node: RenderNode, directives: StyleDirective[]): number {
  const own = directives.find((item) => item.kind === "style" && item.selector === node.id);

  if (own) {
    return own.line;
  }

  const classes = new Set(node.cssClasses?.split(/\s+/));

  return directives.find((item) => classes.has(item.selector))?.line ?? 1;
}

// A linked node is wrapped in an anchor that takes its data-look, so the
// look's palette and shadow rules, which need it on the node, miss it.
const looked = (node: RenderNode): boolean => !node.link;

// A colour theme's palette rule outranks Material's and the theme's fills, and
// loses only to an authored inline style. Flowchart nodes and swimlane lanes'
// nodes carry no slot; flowchart containers, classes, states and entities do.
// A composite state takes its slot on the title strip behind its label, and
// only a concurrency region's body is tinted.
function paletteFill(node: RenderNode, ctx: PaintContext): string | undefined {
  if (ctx.kind === "stateDiagram" && isContainer(node) && node.shape !== "divider") {
    return;
  }

  const slot = ctx.type === "agentflow" && !isContainer(node) ? agentflowKindSlot(node) : node.colorIndex;

  return looked(node) ? slotFill(ctx.appearance, ctx.vars, slot) : undefined;
}

// An agentflow node takes the palette slot of its kind, which Mermaid marks
// with an af-kind class, from Mermaid 12.4.0's agentflow/colorSlots.ts.
const AGENTFLOW_KIND_SLOTS: Readonly<Record<string, number>> = {
  tool: 0,
  task: 1,
  decision: 2,
  input: 3,
  refdoc: 4,
  connector: 5,
  action: 6,
};

function agentflowKindSlot(node: RenderNode): number | undefined {
  const kind = node.cssClasses?.match(/(?:^|\s)af-kind-(\w+)/)?.[1];

  return kind === undefined ? undefined : AGENTFLOW_KIND_SLOTS[kind];
}

// Shapes whose neo outline is drawn without the drop shadow, from Mermaid
// 12.4.0's shape library: their filled paths carry no filtered class.
const UNSHADOWED_SHAPES = new Set([
  "folder",
  "directory",
  "bucket",
  "bang",
  "cloud",
  "fork",
  "join",
  "forkJoin",
  "brace",
  "brace-l",
  "comment",
  "brace-r",
  "braces",
  "f-circ",
  "junction",
  "filled-circle",
  "flag",
  "paper-tape",
]);

// The neo drop shadow a node or container casts under its own fill. Swimlane
// lanes switch it off, and a composite state's body is an unshadowed inner
// box over its shadowed outline.
function shadowUnder(node: RenderNode, ctx: PaintContext): Shadow | undefined {
  const unshadowedContainer = isLane(node, ctx) || (isContainer(node) && ctx.kind === "stateDiagram");

  if (!looked(node) || UNSHADOWED_SHAPES.has(node.shape ?? "") || unshadowedContainer) {
    return;
  }

  return shadowOf(ctx.appearance, ctx.vars);
}

function backdropReader(ctx: PaintContext, nodes: Map<string, RenderNode>) {
  return function background(id?: string, seen = new Set<string>()): string {
    const node = id ? nodes.get(id) : undefined;

    if (!node) {
      return ctx.page;
    }

    if (seen.has(node.id)) {
      throw new Error("cyclic Mermaid container containment");
    }

    seen.add(node.id);

    const own = properties(node, ctx);
    const fill =
      isEntityBox(node, ctx) && !isHandDrawn(ctx.appearance) ? entityFill(node, ctx, own) : nodeFill(node, ctx, own);

    return shaded(fill, underlay(node, ctx, background(node.parentId, seen)), shadowUnder(node, ctx));
  };
}

// Mermaid 12.4.0 draws a handDrawn entity over a classic copy of itself in
// the theme's background. A redux theme fills it inline; otherwise Material's
// node rule refills the copy of an entity with attributes, measured in
// Chromium, while an entity without any keeps the theme's background.
function underlay(node: RenderNode, ctx: PaintContext, behind: string): string {
  if (ctx.kind !== "erDiagram" || isContainer(node) || !isHandDrawn(ctx.appearance)) {
    return behind;
  }

  const hosted = isReduxTheme(ctx.appearance) || !node.attributes?.length ? undefined : ctx.host?.nodeFill;
  const solid = hosted ?? ctx.vars.background;

  return compositeOver(solid, behind);
}

// The colour under a node's label. A flowchart shape may fill more than one
// layer under it or set it off its fill, and a composite state's label sits
// on its title strip.
function labelBackground(
  node: RenderNode,
  ctx: PaintContext,
  own: Record<string, string>,
  background: (id?: string) => string,
): string {
  if (isLane(node, ctx) && isHandDrawn(ctx.appearance)) {
    return compositeOver(lanePen(node, ctx, own), background(node.parentId));
  }

  if (ctx.kind === "flowchart" && !isContainer(node)) {
    const fill = nodeFill(node, ctx, own);

    return labelBackdrop(node.shape, fill, background(node.parentId), shadowUnder(node, ctx));
  }

  if (ctx.kind !== "stateDiagram" || !isContainer(node)) {
    return background(node.id);
  }

  return stateStrip(node, ctx, own, background);
}

// A composite state's title strip. Mermaid gives a styled or classed
// composite no palette slot, and its neo rule, which outranks Material's,
// fills an unslotted strip with mainBkg. Material's rule fills a rect, which a
// handDrawn title strip is not.
function stateStrip(
  node: RenderNode,
  ctx: PaintContext,
  own: Record<string, string>,
  background: (id?: string) => string,
): string {
  const neo = looked(node) && ctx.appearance.look === "neo";
  const host = isHandDrawn(ctx.appearance) ? undefined : ctx.host?.nodeFill;
  const strip =
    own.fill ??
    (looked(node) ? slotFill(ctx.appearance, ctx.vars, node.colorIndex) : undefined) ??
    (neo ? ctx.vars.mainBkg : undefined) ??
    host ??
    ctx.vars.compositeTitleBackground;

  return shaded(strip, background(node.parentId), looked(node) ? shadowOf(ctx.appearance, ctx.vars) : undefined);
}

function nodeSurfaces(node: RenderNode, ctx: PaintContext, background: (id?: string) => string): TextSurface[] {
  // The Default Lane has no title.
  if (node.shape === "noteGroup" || node.id === DEFAULT_LANE || (ctx.kind === "flowchart" && !drawsLabel(node.shape))) {
    return [];
  }

  const own = properties(node, ctx);
  const html = drawsHtml(ctx.config, labelRole(node, ctx));
  const authored = authoredLabelColour(authoredText(node, own, html), html, ctx.host);
  const foreground = authored ?? linkText(node, ctx, html) ?? defaultText(node, ctx, html);
  const bg = labelBackground(node, ctx, own, background);
  const result: TextSurface[] = [
    {
      name: isNote(node, ctx) ? `note ${node.id}` : node.id,
      foreground,
      background: bg,
      line: directiveLine(node, ctx.directives),
    },
  ];

  const glyph = ctx.kind === "flowchart" ? glyphColour(node.shape, ctx.vars) : undefined;

  if (glyph) {
    result.push({ name: `${node.id} glyph`, foreground: glyph, background: bg, line: result[0]?.line });
  }

  result.push(...buriedTitle(node, ctx, result[0] as TextSurface));

  if (ctx.kind !== "erDiagram" || !node.attributes?.length) {
    return result;
  }

  return [...result, ...erRows(node, ctx, own, { foreground, background: bg })];
}

// Mermaid 12.4.0's swimlane layout fits a box nested in a lane to its children
// with no room for its title, which it draws first, so the title may lie
// beneath any of them, seen through its fill and the neo shadow under it.
function buriedTitle(node: RenderNode, ctx: PaintContext, title: TextSurface): TextSurface[] {
  if (ctx.type !== "swimlane" || !isContainer(node) || isLane(node, ctx)) {
    return [];
  }

  const children = ctx.data.nodes.filter((child) => child.parentId === node.id) as RenderNode[];

  return children.map((child) => {
    const fill = nodeFill(child, ctx, properties(child, ctx));
    const shadow = shadowUnder(child, ctx);

    return {
      ...title,
      name: `${node.id} beneath ${child.id}`,
      foreground: shaded(fill, compositeOver(title.foreground, title.background), shadow),
      background: shaded(fill, title.background, shadow),
    };
  });
}

// An entity with attributes is Mermaid 12.4.0's erBox: an outer box, then a
// rect per row over it, each drawn by rough.js as a fill path whose colour is
// a presentation attribute. Once an authored style sets any shape property,
// a redux theme writes every authored style inline, with !important, on
// every path of the entity; any other theme writes only the stroke
// properties on every path and the whole style on the even rows. Inline
// fills beat every rule; the palette rule, then Material's .node path rule,
// beat the attributes.
const isEntityBox = (node: RenderNode, ctx: PaintContext): boolean =>
  ctx.kind === "erDiagram" && !isContainer(node) && Boolean(node.attributes?.length);

// The box's fill attribute is the authored fill, else mainBkg.
function entityFill(node: RenderNode, ctx: PaintContext, own: Record<string, string>): string {
  const inline = isReduxTheme(ctx.appearance) ? own.fill : undefined;

  return inline ?? paletteFill(node, ctx) ?? ctx.host?.nodeFill ?? own.fill ?? ctx.vars.mainBkg;
}

// A row's fill attribute is the theme's rowOdd or rowEven. A theme that sets
// neither, as the redux themes do, draws no row fill, so the row shows the box.
function rowFill(node: RenderNode, ctx: PaintContext, own: Record<string, string>, even: boolean): string {
  const themed = ctx.vars[even ? "rowEven" : "rowOdd"];

  if (themed === undefined) {
    return "transparent";
  }

  const inline = even || isReduxTheme(ctx.appearance) ? own.fill : undefined;

  return inline ?? paletteFill(node, ctx) ?? ctx.host?.nodeFill ?? themed;
}

// The first row is odd; an entity of one attribute has no even row.
function erRows(
  node: RenderNode,
  ctx: PaintContext,
  own: Record<string, string>,
  paint: { foreground: string; background: string },
): TextSurface[] {
  const rows = isHandDrawn(ctx.appearance)
    ? handDrawnRows(node, ctx)
    : [rowFill(node, ctx, own, false), rowFill(node, ctx, own, true)].slice(0, node.attributes?.length);

  return rows.map((fill, i) => ({
    name: `${node.label ?? node.id} ${i ? "rowEven" : "rowOdd"}`,
    foreground: paint.foreground,
    background: compositeOver(fill, paint.background),
    line: directiveLine(node, ctx.directives),
  }));
}

// A handDrawn row hatches in its own theme colour, which no palette, host or
// authored rule restrokes. A theme without one, as the redux themes are,
// leaves the row unhatched over the entity's own pen. An entity of one
// attribute has no even row.
const handDrawnRows = (node: RenderNode, ctx: PaintContext): string[] =>
  [ctx.vars.rowOdd ?? "transparent", ctx.vars.rowEven ?? "transparent"].slice(0, node.attributes?.length ?? 0);

// The layers an HTML edge label paints behind its text, measured on Mermaid
// 12.4.0: a half-opacity labelBkg backing, then the paragraph's own box. The
// span around the paragraph is inline, so its background never reaches the
// text.
const LABEL_LAYERS: Record<string, { backing?: string; paragraph: boolean }> = {
  flowchart: { backing: "edgeLabelBackground", paragraph: true },
  swimlane: { paragraph: true },
  stateDiagram: { paragraph: true },
  erDiagram: { backing: "tertiaryColor", paragraph: false },
};

function htmlLabelBackground(ctx: PaintContext, backdrop: string): string {
  const layers = LABEL_LAYERS[ctx.type ?? ""] ??
    LABEL_LAYERS[ctx.kind] ?? { backing: "edgeLabelBackground", paragraph: true };
  let colour = backdrop;

  // A colour theme backs an ER label with its own opaque erEdgeLabelBackground,
  // in every look: the neo look's labelBkg rule names a data-look the label's
  // div never carries.
  const solid = ctx.kind === "erDiagram" ? erColourLabelBox(ctx.appearance, ctx.vars) : undefined;

  if (solid) {
    colour = compositeOver(solid, colour);
  } else if (layers.backing) {
    const backing = new Color(ctx.vars[layers.backing] ?? "transparent");

    backing.alpha = 0.5;
    colour = compositeOver(backing.toString(), colour);
  }

  return layers.paragraph ? compositeOver(ctx.vars.edgeLabelBackground, colour) : colour;
}

// An edge label's box, over the backdrop it sits on.
function edgeBackground(ctx: PaintContext, backdrop: string): string {
  // Material's .edgeLabel rules fill an HTML label's box with its canvas, and
  // its .edgeLabel .label rect rule clears an SVG label's box.
  if (ctx.host) {
    return htmlLabels(ctx) ? ctx.host.canvas : backdrop;
  }

  if (ctx.kind === "classDiagram") {
    return compositeOver(ctx.vars.mainBkg, backdrop);
  }

  if (htmlLabels(ctx)) {
    return htmlLabelBackground(ctx, backdrop);
  }

  // A swimlane's Label Node sizes no box behind SVG text, so the text sits
  // straight on its lane.
  if (labelNodes(ctx)) {
    return backdrop;
  }

  // An SVG ER label's box keeps its fill's own alpha; the other families draw
  // it at half opacity.
  if (ctx.kind === "erDiagram") {
    return compositeOver(erLabelBox(ctx.appearance, ctx.vars), backdrop);
  }

  const box = ctx.kind === "stateDiagram" ? ctx.vars.labelBackgroundColor : ctx.vars.edgeLabelBackground;

  return compositeOver(withOpacity(box, 0.5), backdrop);
}

// Material's .label div .edgeLabel rule reaches swimlane labels only, and
// its text:not([class]):last-child rule fills an SVG label's text.
function hostEdgeText(edge: Edge, ctx: PaintContext, host: HostColours): string {
  const html = htmlLabels(ctx);
  const authored = authoredLabelColour(edgeLabelColour(edge, ctx), html, host);

  return authored ?? (ctx.type === "swimlane" || !html ? host.text : host.edge);
}

function edgeText(edge: Edge, ctx: PaintContext): string {
  if (ctx.host) {
    return hostEdgeText(edge, ctx, ctx.host);
  }

  if (ctx.kind === "classDiagram") {
    return ctx.vars.classText;
  }

  if (ctx.kind === "stateDiagram") {
    return ctx.vars.transitionLabelColor ?? ctx.vars.tertiaryTextColor;
  }

  // An HTML ER relationship label inherits the ER .label rule's colour, which
  // differs from textColor under redux-dark and redux-dark-color. SVG text
  // keeps the .edgeLabel .label text rule's textColor.
  if (ctx.kind === "erDiagram" && htmlLabels(ctx)) {
    return ctx.vars.nodeTextColor || ctx.vars.textColor;
  }

  return edgeLabelColour(edge, ctx) ?? ctx.vars.textColor;
}

// The colour an edge's styles give its label. A swimlane's Label Node takes
// only the first of its edge's label styles, inlined as written.
function edgeLabelColour(edge: Edge, ctx: PaintContext): string | undefined {
  if (!labelNodes(ctx)) {
    return inlinedPropertiesOf(edgeStyles(edge), true).color;
  }

  const [first] = (edge as { labelStyle?: string[] }).labelStyle ?? [];

  return inlinedPropertiesOf(first ? [first] : [], false).color;
}

// A class relation's multiplicities sit beside its ends with no box of their
// own; Material gives them its edge label colour and box.
type ClassEdge = Edge & { startLabelRight?: string; endLabelLeft?: string };

function terminalSurfaces(edge: ClassEdge, { ctx, nodes, background }: Scene, line: number): TextSurface[] {
  const ends = [
    [edge.startLabelRight, edge.start],
    [edge.endLabelLeft, edge.end],
  ].filter(([label]) => label);

  return ends.map(([label, end]) => ({
    name: `edge ${edge.id} multiplicity ${label}`,
    foreground: ctx.host?.edge ?? ctx.vars.classText,
    background: ctx.host?.canvas ?? background(nodes.get(end ?? "")?.parentId),
    line,
  }));
}

// A label sits somewhere along its edge, so each backdrop the edge crosses is
// a candidate behind it.
function edgeSurfaces(scene: Scene): TextSurface[] {
  const { ctx } = scene;
  const out: TextSurface[] = [];

  for (const [index, edge] of ctx.data.edges.entries()) {
    const directive = ctx.directives.find(
      (item) => item.kind === "linkStyle" && [String(index), "default"].includes(item.selector),
    );
    const line = directive?.line ?? 1;

    if (ctx.kind === "classDiagram") {
      out.push(...terminalSurfaces(edge, scene, line));
    }

    out.push(...labelSurfaces(edge, index, scene, line));
  }

  return out;
}

function labelSurfaces(edge: Edge, index: number, scene: Scene, line: number): TextSurface[] {
  const { ctx } = scene;

  if (!edge.label) {
    return [];
  }

  // The label is centred on its own edge, so a translucent box also shows the
  // line through it, over each backdrop the edge crosses.
  const { stroke, dim, whole } = strokeOf(edge, ctx);
  const through = (backdrop: string) => compositeOver(paint(stroke, dim * whole), backdrop);
  const boxes = new Set(
    labelBackdrops(scene, edge).flatMap((backdrop) => [
      edgeBackground(ctx, backdrop),
      edgeBackground(ctx, through(backdrop)),
    ]),
  );

  // The label is a Host Default Surface when the fence colours neither its
  // text nor its theme, and the box paints the same over the bare page, so no
  // authored backdrop or line shows through it.
  const unstyled = !statesThemeColour(ctx.config) && edgeLabelColour(edge, ctx) === undefined;
  const bare = edgeBackground(ctx, ctx.page);

  return [...boxes].map((box) => ({
    name: `edge ${ctx.kind === "flowchart" ? index : edge.id}`,
    foreground: edgeText(edge, ctx),
    background: box,
    line,
    ...(unstyled && box === bare ? { hostDefault: true as const } : {}),
  }));
}

const isColour = (value: unknown): boolean => {
  if (typeof value !== "string") {
    return false;
  }

  try {
    alphaOf(value);

    return true;
  } catch {
    return false;
  }
};

// Whether a fence states any theme colour: a named theme, its own themeCSS,
// or a colour for any theme variable.
const statesThemeColour = (config: MermaidConfig): boolean =>
  config.theme !== undefined ||
  config.themeCSS !== undefined ||
  Object.values(config.themeVariables ?? {}).some(isColour);

export function styledSurfaces(ctx: PaintContext): TextSurface[] {
  const nodes = new Map(ctx.data.nodes.map((node) => [node.id, node as RenderNode]));
  const background = backdropReader(ctx, nodes);

  return [
    ...ctx.data.nodes.flatMap((node) => nodeSurfaces(node, ctx, background)),
    ...edgeSurfaces({ ctx, nodes, background }),
  ];
}

// Connector strokes, measured by a separate policy. Mermaid 12.4.0 paints an
// edge and its arrowhead in the family's line colour unless a link style
// sets `stroke`; `stroke-opacity` dims only the line, `opacity` both.
const EDGE_STROKE: Record<string, string> = { stateDiagram: "transitionColor" };
const NO_MARKER = new Set(["none", "arrow_open"]);
const HIDDEN = new Set(["none", "transparent"]);

// Keep the authored colour text unless opacity changes it.
const paint = (stroke: string, alpha: number): string => (alpha === 1 ? stroke : withOpacity(stroke, alpha));

export interface Connectors {
  surfaces: TextSurface[];
  unsupported: string[];
}

function edgeStyles(edge: Edge): string[] {
  const own = (edge as { style?: string | string[] }).style;

  return [...(edge.cssCompiledStyles ?? []), ...(Array.isArray(own) ? own : own ? [own] : [])];
}

function ancestors(nodes: Map<string, RenderNode>, id: string): string[] {
  const out: string[] = [];

  for (let parent = nodes.get(id)?.parentId; parent && !out.includes(parent); parent = nodes.get(parent)?.parentId) {
    out.push(parent);
  }

  return out;
}

// An edge crosses every container between each end and their closest shared
// container, so each of those backdrops is a candidate behind the line.
function lineBackdrops(scene: Scene, edge: Edge): string[] {
  const { ctx, nodes, background } = scene;
  const from = ancestors(nodes, edge.start ?? "");
  const to = ancestors(nodes, edge.end ?? "");
  const shared = from.find((id) => to.includes(id));
  const crossed = [
    ...from.slice(0, shared ? from.indexOf(shared) : from.length),
    ...to.slice(0, shared ? to.indexOf(shared) : to.length),
  ];
  const enclosing =
    shared || !labelNodes(ctx) ? [background(shared)] : laneSpan(scene, edge).map((id) => background(id));

  return [...new Set([...crossed.map((id) => background(id)), ...enclosing])];
}

// A swimlane stacks its lanes edge to edge across the whole diagram, so an
// edge between two lanes runs through every lane between them, in the order
// Mermaid stacks them, automatic lane ordering included.
function laneSpan({ ctx, nodes }: Scene, edge: Edge): string[] {
  const ends = [edge.start, edge.end].map((id) => [id, ...ancestors(nodes, id ?? "")].at(-1));
  const automatic = (ctx.config as { swimlane?: { automaticLaneOrdering?: boolean } }).swimlane?.automaticLaneOrdering;
  const lanes = laneOrder(ctx.data, automatic ?? false);
  const [first = 0, last = 0] = ends.map((id) => lanes.indexOf(id ?? "")).sort((a, b) => a - b);

  if (first < 0) {
    throw new Error("a swimlane edge joins a node outside every lane");
  }

  return lanes.slice(first, last + 1);
}

// A swimlane edge that ends on a lane itself has no rank in Mermaid 12.4.0's
// layout, so its label is first put on the node at its other end, or, between
// two lanes, at the layout's origin, and is moved onto its route only where a
// segment fits it. It may sit on anything drawn in the lanes between its ends:
// a lane, its title strip, a node or a nested box.
function labelBackdrops(scene: Scene, edge: Edge): string[] {
  const { ctx, nodes, background } = scene;
  const behind = lineBackdrops(scene, edge);
  const ends = [edge.start, edge.end].map((id) => nodes.get(id ?? ""));

  if (!ends.some((end) => end && isLane(end, ctx))) {
    return behind;
  }

  const lanes = laneSpan(scene, edge);

  // The Default Lane has no title strip.
  const strips = lanes.flatMap((id) => {
    const lane = nodes.get(id);

    return lane && id !== DEFAULT_LANE ? [labelBackground(lane, ctx, properties(lane, ctx), background)] : [];
  });
  const inside = ctx.data.nodes.filter(
    (node) => !lanes.includes(node.id) && ancestors(nodes, node.id).some((id) => lanes.includes(id)),
  );

  return [...new Set([...behind, ...strips, ...inside.map((node) => background(node.id))])];
}

// Mermaid 12.4.0's swimlane layout gathers the nodes outside every lane into
// a Default Lane, declared after the others, which takes the next palette
// slot and so is drawn first.
const DEFAULT_LANE = "__swimlane_default__";

export function withDefaultLane(data: LayoutData): LayoutData {
  const loose = new Set(data.nodes.filter((node) => !(node.isGroup || node.parentId)));

  if (!loose.size) {
    return data;
  }

  const slot = Math.max(-1, ...data.nodes.map((node) => (node as RenderNode).colorIndex ?? -1)) + 1;
  const lane = { id: DEFAULT_LANE, label: "", isGroup: true, shape: "rect", padding: 20, colorIndex: slot } as Node;
  const nodes = data.nodes.map((node) => (loose.has(node) ? { ...node, parentId: DEFAULT_LANE } : node));

  return { ...data, nodes: nodes.some((node) => node.id === DEFAULT_LANE) ? nodes : [...nodes, lane] };
}

// Material's class marker rules name a .class marker that Mermaid does not
// emit, so class arrowheads keep the theme's line colour. Under the neo look a
// state transition ends in a margin barb whose fill attribute is the theme's
// transitionColor, which no stylesheet rule reaches.
function unstyledHead(ctx: PaintContext, stroke: string, themed: string): string {
  if (ctx.kind === "stateDiagram" && ctx.appearance.look === "neo") {
    return ctx.vars.transitionColor;
  }

  return ctx.host && ctx.kind === "classDiagram" ? themed : stroke;
}

function strokeOf(edge: Edge, ctx: PaintContext): { stroke: string; head: string; dim: number; whole: number } {
  const own = inlinedPropertiesOf(edgeStyles(edge), false);
  const themed = ctx.vars[EDGE_STROKE[ctx.kind] ?? "lineColor"];
  const stroke = own.stroke ?? ctx.host?.edge ?? themed;
  const head = own.stroke ? stroke : unstyledHead(ctx, stroke, themed);

  if (typeof stroke !== "string" || typeof head !== "string") {
    throw new Error(`edge ${edge.id} has no resolved stroke colour`);
  }

  return {
    stroke,
    head,
    dim: Number(own["stroke-opacity"] ?? 1),
    whole: Number(own.opacity ?? 1),
  };
}

function edgeName(nodes: Map<string, RenderNode>, edge: Edge): string {
  const label = (id = "") => {
    const node = nodes.get(id);

    return (typeof node?.label === "string" && node.label.trim()) || id;
  };

  return `edge ${label(edge.start)} → ${label(edge.end)}`;
}

interface Scene {
  ctx: PaintContext;
  nodes: Map<string, RenderNode>;
  background: (id?: string) => string;
}

function edgeConnectors(edge: Edge, index: number, scene: Scene): TextSurface[] {
  const { ctx, nodes, background } = scene;

  const { stroke, head, dim, whole } = strokeOf(edge, ctx);

  if (edge.thickness === "invisible" || HIDDEN.has(stroke.trim().toLowerCase())) {
    return [];
  }

  try {
    alphaOf(stroke);
  } catch {
    throw new Error(`edge ${edge.id} stroke ${stroke} is not a CSS colour`);
  }

  const directive = ctx.directives.find(
    (item) => item.kind === "linkStyle" && [String(index), "default"].includes(item.selector),
  );
  const line = directive?.line ?? 1;
  const name = edgeName(nodes, edge);
  const surfaces = lineBackdrops(scene, edge).map((bg) => ({
    name: `${name} line`,
    foreground: paint(stroke, dim * whole),
    background: bg,
    line,
  }));
  const markers = [
    [edge.arrowTypeStart, edge.start],
    [edge.arrowTypeEnd, edge.end],
  ].filter(([type]) => type && !NO_MARKER.has(type));

  for (const [, end] of markers) {
    surfaces.push({
      name: `${name} arrowhead`,
      foreground: paint(head, whole),
      background: background(nodes.get(end ?? "")?.parentId),
      line,
    });
  }

  return surfaces;
}

export function styledConnectors(ctx: PaintContext): Connectors {
  const nodes = new Map(ctx.data.nodes.map((node) => [node.id, node as RenderNode]));
  const background = backdropReader(ctx, nodes);
  const out: Connectors = { surfaces: [], unsupported: [] };

  for (const [index, edge] of ctx.data.edges.entries()) {
    try {
      out.surfaces.push(...edgeConnectors(edge, index, { ctx, nodes, background }));
    } catch (error) {
      out.unsupported.push(error instanceof Error ? error.message : String(error));
    }
  }

  return out;
}
