import { darken, lighten } from "khroma";
import type { GanttDB, JourneyDB, KanbanDB, TimelineDB } from "../../compat/types.ts";
import { alphaOf, brightened, compositeOver, withOpacity } from "../colors.ts";
import { isColourTheme, isHandDrawn, layered, type Shadow, shaded, shadowOf } from "../look.ts";
import type { AddSurface, SurfaceContext, ThemeVariables } from "../theme.ts";

export function ganttSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, page } = ctx;
  const db = ctx.db as GanttDB;

  const sections = db.getSections();
  const backgrounds = sections.map((section, i) => {
    const fill = i % 4 === 0 ? v.sectionBkgColor : i % 4 === 2 ? v.sectionBkgColor2 : v.altSectionBkgColor;
    const bg = compositeOver(withOpacity(fill, 0.2), page);

    add(`section ${section}`, v.titleColor, bg);

    return bg;
  });

  // Material's text:not([class]):last-child rule reaches each axis tick label.
  // Tick labels sit in .grid .tick groups drawn at 0.8 opacity.
  add("axis labels", withOpacity(ctx.host?.text ?? v.textColor, 0.8));

  for (const task of db.getTasks()) {
    const bg = backgrounds[Math.max(0, sections.indexOf(task.section))] ?? page;
    const fill = ganttFill(task, v);
    const text = task.crit || task.done || task.active ? v.taskTextDarkColor : v.taskTextColor;

    add(`task ${task.task} inside bar`, text, compositeOver(fill, bg));

    // Labels move outside short bars when the chart width changes. Both
    // reachable placements must remain readable for responsive diagrams.
    add(`task ${task.task} outside bar`, v.taskTextOutsideColor, bg);
  }
}

export function kanbanSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, page, host } = ctx;
  const db = ctx.db as KanbanDB;

  // Column n, counted from one, is .section-n, which Mermaid fills with
  // cScale(n + 1) lightened by 10 (darkened in a dark theme); a card is the
  // theme background over its column. Material's .cluster rect rule fills
  // every column, its .node rect rule lays a translucent card over it, and
  // .nodeLabel paints all their text. Under the neo look a column casts its
  // drop shadow; a card's node carries no data-look, so it casts none. Under
  // the handDrawn look a column is hatched in a path that Material's rule
  // misses and the section's rule strokes, while a card stays a classic rect.
  const nodes = db.getData().nodes;
  const groups = nodes.filter((node) => node.isGroup);
  const shadow = shadowOf(ctx.appearance, v);
  const hostColumn = isHandDrawn(ctx.appearance) ? undefined : host?.clusterFill;
  const columnOf = (id: string | undefined) => {
    const index = groups.findIndex((group) => group.id === id);

    return shaded(hostColumn ?? kanbanColumn(v, index + 1), page, shadow);
  };

  for (const node of nodes) {
    const column = columnOf(node.isGroup ? node.id : node.parentId);

    add(
      node.label ?? node.id,
      host?.text ?? v.textColor,
      node.isGroup ? column : compositeOver(host?.nodeFill ?? v.background, column),
    );
  }
}

const kanbanColumn = (v: ThemeVariables, section: number): string => {
  const fill = v[`cScale${section + 1}`];

  return v.darkMode ? darken(fill, 10) : lighten(fill, 10);
};

export function journeySurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, config } = ctx;
  const db = ctx.db as JourneyDB;

  const sections = db.getSections();
  const settings = { ...db.getConfig(), ...config.journey };

  // Material's .label rule paints the HTML text of foreignObject placement.
  const textAt = (i: number) =>
    settings.textPlacement === "fo"
      ? (ctx.host?.text ?? v.textColor)
      : (settings.sectionColours ?? ["#fff"])[i % (settings.sectionColours?.length ?? 1)];

  for (const [i, section] of sections.entries()) {
    add(section, textAt(i), v[`fillType${i % 8}`]);
  }

  for (const task of db.getTasks()) {
    const i = Math.max(0, sections.indexOf(task.section));

    add(task.task, textAt(i), v[`fillType${i % 8}`]);
  }

  for (const actor of db.getActors()) {
    add(`actor ${actor}`, v.textColor);
  }
}

