import { getter, list } from "../../compat/shapes.ts";
import type { UsecaseLayoutCluster, UsecaseLayoutEdge, UsecaseLayoutNode } from "../../compat/types.ts";
import { inlinedPropertiesOf } from "../../styling/properties.ts";
import { compositeOver } from "../colors.ts";
import { authoredLabelColour, drawsHtml } from "../label-colour.ts";
import { isHandDrawn, type Shadow, shaded, shadowOf, slotFill, slotPen } from "../look.ts";
import type { Connectors } from "../rendered.ts";
import type { AddSurface, SurfaceContext, TextSurface, ThemeVariables } from "../theme.ts";

// Use case diagrams, as Mermaid 12.4.0's usecase stylesheet paints them. Each
// role takes its own theme colour: actors and their labels, use case bodies,
// system boundaries, notes and JSON tables. A colour theme gives every
// boundary its palette slot. Its rotate scheme's body rule precedes the role
// rule of equal specificity, so use case bodies keep their role colour, and
// it only tints actor glyphs. Material's .nodeLabel and .edgeLabel rules
// repaint HTML label text, and its node fill reaches notes and JSON tables;
// Mermaid's role rules outrank its fill on use case bodies and boundaries. Under the
// handDrawn look every shape is hatched in the pen rough.js is given, which
// the role and Material rules, written for rects and ellipses, never reach;
// only a colour theme's boundary rule restrokes a boundary's pen.

type Node = UsecaseLayoutNode | UsecaseLayoutCluster;

interface Scene {
  ctx: SurfaceContext;
  nodes: Map<string, Node>;
  shadow: Shadow | undefined;
}

const SUPPORTED = new Set(["fill", "color", "stroke", "stroke-width", "stroke-dasharray", "font-size", "font-weight"]);

function own(node: Node | UsecaseLayoutEdge): Record<string, string> {
  const styles = [...(node.cssCompiledStyles ?? []), ...((node as { cssStyles?: string[] }).cssStyles ?? [])];
  const result = inlinedPropertiesOf([...styles, ...((node as { style?: string[] }).style ?? [])], true);
  const unsupported = Object.keys(result).filter((key) => !SUPPORTED.has(key));

  if (unsupported.length) {
    throw new Error(`usecase ${node.id} has unsupported style properties ${unsupported.join(", ")}`);
  }

  return result;
}

const role = (v: ThemeVariables) => ({
  actorText: v.actorTextColor ?? v.primaryTextColor,
  bkg: v.usecaseBkg ?? v.mainBkg,
  boundaryBkg: v.usecaseBoundaryBkg ?? v.clusterBkg,
});

function data(ctx: SurfaceContext): { nodes: Node[]; edges: UsecaseLayoutEdge[] } {
  const layout = getter<{ nodes: unknown; edges: unknown }>(ctx.db, "getData");

  return {
    nodes: list<Node>(layout.nodes, "getData().nodes"),
    edges: list<UsecaseLayoutEdge>(layout.edges, "getData().edges"),
  };
}

// The fill of a system boundary, over the page.
function boundaryBackdrop(id: string | undefined, scene: Scene): string {
  const { ctx } = scene;
  const node = id ? scene.nodes.get(id) : undefined;

  if (!node) {
    return ctx.page;
  }

  const slot = (node as { colorIndex?: number }).colorIndex;

  if (isHandDrawn(ctx.appearance)) {
    return compositeOver(slotPen(ctx.appearance, ctx.vars, slot) ?? own(node).fill ?? ctx.vars.clusterBkg, ctx.page);
  }

  const fill = own(node).fill ?? slotFill(ctx.appearance, ctx.vars, slot) ?? role(ctx.vars).boundaryBkg;

  return shaded(fill, ctx.page, scene.shadow);
}

