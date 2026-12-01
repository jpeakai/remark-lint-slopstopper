import { compositeOver } from "./colors.ts";
import { pieSurfaces, quadrantChartSurfaces, radarSurfaces, xychartSurfaces } from "./surfaces/charts.ts";
import { architectureSurfaces, c4Surfaces, packetSurfaces, requirementSurfaces } from "./surfaces/models.ts";
import { ganttSurfaces, journeySurfaces, kanbanSurfaces, timelineSurfaces } from "./surfaces/planning.ts";
import { vennSurfaces } from "./surfaces/regions.ts";
import { sankeySurfaces } from "./surfaces/sankey.ts";
import { ishikawaSurfaces, railroadSurfaces, treemapSurfaces, treeViewSurfaces } from "./surfaces/trees.ts";
import { usecaseSurfaces } from "./surfaces/usecase.ts";
import type { AddSurface, SurfaceContext, TextSurface, ThemeVariables } from "./theme.ts";

// Each family's title paint on the page, where it differs from titleColor.
const PAGE_TITLES: Record<string, (vars: ThemeVariables, defaults: ThemeVariables) => string | undefined> = {
  pie: (vars) => vars.pieTitleTextColor ?? vars.titleColor,

  // Mermaid fills these titles with textColor, not titleColor.
  flowchart: (vars) => vars.textColor,
  classDiagram: (vars) => vars.textColor,
  stateDiagram: (vars) => vars.textColor,
  venn: (vars) => vars.vennTitleTextColor ?? vars.titleColor,
  quadrantChart: (vars) => vars.quadrantTitleFill ?? vars.titleColor,

  // A C4 title has no fill of its own and inherits the root text paint.
  c4: (vars) => vars.textColor,

  // These titles, and ishikawa's head, which its database reports as the
  // title, are unfilled root text.
  journey: (vars) => vars.textColor,
  timeline: (vars) => vars.textColor,
  ishikawa: (vars) => vars.textColor,
  packet: (vars) => vars.packet?.titleColor ?? "black",
  treemap: (vars) => vars.treemap?.titleColor ?? vars.titleColor,
};

export function titleSurface(
  kind: string,
  vars: ThemeVariables,
  defaults: ThemeVariables,
  page: string,
): Omit<TextSurface, "name"> {
  if (kind === "xychart") {
    const xy = { ...defaults.xyChart, ...vars.xyChart };

    return { foreground: xy.titleColor, background: xy.backgroundColor };
  }

  const paint = PAGE_TITLES[kind];

  return { foreground: paint ? paint(vars, defaults) : (vars.titleColor ?? vars.textColor), background: page };
}

type SurfaceAdapter = (ctx: SurfaceContext, add: AddSurface) => void | Promise<void>;

const ADAPTERS: Record<string, SurfaceAdapter> = {
  info: (ctx, add) => add("Mermaid version", ctx.vars.textColor),
  pie: pieSurfaces,
  gantt: ganttSurfaces,
  packet: packetSurfaces,
  treemap: treemapSurfaces,
  sankey: sankeySurfaces,
  ishikawa: ishikawaSurfaces,
  kanban: kanbanSurfaces,
  xychart: xychartSurfaces,
  radar: radarSurfaces,
  quadrantChart: quadrantChartSurfaces,
  requirement: requirementSurfaces,
  journey: journeySurfaces,
  timeline: timelineSurfaces,
  architecture: architectureSurfaces,
  c4: c4Surfaces,
  treeView: treeViewSurfaces,
  venn: vennSurfaces,
  usecase: usecaseSurfaces,
  railroad: railroadSurfaces,
  railroadEbnf: railroadSurfaces,
  railroadAbnf: railroadSurfaces,
  railroadPeg: railroadSurfaces,
};

// Adapters mirror Mermaid 12.4.0's renderer surfaces using its official DBs.
// Only the collector owns result storage, validation and canvas compositing.
export async function familySurfaces(ctx: SurfaceContext): Promise<TextSurface[] | null> {
  const adapter = ADAPTERS[ctx.kind];

  if (!adapter) {
    return null;
  }

  const out: TextSurface[] = [];
  const add: AddSurface = (name, foreground, background = ctx.page, line) => {
    if (/<[^>]+\b(?:style|color|bgcolor|fill)\s*=/i.test(name)) {
      throw new Error("inline HTML label styles are out of scope");
    }

    if (foreground === undefined || background === undefined) {
      throw new Error(`${ctx.kind} ${name} has unresolved theme colors`);
    }

    out.push({
      name,
      foreground,
      background: compositeOver(background, ctx.page),
      ...(line === undefined ? {} : { line }),
    });
  };

  await adapter(ctx, add);

  return out;
}
