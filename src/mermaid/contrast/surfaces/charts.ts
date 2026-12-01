import type { PieDB, QuadrantDB, RadarDB, XYChartDB } from "../../compat/types.ts";
import { withOpacity } from "../colors.ts";
import type { AddSurface, SurfaceContext } from "../theme.ts";

export function pieSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, config } = ctx;
  const db = ctx.db as PieDB;

  let index = 1;
  const total = [...db.getSections().values()].reduce((sum, n) => sum + n, 0);

  for (const [label, value] of db.getSections()) {
    if (Math.round((value / total) * 100) > 0) {
      add(
        `slice ${label}`,
        v.pieSectionTextColor,
        withOpacity(v[`pie${index}`], config.pie?.highlightSlice === label ? 1 : v.pieOpacity),
      );

      if (config.pie?.highlightSlice === "hover") {
        add(`highlighted slice ${label}`, v.pieSectionTextColor, v[`pie${index}`]);
      }
    }

    // Material's text:not([class]):last-child rule reaches each legend label.
    add(`legend ${label}`, ctx.host?.text ?? v.pieLegendTextColor);
    index = (index % 12) + 1;
  }
}

export function xychartSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, defaults, config } = ctx;
  const db = ctx.db as XYChartDB;

  const options = {
    ...defaults.xyChart,
    ...v.xyChart,
    ...config.themeVariables?.xyChart,
  };
  const background = options.backgroundColor;
  const data = db.getXYChartData();
  const group = textGroup(ctx.host, add, background);

  if (data.title && config.xyChart?.showTitle !== false) {
    group("titleColor", options.titleColor, 1);
  }

  for (const axis of ["xAxis", "yAxis"] as const) {
    xychartAxis(axis, data, config, { group, options });
  }

  const bars = data.plots.filter((plot) => plot.type === "bar");

  if (config.xyChart?.showDataLabel && bars.length) {
    group("data labels", options.dataLabelColor, Math.max(...bars.map((plot) => plot.data.length)));
  }

  if (config.xyChart?.showLegend) {
    group("legend", options.legendTextColor, data.plots.length);
  }
}

type TextGroup = (name: string, themed: string | undefined, count: number) => void;

// Material's text:not([class]):last-child rule reaches a text that is alone in
// its group, and only the last of a group of several.
const textGroup =
  (host: SurfaceContext["host"], add: AddSurface, background: string): TextGroup =>
  (name, themed, count) => {
    if (host) {
      add(`${name} (last)`, host.text, background);
    }

    if (!host || count > 1) {
      add(name, themed, background);
    }
  };

function xychartAxis(
  axis: "xAxis" | "yAxis",
  data: ReturnType<XYChartDB["getXYChartData"]>,
  config: SurfaceContext["config"],
  { group, options }: { group: TextGroup; options: Record<string, string> },
): void {
  const axisData = data[axis];

  if (axisData?.title && config.xyChart?.[axis]?.showTitle !== false) {
    group(`${axis}TitleColor`, options[`${axis}TitleColor`], 1);
  }

  // A linear axis always draws several ticks.
  if (config.xyChart?.[axis]?.showLabel !== false) {
    group(
      `${axis}LabelColor`,
      options[`${axis}LabelColor`],
      axisData?.type === "band" ? axisData.categories.length : 2,
    );
  }
}

// Mermaid styles radar axis labels with CSS `color: axisColor`, which SVG
// text ignores; their glyphs inherit the root `fill` in textColor, as the
// legend's do.
export function radarSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v } = ctx;
  const db = ctx.db as RadarDB;

  for (const axis of db.getAxes()) {
    add(`axis ${axis.name ?? axis}`, v.textColor);
  }

  for (const curve of db.getCurves()) {
    add(`legend ${curve.name ?? "curve"}`, v.textColor);
  }
}

// Every quadrant chart text is alone in its group, so Material's
// text:not([class]):last-child rule paints all of them in its label colour.
export function quadrantChartSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const data = (ctx.db as QuadrantDB).getQuadrantData();

  for (const [i, quadrant] of data.quadrants.entries()) {
    if (quadrant.text?.text) {
      add(
        `quadrant ${i + 1}`,
        ctx.host?.text ?? ctx.vars[`quadrant${i + 1}TextFill`],
        ctx.vars[`quadrant${i + 1}Fill`],
      );
    }
  }

  for (const point of data.points) {
    quadrantPoint(point, data, ctx, add);
  }

  quadrantAxes(data, ctx, add);
}

type QuadrantData = ReturnType<QuadrantDB["getQuadrantData"]>;

function quadrantPoint(
  point: QuadrantData["points"][number],
  data: QuadrantData,
  ctx: SurfaceContext,
  add: AddSurface,
): void {
  if (!point.text?.text) {
    return;
  }

  const quadrant = data.quadrants.find(
    (q) => point.x >= q.x && point.x <= q.x + q.width && point.y >= q.y && point.y <= q.y + q.height,
  );
  const index = quadrant ? data.quadrants.indexOf(quadrant) + 1 : 0;

  add(
    `point ${point.text.text}`,
    ctx.host?.text ?? ctx.vars.quadrantPointTextFill,
    index ? ctx.vars[`quadrant${index}Fill`] : ctx.page,
  );
}

function quadrantAxes(data: QuadrantData, ctx: SurfaceContext, add: AddSurface): void {
  for (const axis of data.axisLabels ?? []) {
    if (!axis.text) {
      continue;
    }

    add(
      `axis ${axis.text}`,
      ctx.host?.text ?? (axis.rotation ? ctx.vars.quadrantYAxisTextFill : ctx.vars.quadrantXAxisTextFill),
    );
  }
}