// A use case body: an ellipse, which the neo look draws without a shadow, or
// a rectangle, which casts one.
function bodyBackdrop(node: UsecaseLayoutNode, scene: Scene): string {
  const { ctx } = scene;
  const behind = boundaryBackdrop(node.parentId, scene);

  if (isHandDrawn(ctx.appearance)) {
    return compositeOver(own(node).fill ?? ctx.vars.mainBkg, behind);
  }

  const fill = own(node).fill ?? role(ctx.vars).bkg;

  return node.shape === "rect" ? shaded(fill, behind, scene.shadow) : compositeOver(fill, behind);
}

// A note or JSON table: Material's node fill, else the theme's, on every
// shadowed layer the label sits on.
function boxBackdrop(node: UsecaseLayoutNode, fill: string, layers: number, scene: Scene): string {
  let backdrop = boundaryBackdrop(node.parentId, scene);
  const host = isHandDrawn(scene.ctx.appearance) ? undefined : scene.ctx.host?.nodeFill;

  for (let layer = 0; layer < layers; layer++) {
    backdrop = shaded(own(node).fill ?? host ?? fill, backdrop, scene.shadow);
  }

  return backdrop;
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

// A use case's stereotype keeps the theme's text colour, which its own rule
// sets on the span folded into the label. A business use case draws the
// stereotype as a label of its own, which takes the label's colour.
const bodySurfaces: NodeSurfaces = (node, scene, text, add) => {
  const { vars: v } = scene.ctx;
  const backdrop = bodyBackdrop(node, scene);

  add(label(node), text ?? v.primaryTextColor, backdrop);

  if (node.stereotype) {
    const own = node.shape === "usecaseBusiness" ? text : undefined;

    add(`${label(node)} stereotype`, own ?? v.primaryTextColor, backdrop);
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
  const boundary = node.shape === "usecaseSystemBoundary";
  const html = drawsHtml(scene.ctx.config, boundary ? "container" : "node");
  const text = authoredLabelColour(own(node).color, html, host) ?? host?.text;

  if (boundary) {
    add(label(node), text ?? v.titleColor ?? v.primaryTextColor, boundaryBackdrop(node.id, scene));

    return;
  }

  const item = node as UsecaseLayoutNode;

  surfacesFor(item.shape)(item, scene, text, add);
}

// An edge label's .labelBkg box and its paragraph are both painted with
// edgeLabelBackground, over each backdrop the edge crosses and over the line
// that runs through it. Material sets the box to its canvas and the text to
// its edge colour.
function edgeSurfaces(edge: UsecaseLayoutEdge, scene: Scene, add: AddSurface): void {
  const { ctx } = scene;
  const { vars: v, host } = ctx;

  if (!edge.label) {
    return;
  }

  if (host) {
    add(
      `edge ${edge.label}`,
      authoredLabelColour(own(edge).color, drawsHtml(ctx.config, "edge"), host) ?? host.edge,
      host.canvas,
    );

    return;
  }

  const line = edgeStroke(edge, ctx);

  for (const under of crossed(edge, scene)) {
    for (const behind of [under, compositeOver(line, under)]) {
      add(
        `edge ${edge.label}`,
        own(edge).color ?? v.primaryTextColor,
        compositeOver(v.edgeLabelBackground, compositeOver(v.edgeLabelBackground, behind)),
      );
    }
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

export function usecaseSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { nodes, edges } = data(ctx);
  const scene: Scene = {
    ctx,
    nodes: new Map(nodes.map((node) => [node.id, node])),
    shadow: shadowOf(ctx.appearance, ctx.vars),
  };

  for (const node of nodes) {
    nodeSurfaces(node, scene, add);
  }

  for (const edge of edges) {
    edgeSurfaces(edge, scene, add);
  }
}

// Each relationship's line takes its role colour; a point, circle or cross
// head takes lineColor and Material's marker rule, and a generalization head
// is hollow, its outline in lineColor.
export function usecaseConnectors(ctx: SurfaceContext): Connectors {
  const { nodes, edges } = data(ctx);
  const scene: Scene = {
    ctx,
    nodes: new Map(nodes.map((node) => [node.id, node])),
    shadow: shadowOf(ctx.appearance, ctx.vars),
  };
  const surfaces: TextSurface[] = [];

  for (const edge of edges) {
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