// Node n of the renderer's count paints with cScale(n % limit) and its label
// with cScaleLabel(n % limit). Sections count from zero and their tasks and
// events share their number; without sections each task counts on unless
// multicolour is disabled. An event node is drawn under a brightness(120%)
// filter, glyphs and backdrop alike. Material's text:not([class]):last-child
// rule reaches every node's text.
// How Mermaid 12.4.0's timeline stylesheet paints section n's nodes. A redux
// theme paints each node in mainBkg, or in a colour theme its border palette
// colour, with nodeBorder text, and under the neo look draws it through its
// own SVG drop shadow: black at 6%, or white at 20% on a dark theme. Under
// the neo look a gradient theme's node rule fills every section with mainBkg.
// Other themes fill section n with cScale n and its cScaleLabel text.
function timelinePaint(ctx: SurfaceContext) {
  const { vars: v, appearance } = ctx;
  const redux = appearance.theme.includes("redux");
  const dark = appearance.theme.includes("dark");
  const palette = isColourTheme(appearance, v) ? (v.borderColorArray as string[]) : [];
  const gradient = !redux && appearance.look === "neo" && v.useGradient && appearance.theme !== "neutral";
  const shadow: Shadow | undefined =
    redux && appearance.look === "neo"
      ? { colour: dark ? "rgba(255, 255, 255, 0.2)" : "rgba(0, 0, 0, 0.06)", filter: "svg" }
      : undefined;

  const fill = (index: number): string | undefined => {
    if (redux) {
      return palette.length && !dark ? palette[index % palette.length] : v.mainBkg;
    }

    return gradient ? v.mainBkg : v[`cScale${index}`];
  };

  return {
    text: (index: number) =>
      ctx.host?.text ?? (redux ? v.nodeBorder : timelineLabel(v[`cScaleLabel${index}`], v.textColor)),

    // The node with its shadow, before an event's brightness filter and the page.
    fill: (index: number) => {
      const own = fill(index);

      return own === undefined ? undefined : layered(own, shadow);
    },
  };
}

export function timelineSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, config } = ctx;
  const db = ctx.db as TimelineDB;

  const sections = db.getSections();
  const limit = Number(v.THEME_COLOR_LIMIT ?? 12);
  const paint = timelinePaint(ctx);
  const node = (name: string, number: number, event = false) => {
    const index = number % limit;
    const text = paint.text(index);
    const fill = paint.fill(index);

    if (event && text !== undefined && fill !== undefined) {
      add(name, brightened(text, EVENT_BRIGHTNESS), brightened(fill, EVENT_BRIGHTNESS));
    } else {
      add(name, text, fill);
    }
  };

  for (const [i, section] of sections.entries()) {
    node(section, i);
  }

  const multicolour = !(config as { timeline?: { disableMulticolor?: boolean } }).timeline?.disableMulticolor;
  const numberOf = (task: { section: string }, i: number) =>
    sections.length ? Math.max(0, sections.indexOf(task.section)) : Number(multicolour) * i;

  for (const [i, task] of db.getTasks().entries()) {
    const number = numberOf(task, i);

    node(task.task, number);

    for (const event of task.events ?? []) {
      node(event, number, true);
    }
  }
}

const EVENT_BRIGHTNESS = 1.2;

function ganttFill(task: ReturnType<GanttDB["getTasks"]>[number], v: ThemeVariables): string {
  if (task.done) {
    return v.doneTaskBkgColor;
  }

  if (task.active) {
    return v.activeTaskBkgColor;
  }

  return task.crit ? v.critBkgColor : v.taskBkgColor;
}

// A label that is not a colour, such as inherit, leaves the root text fill.
const timelineLabel = (label: unknown, root: string | undefined): string | undefined =>
  isColour(label) ? label : root;

const isColour = (value: unknown): value is string => {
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
