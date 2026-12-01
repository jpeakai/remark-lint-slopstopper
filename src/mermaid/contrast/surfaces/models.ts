import { parse as mermaidParse } from "@mermaid-js/parser";
import type { ArchitectureDB, BlockDB, C4DB, PacketDB, RequirementDB } from "../../compat/types.ts";
import { compositeOver, withOpacity } from "../colors.ts";
import type { AddSurface, SurfaceContext } from "../theme.ts";

export function packetSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v } = ctx;
  const db = ctx.db as PacketDB;

  const options = {
    startByteColor: "black",
    endByteColor: "black",
    labelColor: "black",
    blockFillColor: "#efefef",
    ...v.packet,
  };

  for (const block of db.getPacket().flat()) {
    add(block.label, options.labelColor, options.blockFillColor);
    add(`start byte ${block.start}`, options.startByteColor);
    add(`end byte ${block.end}`, options.endByteColor);
  }
}

export function requirementSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, host } = ctx;
  const db = ctx.db as RequirementDB;

  for (const item of [...db.getRequirements().values(), ...db.getElements().values()]) {
    if (item.cssStyles?.length || item.classes?.some((c) => c !== "default")) {
      throw new Error("requirement custom styles are not modeled");
    }

    // HTML labels take Mermaid's .label colour; Material's .node shape and
    // .nodeLabel rules repaint each box and its text.
    add(item.name, host?.text ?? v.nodeTextColor ?? v.textColor, host?.nodeFill ?? v.requirementBackground);
  }

  if (db.getRelationships().length) {
    relationshipLabels(ctx, add);
  }
}

// The label box is Mermaid's .labelBkg, over the page and over the relation line
// that runs under it. Material's .edgeLabel rules set it to the canvas and the
// text to its edge colour.
function relationshipLabels(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, host } = ctx;
  const box = v.requirementEdgeLabelBackground ?? v.edgeLabelBackground;
  const text = host?.edge ?? v.nodeTextColor ?? v.textColor;

  for (const under of [ctx.page, compositeOver(v.relationColor, ctx.page)]) {
    add("relationship labels", text, host?.canvas ?? compositeOver(box, under));
  }
}

export function blockSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, host } = ctx;
  const db = ctx.db as BlockDB;

  // A block is drawn over every composite that contains it. A composite keeps
  // Mermaid's half-faded cluster fill, which outranks Material's .node rect rule;
  // Material's .node shape and .nodeLabel rules repaint every other block and
  // all their text.
  const text = host?.text ?? v.nodeTextColor ?? v.textColor;
  const visit = (blocks: Block[], behind: string): void => {
    for (const block of blocks) {
      const background = compositeOver(blockFill(block, ctx), behind);

      if (visibleBlock(block)) {
        paintBlock(block, (name) => add(name, text, background));
      }

      visit(block.children ?? [], visibleBlock(block) ? background : behind);
    }
  };

  visit(db.getBlocks(), ctx.page);

  // A label paints its .labelBkg and its .edgeLabel box, both edgeLabelBackground,
  // over the page and over its own edge line, which runs under it. Material's
  // .edgeLabel rules set the box to the canvas and the text to its edge colour.
  if (db.getEdges().some((e) => e.label)) {
    const box = (under: string) => compositeOver(v.edgeLabelBackground, compositeOver(v.edgeLabelBackground, under));

    for (const under of [ctx.page, compositeOver(v.lineColor, ctx.page)]) {
      add("edge labels", host?.edge ?? v.textColor, host?.canvas ?? box(under));
    }
  }
}

export function architectureSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v } = ctx;
  const db = ctx.db as ArchitectureDB;

  // Every title is the only text of its group, which Material's
  // text:not([class]):last-child rule paints in its label colour.
  const title = ctx.host?.text ?? v.textColor;

  for (const item of [...db.getServices(), ...db.getGroups()]) {
    if (item.title) {
      add(item.title, title);
    }

    // Unknown named icons are replaced by their name in a blue square by
    // Mermaid. Built-in server/database/disk/internet/cloud icons contain
    // vector geometry, not label text.
    if (
      item.icon &&
      !["server", "database", "disk", "internet", "cloud"].includes(item.icon) &&
      !item.icon.includes(":")
    ) {
      add(`icon ${item.icon}`, "#fff", "#087ebf");
    }
  }

  for (const edge of db.getEdges()) {
    if (edge.title) {
      add(edge.title, title);
    }
  }
}

