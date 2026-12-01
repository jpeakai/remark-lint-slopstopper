import { listGetter } from "../../compat/shapes.ts";
import type { TreeViewDB } from "../../compat/types.ts";
import { alphaOf } from "../colors.ts";
import type { Connectors } from "../rendered.ts";
import type { SurfaceContext, TextSurface, ThemeVariables } from "../theme.ts";
import { usecaseConnectors } from "./usecase.ts";

// Connectors of the families whose renderers draw lines from theme paint,
// measured against Mermaid 12.4.0 in a browser. Each returns one surface per
// distinct paint; a line and its arrowhead are separate when they can differ.
// Guides, borders and invisible layout links are not Connectors.

type FamilyConnectors = (ctx: SurfaceContext) => Connectors | Promise<Connectors>;

const surface = (name: string, foreground: string | undefined, background: string): TextSurface => {
  if (typeof foreground !== "string") {
    throw new Error(`${name} has no resolved stroke colour`);
  }

  return { name, foreground, background };
};

const only = (surfaces: TextSurface[]): Connectors => ({ surfaces, unsupported: [] });

const colour = (value: unknown): value is string => {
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

// .edge { stroke: archEdgeColor } and .arrow { fill: archEdgeArrowColor }; groups are unfilled.
const architecture: FamilyConnectors = (ctx) => {
  const edges = listGetter<{ lhsInto?: boolean; rhsInto?: boolean }>(ctx.db, "getEdges");

  return only([
    ...(edges.length ? [surface("architecture edge line", ctx.vars.archEdgeColor, ctx.page)] : []),
    ...(edges.some((edge) => edge.lhsInto || edge.rhsInto)
      ? [surface("architecture edge arrowhead", ctx.vars.archEdgeArrowColor, ctx.page)]
      : []),
  ]);
};

// .relationshipLine { stroke: relationColor }, and its markers share that colour.
// Material's .relationshipLine and marker rules repaint the line and the
// arrowhead in its edge colour; its bare line rule paints the cross of a
// containment marker, whose circle keeps the theme.
const requirement: FamilyConnectors = (ctx) => {
  const relations = listGetter<{ type?: string }>(ctx.db, "getRelationships");
  const { host } = ctx;

  if (!relations.length) {
    return only([]);
  }

  return only([
    surface("requirement relation line", host?.edge ?? ctx.vars.relationColor, ctx.page),
    ...(relations.some((relation) => relation.type !== "contains")
      ? [surface("requirement relation arrowhead", host?.edge ?? ctx.vars.relationColor, ctx.page)]
      : []),
    ...(host && relations.some((relation) => relation.type === "contains")
      ? [
          surface("requirement containment circle", ctx.vars.relationColor, ctx.page),
          surface("requirement containment cross", host.line, ctx.page),
        ]
      : []),
  ]);
};

// .treeView-node-line { stroke: treeView.lineColor }, black unless configured.
const treeView: FamilyConnectors = (ctx) => {
  const root = (ctx.db as TreeViewDB).getRoot();
  const options = { lineColor: "black", ...(ctx.vars.treeView as ThemeVariables | undefined) };

  return only(root.children.length ? [surface("tree line", options.lineColor, ctx.page)] : []);
};

// A relation line is its own colour or #444444; its arrowhead has no fill of
// its own and inherits the diagram's text paint. The renderer draws the first
// relation as an SVG line and the rest as paths, so Material's bare line rule
// repaints only the first; its marker rule fills every arrowhead.
const c4: FamilyConnectors = (ctx) => {
  const rels = listGetter<{ from: string; to: string; lineColor?: string }>(ctx.db, "getRels");
  const { host } = ctx;

  return only(
    rels.flatMap((rel, index) => [
      surface(
        `relation ${rel.from} → ${rel.to} line`,
        host && index === 0 ? host.line : (rel.lineColor ?? "#444444"),
        ctx.page,
      ),
      surface(`relation ${rel.from} → ${rel.to} arrowhead`, host?.edge ?? ctx.vars.textColor, ctx.page),
    ]),
  );
};

// The baseline and event connectors are drawn black, then restyled by the last
// section rule, cScaleLabel(THEME_COLOR_LIMIT - 1). When that is not a colour
// the rule is invalid and the black attribute shows. The arrowhead inherits
// the diagram's text paint.
const timeline: FamilyConnectors = (ctx) => {
  const limit = Number(ctx.vars.THEME_COLOR_LIMIT ?? 12);

  // A redux theme strokes the baseline in nodeBorder.
  const styled = ctx.appearance.theme.includes("redux") ? ctx.vars.nodeBorder : ctx.vars[`cScaleLabel${limit - 1}`];

  return only([
    surface("timeline line", colour(styled) ? styled : "black", ctx.page),

    // Material's marker rule fills the arrowhead's marker with its edge colour.
    surface("timeline arrowhead", ctx.host?.edge ?? ctx.vars.textColor, ctx.page),
  ]);
};

// .railroad-line { stroke: lineColor }, the theme's line colour or black.
const railroad: FamilyConnectors = (ctx) => {
  const configured = (ctx.config as { railroad?: { lineColor?: unknown } }).railroad?.lineColor;
  const themed = colour(ctx.vars.lineColor) ? ctx.vars.lineColor : "#000000";

  return only([surface("railroad line", colour(configured) ? configured : themed, ctx.page)]);
};

// Spine, branches and sub-branches share .ishikawa-* { stroke: lineColor }.
const ishikawa: FamilyConnectors = (ctx) => only([surface("ishikawa line", ctx.vars.lineColor, ctx.page)]);

export const FAMILY_CONNECTORS: Readonly<Record<string, FamilyConnectors>> = {
  architecture,
  requirement,
  treeView,
  c4,
  timeline,
  railroad,
  railroadEbnf: railroad,
  railroadAbnf: railroad,
  railroadPeg: railroad,
  ishikawa,
  usecase: usecaseConnectors,
};
