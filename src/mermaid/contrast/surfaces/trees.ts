import type {
  RailroadNode as ASTNode,
  IshikawaDB,
  MindmapDB,
  RailroadDB,
  RailroadStyleOptions,
  TreeMapDB,
  TreemapNode,
  TreeViewDB,
} from "../../compat/types.ts";
import { walkTree } from "../../parsing/model.ts";
import { propertiesOf } from "../../styling/properties.ts";
import { compositeOver, withOpacity } from "../colors.ts";
import type { AddSurface, SurfaceContext } from "../theme.ts";

export function mindmapSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v } = ctx;
  const db = ctx.db as MindmapDB;

  const root = db.getMindmap();

  if (!root) {
    return;
  }

  // Edges run under the nodes into each child's centre, so a translucent child
  // shows its branch's edge behind its text; they leave the root at its rim.
  const edge = (index: number) => v[`cScale${(index % 11) + 1}`];

  // Whether an edge reaches far enough under a node to meet its text depends
  // on the layout, so those backdrops are possible rather than certain.
  const paint = (descr: string, [text, fill]: [string, string], edges: string[]) => {
    add(descr, text, compositeOver(fill, ctx.page));

    for (const colour of edges) {
      add(descr, text, compositeOver(fill, compositeOver(colour, ctx.page)), true);
    }
  };

  paint(root.descr, mindmapPaint(ctx, undefined, root), []);

  for (const [index, branch] of root.children.entries()) {
    for (const { node } of walkTree(branch)) {
      paint(node.descr, mindmapPaint(ctx, index, node), [edge(index)]);
    }
  }
}

type MindmapNode = NonNullable<ReturnType<MindmapDB["getMindmap"]>>;

// A node's text and fill: its branch's cScale pair, git0 for the root, light grey
// when disabled. Material's .node shape and .nodeLabel rules repaint every node.
function mindmapPaint(ctx: SurfaceContext, branch: number | undefined, node: MindmapNode): [string, string] {
  const { vars: v, host } = ctx;
  const i = ((branch ?? 0) % 11) + 1;

  if (host) {
    return [host.text, host.nodeFill];
  }

  if (branch === undefined) {
    return [v.gitBranchLabel0, v.git0];
  }

  return node.class?.split?.(/\s+/).includes("disabled")
    ? ["#efefef", "lightgray"]
    : [v[`cScaleLabel${i}`], v[`cScale${i}`]];
}

// The renderer lays the tree out with d3, children sorted by descending total,
// and colours by name through two ordinal scales whose domains grow in the
// order it asks them: every section, the root first, then every leaf. A
// section is its colour at 0.6 opacity over its parent; a leaf is its parent's
// colour at 0.3. Labels and values take the label scale inline, so the
// treemap theme options' CSS never reaches them.
export function treemapSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const db = ctx.db as TreeMapDB;
  const root = laidTreemap(db.getRoot());
  const sections = [root, ...breadthFirst(root)].filter((item) => item.children.length);
  const leaves = preOrder(root).filter((item) => !item.children.length);
  const fill = ordinal(["transparent", ...TREEMAP_RANGE.map((i) => ctx.vars[`cScale${i}`])]);
  const label = ordinal(TREEMAP_RANGE.map((i) => ctx.vars[`cScaleLabel${i}`]));
  const settings = {
    ...(db as { getConfig?: () => { showValues?: boolean } }).getConfig?.(),
    ...(ctx.config as { treemap?: { showValues?: boolean } }).treemap,
  };
  const values = settings.showValues !== false;

  for (const section of sections) {
    fill(section.node.name);
  }

  for (const section of sections.filter((item) => item.depth > 0)) {
    label(section.node.name);
  }

  const backdrop = new Map<Laid, string>([[root, ctx.page]]);
  const paint = (item: Laid, colour: string, opacity: number) => {
    const own = treemapProperties(item.node);
    const behind = (item.parent && backdrop.get(item.parent)) ?? ctx.page;
    const background = compositeOver(withOpacity(own.fill ?? colour, opacity), behind);
    const text = own.color ?? label(item.node.name);

    backdrop.set(item, background);
    add(item.node.name, text, background);

    if (values && item.value) {
      add(`${item.node.name} value`, text, background);
    }
  };

  for (const section of sections.filter((item) => item.depth > 0)) {
    paint(section, fill(section.node.name), 0.6);
  }

  for (const leaf of leaves) {
    paint(leaf, fill((leaf.parent ?? leaf).node.name), 0.3);
  }
}

const TREEMAP_RANGE = [...Array(12).keys()];

interface Laid {
  node: TreemapNode;
  parent: Laid | undefined;
  depth: number;
  value: number;
  children: Laid[];
}

