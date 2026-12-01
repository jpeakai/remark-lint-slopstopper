import Color from "colorjs.io";
import type { Appearance } from "../compat/api.ts";
import { alphaOf, compositeOver } from "./colors.ts";
import type { ThemeVariables } from "./theme.ts";

// What Mermaid 12's neo look and colour themes paint beyond theme variables.

// redux-color and redux-dark-color give each container, class, entity or
// requirement its own palette slot; other themes paint every item alike.
const COLOUR_THEMES = new Set(["redux-color", "redux-dark-color"]);

// The redux family of themes, which Mermaid 12.4.0's shapes style apart.
const REDUX_THEMES = new Set(["redux", "redux-dark", "redux-color", "redux-dark-color"]);

export const isReduxTheme = (appearance: Appearance): boolean => REDUX_THEMES.has(appearance.theme);

export const isColourTheme = (appearance: Appearance, vars: ThemeVariables): boolean =>
  COLOUR_THEMES.has(appearance.theme) && Array.isArray(vars.borderColorArray) && vars.borderColorArray.length > 0;

// The opaque box a colour theme gives an ER relationship label. Mermaid
// 12.4.0's ER stylesheet picks erEdgeLabelBackground by the theme's name
// alone, palette or none, for an HTML label's labelBkg and an SVG label's
// rect. A colour theme sets it after applying overrides, so it stays opaque.
export const erColourLabelBox = (appearance: Appearance, vars: ThemeVariables): string | undefined =>
  (COLOUR_THEMES.has(appearance.theme) && vars.erEdgeLabelBackground) || undefined;

// The fill of an SVG ER relationship label's box: a colour theme's own, and
// edgeLabelBackground under any other theme.
export const erLabelBox = (appearance: Appearance, vars: ThemeVariables): string =>
  erColourLabelBox(appearance, vars) || vars.edgeLabelBackground;

// The fill a colour theme's stylesheet gives a palette slot, or undefined when
// the theme has no background palette, as redux-dark-color has none.
export function slotFill(appearance: Appearance, vars: ThemeVariables, slot: number | undefined): string | undefined {
  const palette = vars.bkgColorArray as string[] | undefined;

  if (slot === undefined || !isColourTheme(appearance, vars) || !palette?.length) {
    return;
  }

  return palette[slot % palette.length];
}

// The drop shadow a shape casts under its own fill. A CSS drop-shadow()
// composites in sRGB. An SVG filter, Mermaid's url(#drop-shadow) and the
// sequence actors' own, composites in linear light through 8-bit buffers, as
// Chromium paints it, which shifts even an opaque shape's colour.
export interface Shadow {
  colour: string;
  filter: "css" | "svg";
}

// The 4px hard shadow Mermaid draws with an SVG filter: black or white at 6%.
export const svgShadow = (white: boolean): Shadow => ({
  colour: white ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.06)",
  filter: "svg",
});

// The neo look's shadow under node and container shapes: the theme's CSS
// drop-shadow colour, or for redux themes Mermaid's SVG drop shadow, white on
// a dark theme. The label sits well inside the shape, where the shadow covers
// the page.
export function shadowOf(appearance: Appearance, vars: ThemeVariables): Shadow | undefined {
  if (appearance.look !== "neo") {
    return;
  }

  const shadow = String(vars.dropShadow ?? "").trim();

  if (!shadow || shadow === "none") {
    return;
  }

  if (shadow.includes("url(#drop-shadow)")) {
    return svgShadow(appearance.theme.includes("dark"));
  }

  const colour = shadow.match(/drop-shadow\(\s*[-\d.]+px\s+[-\d.]+px\s+[-\d.]+px\s+(.+?)\s*\)\s*;?$/)?.[1];

  if (!colour) {
    throw new Error(`the theme's drop shadow ${shadow} is not modeled`);
  }

  return { colour, filter: "css" };
}

