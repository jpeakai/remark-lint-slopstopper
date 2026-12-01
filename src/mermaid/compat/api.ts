import type { MermaidConfig } from "mermaid";
import type { MermaidCore } from "../parsing/engine.ts";
import type { Diagram } from "./types.ts";

// Mermaid deprecates mermaidAPI but offers no public replacement for these
// capabilities, so this module is the only place that touches it. Retire it
// when Mermaid exposes a parsed diagram's database, the resolved site
// configuration and a diagram's resolved appearance through its supported API.

// A parsed diagram with its official database, as the renderer would build it.
export const diagramFromText = async (core: MermaidCore, source: string): Promise<Diagram> =>
  (await core.mermaidAPI.getDiagramFromText(source)) as unknown as Diagram;

// The configuration Mermaid has resolved, including derived theme variables.
export const siteConfig = (core: MermaidCore): MermaidConfig => core.mermaidAPI.getSiteConfig();

// The diagram ids whose configuration section has another name, from
// Mermaid 12.4.0's src/diagram-api/diagramConfigKeys.ts.
const CONFIG_KEY_ALIASES: Readonly<Record<string, string>> = {
  "flowchart-v2": "flowchart",
  "flowchart-elk": "flowchart",
  classDiagram: "class",
  stateDiagram: "state",
  xychart: "xyChart",
  railroadAbnf: "railroad",
  railroadEbnf: "railroad",
  railroadPeg: "railroad",
};

export type Appearance = { theme: string; look: string };

type Layer = Record<string, unknown> | undefined;

const LOOKS = new Set(["classic", "handDrawn", "neo"]);

// The theme and look Mermaid renders a diagram with. Mermaid 12 lets each
// diagram's configuration section carry its own theme and look, and its
// defaults set them per family, so a diagram's appearance is the first usable
// value, section before top level, from its front matter, then the viewer's
// initialisation, then Mermaid's own defaults. This mirrors resolveAppearance
// in Mermaid 12.4.0's src/config.ts, which it does not export; the values come
// from the engine's own defaults.
export function appearanceOf(
  core: MermaidCore,
  type: string,
  layers: readonly (MermaidConfig | undefined)[],
): Appearance {
  const section = CONFIG_KEY_ALIASES[type] ?? type;
  const themes = (value: unknown) => typeof value === "string" && (value === "null" || definesTheme(core, value));
  const usable = { theme: themes, look: (value: unknown) => typeof value === "string" && LOOKS.has(value) };
  const all = [...layers, core.mermaidAPI.defaultConfig as MermaidConfig] as Layer[];

  const read = (key: keyof Appearance): string => {
    for (const layer of all) {
      const own = layer?.[section] as Layer;
      const value = [own?.[key], layer?.[key]].find((candidate) => candidate !== undefined && usable[key](candidate));

      if (value !== undefined) {
        return value as string;
      }
    }

    return key === "theme" ? "default" : "classic";
  };

  return { theme: read("theme"), look: read("look") };
}

// Mermaid resolves a name it does not define to its default variables without
// complaint, so a theme other than `default` that resolves identically is unknown.
// The engine's theme registry is fixed once loaded, so each answer is kept.
const defined = new Map<string, boolean>();

export function definesTheme(core: MermaidCore, theme: string): boolean {
  if (theme === "default") {
    return true;
  }

  const known = defined.get(theme);

  if (known !== undefined) {
    return known;
  }

  const prior = siteConfig(core);

  try {
    core.initialize({ theme: "default" });

    const fallback = JSON.stringify(siteConfig(core).themeVariables);

    core.initialize({ theme: theme as NonNullable<MermaidConfig["theme"]> });

    const result = JSON.stringify(siteConfig(core).themeVariables) !== fallback;

    defined.set(theme, result);

    return result;
  } finally {
    core.initialize(prior);
  }
}