function laidTreemap(node: TreemapNode, parent?: Laid): Laid {
  const item: Laid = { node, parent, depth: parent ? parent.depth + 1 : 0, value: node.value ?? 0, children: [] };

  item.children = (node.children ?? []).map((child) => laidTreemap(child, item));
  item.value += item.children.reduce((sum, child) => sum + child.value, 0);
  item.children.sort((a, b) => b.value - a.value);

  return item;
}

function breadthFirst(root: Laid): Laid[] {
  const out: Laid[] = [];

  for (let queue = [...root.children]; queue.length; ) {
    const item = queue.shift() as Laid;

    out.push(item);
    queue.push(...item.children);
  }

  return out;
}

const preOrder = (item: Laid): Laid[] => [item, ...item.children.flatMap(preOrder)];

// d3's scaleOrdinal: each new name takes the next colour, cycling the range.
function ordinal(range: (string | undefined)[]): (name: string) => string {
  const domain = new Map<string, number>();

  return (name) => {
    if (!domain.has(name)) {
      domain.set(name, domain.size);
    }

    const colour = range[(domain.get(name) ?? 0) % range.length];

    if (colour === undefined) {
      throw new Error(`treemap ${name} has no resolved theme colour`);
    }

    return colour;
  };
}

export function treeViewSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, page } = ctx;
  const db = ctx.db as TreeViewDB;

  const options = {
    labelColor: "black",
    descriptionColor: "#6a9955",
    highlightBg: "rgba(255,193,7,0.15)",
    ...v.treeView,
  };

  for (const { node } of walkTree(db.getRoot())) {
    const background = node.cssClass?.split(/\s+/).includes("highlight") ? options.highlightBg : page;

    add(node.name, options.labelColor, background);

    if (node.description) {
      add(`${node.name} description`, options.descriptionColor, background);
    }
  }
}

export function ishikawaSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, page } = ctx;
  const db = ctx.db as IshikawaDB;

  for (const { node, depth } of walkTree(db.getRoot())) {
    add(node.text, v.textColor, depth < 2 ? v.mainBkg : page);
  }
}

function treemapProperties(node: TreemapNode): Record<string, string> {
  const own = propertiesOf(node.cssCompiledStyles ?? []);
  const allowed = new Set(["fill", "color", "stroke", "stroke-width", "stroke-dasharray", "font-size", "font-weight"]);

  if (Object.keys(own).some((key) => !allowed.has(key))) {
    throw new Error("treemap style modifier is not modeled");
  }

  return own;
}

export function railroadSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, config } = ctx;
  const db = ctx.db as RailroadDB;

  const options = {
    terminalFill: v.secondBkg ?? v.secondaryColor,
    terminalTextColor: v.secondaryTextColor ?? v.textColor,
    nonTerminalFill: v.mainBkg ?? v.background,
    nonTerminalTextColor: v.primaryTextColor ?? v.textColor,
    commentFill: v.labelBackground ?? v.tertiaryColor,
    commentTextColor: v.tertiaryTextColor ?? v.textColor,
    specialFill: v.tertiaryColor ?? v.secondaryColor,
    ruleNameColor: v.titleColor ?? v.textColor,
    ...config.railroad,
  };

  // Each terminal, nonterminal and special sequence text is the last child of
  // its group, which Material's text:not([class]):last-child rule paints.
  const symbols = ctx.host
    ? { ...options, terminalTextColor: ctx.host.text, nonTerminalTextColor: ctx.host.text }
    : options;

  for (const rule of db.getRules()) {
    add(`rule ${rule.name}`, options.ruleNameColor);
    visitRailroad(rule.definition, symbols, add);
  }
}

type RailroadPalette = Required<
  Pick<
    RailroadStyleOptions,
    "terminalFill" | "terminalTextColor" | "nonTerminalFill" | "nonTerminalTextColor" | "specialFill"
  >
>;

function railroadChildren(node: ASTNode): ASTNode[] {
  if ("elements" in node) {
    return node.elements;
  }

  if ("alternatives" in node) {
    return node.alternatives;
  }

  const out = "element" in node ? [node.element] : [];

  if ("separator" in node && node.separator) {
    out.push(node.separator);
  }

  return out;
}

function visitRailroad(node: ASTNode, colors: RailroadPalette, add: AddSurface): void {
  if (node.type === "terminal") {
    add(node.value, colors.terminalTextColor, colors.terminalFill);
  }

  if (node.type === "nonterminal") {
    add(node.name, colors.nonTerminalTextColor, colors.nonTerminalFill);
  }

  if (node.type === "special") {
    add(node.text, colors.nonTerminalTextColor, colors.specialFill);
  }

  for (const child of railroadChildren(node)) {
    visitRailroad(child, colors, add);
  }
}