const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number): number => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const byte = (value: number): number => Math.round(Math.min(1, Math.max(0, value)) * 255);
const channels = (colour: string): number[] =>
  (new Color(colour).to("srgb").toGamut({ method: "clip" }).coords as number[]).map((c) =>
    Number.isFinite(c) ? c : 0,
  );

// The shape's fill and the shadow under it as Chromium's SVG filter paints
// them, before they reach the backdrop. The fill is rasterised premultiplied
// in eight-bit sRGB, converted to premultiplied linear light in eight bits,
// merged over the shadow and converted back to premultiplied eight-bit sRGB.
function filtered(fill: string, shadow: string): string {
  const alpha = byte(alphaOf(fill)) / 255;
  const cast = byte(alphaOf(shadow) * alpha) / 255;
  const out = alpha + cast * (1 - alpha);

  // A shape with no fill paints nothing through the filter.
  if (!out) {
    return "transparent";
  }

  const under = channels(shadow);
  const colour = channels(fill).map((c, i) => {
    const source = alpha ? byte(c * alpha) / 255 / alpha : 0;
    const linear = byte(toLinear(source) * alpha) / 255 + toLinear(under[i] ?? 0) * cast * (1 - alpha);

    return byte(toGamma(linear / out) * out) / 255 / out;
  });

  return new Color("srgb", colour as [number, number, number], out).toString();
}

// What a shape paints, its fill with the shadow it casts beneath, before it
// reaches the backdrop. A CSS shadow takes the fill's alpha in sRGB.
export function layered(fill: string, shadow: Shadow | undefined): string {
  if (!shadow) {
    return fill;
  }

  if (shadow.filter === "svg") {
    return filtered(fill, shadow.colour);
  }

  const alpha = alphaOf(fill);
  const cast = alphaOf(shadow.colour) * alpha;
  const out = alpha + cast * (1 - alpha);

  if (!out) {
    return "transparent";
  }

  const under = channels(shadow.colour);
  const colour = channels(fill).map((c, i) => (c * alpha + (under[i] ?? 0) * cast * (1 - alpha)) / out);

  return new Color("srgb", colour as [number, number, number], out).toString();
}

// A shape's fill over what lies behind it, with the shadow it casts between.
export const shaded = (fill: string, backdrop: string, shadow: Shadow | undefined): string =>
  compositeOver(layered(fill, shadow), backdrop);

// What a shape's SVG shadow paints past its edge, over what lies there: the
// black or white flood at the shadow's opacity times the shape's, in eight
// bits. A CSS drop-shadow() is blurred, so it fades out with no steady colour
// for text to sit on.
export function cast(fill: string, backdrop: string, shadow: Shadow | undefined): string | undefined {
  if (shadow?.filter !== "svg") {
    return;
  }

  const alpha = byte((alphaOf(shadow.colour) * byte(alphaOf(fill))) / 255) / 255;
  const flood = new Color(shadow.colour).to("srgb");

  flood.alpha = alpha;

  return compositeOver(flood.toString(), backdrop);
}

// The handDrawn look fills a shape with rough.js hatching: lines stroked in a
// pen, with gaps between them that show what lies behind. Text is measured
// over the flat colour of that pen (SLOP-0051), the colour the hatch strokes
// are painted. Rough.js draws plain paths where a classic shape may draw a
// rect, and a handDrawn node is a rough-node rather than a node, so the
// stylesheet rules that select .node or a rect, Material's among them, never
// reach a pen; a rule that selects a path does.
export const isHandDrawn = (appearance: Appearance): boolean => appearance.look === "handDrawn";

// The pen a colour theme's palette rule gives a container's hatching: the
// rule strokes every path of the container in the slot's border colour.
export function slotPen(appearance: Appearance, vars: ThemeVariables, slot: number | undefined): string | undefined {
  const palette = vars.borderColorArray as string[] | undefined;

  if (slot === undefined || !isColourTheme(appearance, vars) || !palette?.length) {
    return;
  }

  return palette[slot % palette.length];
}
