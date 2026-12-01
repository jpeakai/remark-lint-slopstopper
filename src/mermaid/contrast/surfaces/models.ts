import type { ArchitectureDB, C4DB, PacketDB, RequirementDB } from "../../compat/types.ts";
import { compositeOver } from "../colors.ts";
import { isHandDrawn, shaded, shadowOf, slotFill } from "../look.ts";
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
  const shadow = shadowOf(ctx.appearance, v);

  // Mermaid numbers palette slots over requirements, then elements.
  for (const [slot, item] of [...db.getRequirements().values(), ...db.getElements().values()].entries()) {
    if (item.cssStyles?.length || item.classes?.some((c) => c !== "default")) {
      throw new Error("requirement custom styles are not modeled");
    }

    // HTML labels take Mermaid's .label colour; Material's .node shape and
    // .nodeLabel rules repaint each box and its text, and a colour theme's
    // palette rule outranks Material's fill. The neo outline casts its shadow.
    // A handDrawn box hatches in mainBkg, a pen neither rule reaches.
    const fill = isHandDrawn(ctx.appearance)
      ? v.mainBkg
      : (slotFill(ctx.appearance, v, slot) ?? host?.nodeFill ?? v.requirementBackground);

    add(item.name, host?.text ?? v.nodeTextColor ?? v.textColor, shaded(fill, ctx.page, shadow));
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