export function c4Surfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { config, page } = ctx;
  const db = ctx.db as C4DB;

  const settings = { ...db.getConfig(), ...config.c4 };
  const boundaries = db.getBoundaries();
  const backgroundOf = (id: string, seen = new Set<string>()): string => {
    if (!id || id === "global") {
      return page;
    }

    if (seen.has(id)) {
      throw new Error("cyclic C4 boundary containment");
    }

    seen.add(id);

    const boundary = boundaries.find((b) => b.alias === id);

    return boundary
      ? compositeOver(boundary.bgColor ?? "transparent", backgroundOf(boundary.parentBoundary, seen))
      : page;
  };

  // Material's text:not([class]):last-child rule reaches the last text drawn
  // in each boundary, the relationships' group and the root: a boundary's
  // description, else its type, else its label; the last relationship's
  // technology, else its label; and the title, drawn last.
  const { host } = ctx;
  const last = lastText(host, add);

  for (const boundary of boundaries.filter((b) => b.alias !== "global")) {
    last(boundary.alias, boundary.fontColor ?? "black", backgroundOf(boundary.alias), boundaryTyped(boundary));
  }

  for (const shape of db.getC4ShapeArray()) {
    add(
      shape.alias,
      shape.fontColor ?? "#fff",
      compositeOver(
        shape.bgColor ?? (settings[`${shape.typeC4Shape.text}_bg_color` as keyof typeof settings] as string),
        backgroundOf(shape.parentBoundary),
      ),
    );
  }

  c4Relationships(db.getRels(), page, { add, last });

  if (db.getTitle()) {
    // The title has no fill of its own and takes the root text paint.
    add("C4 title", host?.text ?? ctx.vars.textColor);
  }
}

const boundaryTyped = (boundary: { type?: { text?: string }; descr?: { text?: string } }): boolean =>
  Boolean(boundary.type?.text || boundary.descr?.text);

type Rel = ReturnType<C4DB["getRels"]>[number];

function c4Relationships(
  rels: Rel[],
  page: string,
  { add, last }: { add: AddSurface; last: ReturnType<typeof lastText> },
): void {
  for (const [index, rel] of rels.entries()) {
    const name = `relationship ${rel.label.text}`;
    const themed = rel.textColor ?? "#444444";

    if (index === rels.length - 1) {
      last(name, themed, page, Boolean(rel.techn?.text));
    } else {
      add(name, themed);
    }
  }
}

// A group whose last text Material repaints: without a host, or when other
// texts precede it, the themed text remains too.
const lastText =
  (host: SurfaceContext["host"], add: AddSurface) =>
  (name: string, themed: string, background: string, others: boolean): void => {
    if (!host || others) {
      add(name, themed, background);
    }

    if (host) {
      add(`${name} last line`, host.text, background);
    }
  };

export async function eventmodelingSurfaces(ctx: SurfaceContext, add: AddSurface): Promise<void> {
  const { vars: v, source, page } = ctx;

  const ast = await mermaidParse("eventmodeling", source);
  const fillKeys = {
    ui: "emUiFill",
    pcr: "emProcessorFill",
    processor: "emProcessorFill",
    cmd: "emCommandFill",
    command: "emCommandFill",
    rmo: "emReadModelFill",
    readmodel: "emReadModelFill",
    evt: "emEventFill",
    event: "emEventFill",
  };
  const lanes = new Set();
  const laneFill = v.emSwimlaneBackgroundOdd ?? "rgb(250,250,250)";

  for (const frame of ast.frames) {
    if (!frame.entityIdentifier) {
      continue;
    }

    const lane = `${frame.modelEntityType}:${frame.entityIdentifier.split(".")[0]}`;

    lanes.add(lane);

    const fill = v[fillKeys[frame.modelEntityType]];

    if (!fill) {
      throw new Error(`eventmodeling entity type ${frame.modelEntityType} is not modeled`);
    }

    // A card's HTML text sets no colour, so it inherits the page's: Material's
    // typeset colour, or the initial black of GitHub's viewer page.
    add(frame.entityIdentifier, ctx.host?.pageText ?? "#000000", compositeOver(fill, compositeOver(laneFill, page)));
  }

  for (const lane of lanes) {
    // Material's text:not([class]):last-child rule reaches each lane title.
    add(`swimlane ${lane}`, ctx.host?.text ?? v.textColor, laneFill);
  }
}

type Block = ReturnType<BlockDB["getBlocksFlat"]>[number];

// A composite without a label draws no text. A composite's label is centred
// in it, under its children, so a child in the centre cell of its grid hides it.
function paintBlock(block: Block, label: (name: string) => void): void {
  rejectBlockStyles(block);

  if (block.type !== "composite" || (block.label && !centreCovered(block))) {
    label(block.label ?? block.id);
  }
}

function centreCovered(block: Block): boolean {
  const children = block.children ?? [];
  const columns = (block as { columns?: number }).columns;
  const across = columns && columns > 0 ? columns : children.length;
  const rows = Math.ceil(children.length / across);

  if (across % 2 === 0 || rows % 2 === 0) {
    return false;
  }

  // A child spanning several columns moves the cells, so the label is then
  // measured as visible.
  if (children.some((child) => ((child as { widthInColumns?: number }).widthInColumns ?? 1) !== 1)) {
    return false;
  }

  const centre = children[Math.floor(rows / 2) * across + Math.floor(across / 2)];

  return centre !== undefined && centre.type !== "space";
}

const blockFill = (block: Block, ctx: SurfaceContext): string =>
  block.type === "composite" ? withOpacity(ctx.vars.clusterBkg, 0.5) : (ctx.host?.nodeFill ?? ctx.vars.mainBkg);

function visibleBlock(block: Block): boolean {
  return block.id !== "root" && block.type !== "space";
}

function rejectBlockStyles(block: Block): void {
  if (block.styles?.length || block.classes?.length) {
    throw new Error("block custom styles are not modeled");
  }
}
