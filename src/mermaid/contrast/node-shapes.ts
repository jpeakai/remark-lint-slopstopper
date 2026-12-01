import { type Shadow, shaded } from "./look.ts";
import type { ThemeVariables } from "./theme.ts";

// What a flowchart node shape paints under its label, measured on Mermaid
// 12.4.0's shape library in Chromium. Every name a shape answers to is listed:
// its short name, its aliases and the internal name the flowchart parser gives
// its classic syntax.

// Shapes that drop their label and draw no text: a reader sees nothing of it.
const LABELLESS = new Set([
  "anchor",
  "bolt",
  "com-link",
  "lightning-bolt",
  "choice",
  "cross-circ",
  "summary",
  "crossed-circle",
  "f-circ",
  "junction",
  "filled-circle",
  "fork",
  "join",
  "forkJoin",
  "fr-circ",
  "stop",
  "framed-circle",
  "stateEnd",
  "hourglass",
  "collate",
  "sm-circ",
  "start",
  "small-circle",
  "stateStart",
]);

// Shapes whose label sits off their fill, on the backdrop behind the node. A
// brace is a stroke whose fill closes only its own curves, a BPMN event,
// gateway or data shape captions its glyph from below, a BPMN annotation sets
// its text beside an open bracket, and the state shape draws no box when a
// flowchart places it.
const OFF_FILL = new Set([
  "brace",
  "brace-l",
  "comment",
  "brace-r",
  "braces",
  "bpmn-start",
  "bpmn-intermediate",
  "bpmn-boundary",
  "bpmn-end",
  "bpmn-gateway",
  "bpmn-data",
  "bpmn-data-store",
  "bpmn-annotation",
  "state",
]);

// A double circle fills its outer and inner circle alike, each over the
// shadow it casts, so its label sits on the fill composited twice.
const LAYERS: Readonly<Record<string, number>> = {
  "dbl-circ": 2,
  "double-circle": 2,
  doublecircle: 2,
};

export const drawsLabel = (shape: string | undefined): boolean => !LABELLESS.has(shape ?? "");

// The colour of a shape's own printed glyph, when it prints one: the console
// shape's ">_" sits on its fill above the label, inline-styled in the theme's
// node border colour, or its line colour when the theme has none.
export const glyphColour = (shape: string | undefined, vars: ThemeVariables): string | undefined =>
  shape === "console" ? (vars.nodeBorder ?? vars.lineColor) : undefined;

// A node's Label Backdrop: each layer of its fill, with the shadow it casts,
// over what lies behind the node.
export function labelBackdrop(shape: string | undefined, fill: string, behind: string, shadow?: Shadow): string {
  if (OFF_FILL.has(shape ?? "")) {
    return behind;
  }

  let backdrop = behind;

  for (let layer = 0; layer < (LAYERS[shape ?? ""] ?? 1); layer++) {
    backdrop = shaded(fill, backdrop, shadow);
  }

  return backdrop;
}
