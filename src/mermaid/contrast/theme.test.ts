import assert from "node:assert/strict";
import { test } from "node:test";
import contrastConnectorsBelowMinimum from "../../rules/mermaid/contrast-connectors-below-minimum.ts";
import contrastTextBelowAa from "../../rules/mermaid/contrast-text-below-aa.ts";
import { analyzeMermaid } from "../analyze.ts";
import { siteConfig } from "../compat/api.ts";
import { getMermaidCore } from "../parsing/engine.ts";
import { themeProblem } from "./theme.ts";

const WHITE = { light: "#ffffff", dark: "#ffffff" };

const pinned = (theme: string, body: string, themeVariables: Record<string, string> = {}) =>
  `\`\`\`mermaid\n---\nconfig: ${JSON.stringify({ theme, themeVariables })}\n---\n${body}\n\`\`\``;

// The theme names Mermaid 12.4.0 ships, read from its src/themes directory.
const ENGINE_THEMES = [
  "base",
  "dark",
  "default",
  "forest",
  "neutral",
  "neo",
  "neo-dark",
  "redux",
  "redux-dark",
  "redux-color",
  "redux-dark-color",
];

test("every theme the pinned engine ships is recognised, and unknown names are rejected", async () => {
  const mermaid = await getMermaidCore();

  for (const theme of ENGINE_THEMES) {
    assert.equal(themeProblem(mermaid, theme), null, theme);
  }

  assert.equal(themeProblem(mermaid, undefined), null);
  assert.equal(themeProblem(mermaid, "bogus"), "Mermaid does not define a bogus theme");
});

test("checking a theme restores Mermaid's configuration whether or not it is defined", async () => {
  const mermaid = await getMermaidCore();
  const prior = JSON.stringify(siteConfig(mermaid));

  themeProblem(mermaid, "neo-dark");

  assert.equal(JSON.stringify(siteConfig(mermaid)), prior);

  themeProblem(mermaid, "bogus");

  assert.equal(JSON.stringify(siteConfig(mermaid)), prior);
});

test("a formerly rejected engine theme is scored from its variables and overrides in both modes", async () => {
  const source = pinned("neo", "flowchart LR\n  A --> B", { lineColor: "#eeeeee" });

  const connectors = await analyzeMermaid(source, { rules: [contrastConnectorsBelowMinimum.id], canvas: WHITE });

  const text = await analyzeMermaid(source, { rules: [contrastTextBelowAa.id], canvas: WHITE });

  assert.deepEqual(
    connectors.map((finding) => finding.message.match(/in the (\w+) theme/)?.[1]),
    ["light", "light", "dark", "dark"],
  );
  assert.ok(connectors.every((finding) => finding.message.includes("stroke #eeeeee")));
  assert.ok(!text.some((finding) => /cannot be audited/.test(finding.message)), JSON.stringify(text));
});

test("an unknown theme reports an explicit unauditable error", async () => {
  const unknown = await analyzeMermaid(pinned("bogus", "flowchart LR\n  A --> B"), {
    rules: [contrastTextBelowAa.id],
  });

  assert.deepEqual(
    unknown.map((finding) => finding.message.split(". ")[0]),
    ["Contrast cannot be audited: Mermaid does not define a bogus theme"],
  );
});
