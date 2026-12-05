import type { MermaidConfig } from "mermaid";
import { type Appearance, appearanceOf, definesTheme, siteConfig } from "../compat/api.ts";
import type { DiagramDB } from "../compat/types.ts";
import type { MermaidCore } from "../parsing/engine.ts";
import type { StyleDirective } from "../styling/types.ts";
import { alphaOf } from "./colors.ts";
import type { HostColours } from "./viewer.ts";

export type ThemeVariables = MermaidConfig["themeVariables"];
export interface TextSurface {
  name: string;
  foreground: string;
  background: string;
  line?: number;

  // A Host Default Surface: the viewer's theme gives both colours, and no
  // styling the fence may state changes them (SLOP-0054).
  hostDefault?: true;
}
export interface SurfaceContext {
  kind: string;
  db: DiagramDB;
  vars: ThemeVariables;
  defaults: ThemeVariables;
  config: MermaidConfig;
  source: string;
  page: string;

  // The theme and look Mermaid renders this diagram with in this mode.
  appearance: Appearance;

  // The mkdocs-material host anchors for this mode; absent for other viewers.
  host?: HostColours | undefined;

  // The diagram's style statements, as its family's style reader resolves them.
  directives?: readonly StyleDirective[];
}

// A surface the adapter found: its text colour, the colour behind it, and the
// diagram-relative line of the style statement that set either, when one did.
export type AddSurface = (name: string, foreground: string | undefined, background?: string, line?: number) => void;

// Shared host canvas validation and Mermaid theme transactions.

export type Theme = "light" | "dark";

const isColour = (value: unknown): boolean => {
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

// Whether a fence states any theme colour: a named theme, its own themeCSS,
// or a colour for any theme variable. A fence that states none leaves every
// theme default to the host (SLOP-0054).
export const statesThemeColour = (config: MermaidConfig): boolean =>
  config.theme !== undefined ||
  config.themeCSS !== undefined ||
  Object.values(config.themeVariables ?? {}).some(isColour);

export type Canvas = Readonly<Record<Theme, string>>;

export const GITHUB_CANVAS: Canvas = { light: "#ffffff", dark: "#0d1117" };

export const THEMES: readonly Theme[] = ["light", "dark"];

export const canvasColourProblem = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return "is not a colour string";
  }

  let alpha: number;

  try {
    alpha = alphaOf(value);
  } catch {
    return "is not a CSS colour";
  }

  return alpha < 1 ? "is translucent, and a page canvas must be opaque" : null;
};

// Why an authored theme cannot be audited, or null when it can.
export function themeProblem(mermaid: MermaidCore, theme: string | undefined): string | null {
  if (theme === undefined) {
    return null;
  }

  return definesTheme(mermaid, theme) ? null : `Mermaid does not define a ${theme} theme`;
}

// What one viewer mode renders a diagram with: Mermaid's theme and look, and
// the theme variables that theme derives with the diagram's overrides.
export interface ModeTheme extends Appearance {
  vars: ThemeVariables;
}

// Each viewer mode initialises Mermaid with its own configuration, and the
// engine resolves the theme and look of this diagram's family from it, the
// diagram's front matter and its own per-family defaults.
export function resolveThemes(
  mermaid: MermaidCore,
  config: MermaidConfig,
  type: string,
  modes: Readonly<Record<Theme, MermaidConfig>>,
): { themes: Record<Theme, ThemeVariables>; modes: Record<Theme, ModeTheme>; defaults: ThemeVariables } {
  const prior = siteConfig(mermaid);
  const themes = {} as Record<Theme, ThemeVariables>;
  const resolved = {} as Record<Theme, ModeTheme>;

  try {
    mermaid.initialize({ theme: "default" });

    const defaults = siteConfig(mermaid).themeVariables;

    for (const theme of THEMES) {
      const appearance = appearanceOf(mermaid, type, [config, modes[theme]]);

      mermaid.initialize({
        ...structuredClone(modes[theme]),
        ...structuredClone(config),
        theme: appearance.theme as NonNullable<MermaidConfig["theme"]>,
        themeVariables: { ...modes[theme].themeVariables, ...config.themeVariables },
      });
      themes[theme] = { ...(siteConfig(mermaid).themeVariables as ThemeVariables) };
      resolved[theme] = { ...appearance, vars: themes[theme] };
    }

    return { themes, modes: resolved, defaults };
  } finally {
    mermaid.initialize(prior);
  }
}
