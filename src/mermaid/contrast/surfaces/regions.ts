import { darken, isDark, lighten } from "khroma";
import type { VennDB } from "../../compat/types.ts";
import { compositeOver, withOpacity } from "../colors.ts";
import type { AddSurface, SurfaceContext } from "../theme.ts";

export function vennSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const db = ctx.db as VennDB;
  const sets = db.getCurrentSets() ?? [];

  if (db.getStyleData().length) {
    throw new Error("Venn style statements are not modeled");
  }

  for (const region of db.getSubsetData()) {
    // An intersection without a label of its own draws an empty text.
    if (region.sets.length > 1 && !(region as { label?: string }).label) {
      continue;
    }

    const key = [...region.sets].sort().join("|");
    const background = region.sets.reduce(
      (backing, id) => compositeOver(withOpacity(vennFill(id, sets, ctx), 0.1), backing),
      ctx.page,
    );

    add(`region ${key}`, vennText(region.sets, sets, ctx), background);
  }

  for (const text of db.getTextData()) {
    if (text.sets.length) {
      throw new Error("Venn positioned text overlap is not modeled");
    }

    add(text.label ?? text.id, ctx.vars.vennSetTextColor);
  }
}

function vennText(region: string[], sets: string[], ctx: SurfaceContext): string {
  if (region.length !== 1) {
    return ctx.vars.vennSetTextColor ?? ctx.vars.primaryTextColor;
  }

  const fill = vennFill(region[0] ?? "", sets, ctx);

  // Mermaid 11.17.2 derives circle labels with Khroma; intersection labels
  // instead use vennSetTextColor. Reuse its color operations exactly.
  return isDark(ctx.vars.background || "#f4f4f4") ? lighten(fill, 30) : darken(fill, 30);
}

const vennFill = (id: string, sets: string[], ctx: SurfaceContext): string =>
  ctx.vars[`venn${(sets.indexOf(id) % 8) + 1}`] || ctx.vars.primaryColor;
