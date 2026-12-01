import { darken, lighten } from "khroma";
import type { GanttDB, GitGraphDB, JourneyDB, KanbanDB, TimelineDB, WardleyDB } from "../../compat/types.ts";
import { alphaOf, brightened, compositeOver, withOpacity } from "../colors.ts";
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

export function gitGraphSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, config } = ctx;
  const db = ctx.db as GitGraphDB;

  if (config.gitGraph?.showBranches !== false) {
    for (const [i, branch] of db.getBranchesAsObjArray().entries()) {
      // Material's text:not([class]):last-child rule reaches each branch label.
      add(`branch ${branch.name}`, ctx.host?.text ?? v[`gitBranchLabel${i % 8}`], v[`git${i % 8}`]);
    }
  }

  for (const commit of db.getCommitsArray()) {
    if (config.gitGraph?.showCommitLabel !== false) {
      add(`commit ${commit.id}`, v.commitLabelColor, withOpacity(v.commitLabelBackground, 0.5));
    }

    for (const tag of commit.tags ?? []) {
      add(`tag ${tag}`, v.tagLabelColor, v.tagLabelBackground);
    }
  }
}

export function kanbanSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, page, host } = ctx;
  const db = ctx.db as KanbanDB;

  // Column n, counted from one, is .section-n, which Mermaid fills with
  // cScale(n + 1) lightened by 10 (darkened in a dark theme); a card is the
  // theme background over its column. Material's .cluster rect rule fills
  // every column, its .node rect rule lays a translucent card over it, and
  // .nodeLabel paints all their text.
  const nodes = db.getData().nodes;
  const groups = nodes.filter((node) => node.isGroup);
  const columnOf = (id: string | undefined) => {
    const index = groups.findIndex((group) => group.id === id);

    return host ? compositeOver(host.clusterFill, page) : compositeOver(kanbanColumn(v, index + 1), page);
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
export function timelineSurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, config, host } = ctx;
  const db = ctx.db as TimelineDB;

  const sections = db.getSections();
  const limit = Number(v.THEME_COLOR_LIMIT ?? 12);
  const node = (name: string, number: number, event = false) => {
    const index = number % limit;
    const text = host?.text ?? timelineLabel(v[`cScaleLabel${index}`], v.textColor);
    const fill = v[`cScale${index}`];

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

// An anchor's label is drawn black, an evolved component's in evolutionStroke.
const wardleyLabel = (node: { className?: string }, options: ThemeVariables): string =>
  node.className === "anchor"
    ? "#000"
    : node.className === "evolved"
      ? options.evolutionStroke
      : options.componentLabelColor;

// An annotation's number sits in a white circle, and with an annotations box
// its text sits in a white box; both are axis text.
function wardleyAnnotations(data: ReturnType<WardleyDB["getWardleyData"]>, text: string, add: AddSurface): void {
  for (const annotation of data.annotations) {
    add(`annotation ${annotation.number}`, text, "white");

    if (data.annotationsBox && annotation.text) {
      add(`annotation ${annotation.text}`, text, "white");
    }
  }
}

export function wardleySurfaces(ctx: SurfaceContext, add: AddSurface): void {
  const { vars: v, defaults } = ctx;
  const db = ctx.db as WardleyDB;

  const options = { ...defaults.wardley, ...v.wardley };
  const data = db.getWardleyData();
  const background = options.backgroundColor;

  add("axes and stages", options.axisTextColor, background);

  for (const node of data.nodes) {
    add(node.label, wardleyLabel(node, options), background);
  }

  for (const note of data.notes) {
    add(`note ${note.text ?? note}`, options.axisTextColor, background);
  }

  wardleyAnnotations(data, options.axisTextColor, add);

  for (const link of data.links) {
    if (link.label) {
      add(link.label, options.axisTextColor, background);
    }
  }
}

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
