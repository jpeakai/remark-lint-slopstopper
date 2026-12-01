import type { MermaidConfig } from "mermaid";
import type { HostColours } from "./viewer.ts";

// What a label is drawn for, which decides the setting it reads.
export type LabelRole = "node" | "container" | "lane" | "edge";

// Mermaid 12.4.0 draws a label as HTML or as SVG text from a setting chosen
// by its role. A node reads the root htmlLabels alone. A container and an
// edge label read it through getEffectiveHtmlLabels, which falls back to the
// deprecated flowchart.htmlLabels, except a swimlane edge label, which
// Mermaid draws as a Label Node and so reads the node setting. A swimlane
// lane title reads only flowchart.htmlLabels.
export function drawsHtml(config: MermaidConfig, role: LabelRole): boolean {
  if (role === "node") {
    return config.htmlLabels ?? true;
  }

  if (role === "lane") {
    return config.flowchart?.htmlLabels ?? true;
  }

  return config.htmlLabels ?? config.flowchart?.htmlLabels ?? true;
}

// The authored colour a reader sees on a label, if any reaches it. Material's
// .nodeLabel p and .edgeLabel p rules colour the paragraph an HTML label
// wraps its text in, so they beat every colour the label would inherit, an
// !important style or class colour included. An SVG label carries its
// authored colour as an !important fill on the text, which no host rule beats.
export function authoredLabelColour(
  authored: string | undefined,
  html: boolean,
  host: HostColours | undefined,
): string | undefined {
  return host && html ? undefined : authored;
}
