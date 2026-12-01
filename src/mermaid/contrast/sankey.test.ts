import assert from "node:assert/strict";
import { test } from "node:test";
import contrastTextBelowAa from "../../rules/mermaid/contrast-text-below-aa.ts";
import { analyzeMermaid, PARSE_RULE } from "../analyze.ts";
import { extractStats } from "../parsing/statistics.ts";
import { analyzeSurfaces } from "./analysis.ts";
import { SANKEY_RECIPE } from "./surfaces/sankey.ts";
import { GITHUB_CANVAS } from "./theme.ts";
import type { Viewer } from "./viewer.ts";

// Sankey paint, as examples/scripts/browser/viewer.test.ts reads it from
// Chromium at every glyph pixel on both viewers. Expected colours are worked
// by hand: a native Ribbon at half opacity multiplies each channel c of what
// lies under it by 0.5 + 0.5 * r / 255, where r is the Ribbon's channel, and
// Chromium truncates the result to eight bits.

const TEXT = { rules: [contrastTextBelowAa.id] };
const GITHUB: Viewer = { name: "github", canvas: GITHUB_CANVAS };
const HOST = {
  canvas: "#fdf6e3",
  text: "#1d4f2a",
  edge: "#8a3b12",
  nodeFill: "#0a7d7d26",
  accent: "#5b2a86",
  clusterFill: "#eadfce",
  accentText: "#fefae0",
  line: "#4a6fa5",
  pageText: "#3d2b1f",
};
const MATERIAL: Viewer = {
  name: "mkdocs-material",
  canvas: { light: HOST.canvas, dark: HOST.canvas },
  host: { light: HOST, dark: HOST },
};

const sankey = (body: string, config: Record<string, unknown>) =>
  `---\nconfig: ${JSON.stringify(config)}\n---\nsankey-beta\n\n${body}`;
const grey = { themeVariables: { textColor: "#404040" } };

// The light-mode surfaces by label, each as "glyph on backdrop".
async function light(source: string, viewer: Viewer = GITHUB): Promise<Map<string, string>> {
  const analysis = await analyzeSurfaces(source, await extractStats(source), viewer);

  assert.deepEqual(analysis.unsupported, []);

  return new Map(
    analysis.surfaces
      .filter((surface) => surface.theme === "light" && surface.kind === "label")
      .map((surface) => [surface.name, `${surface.foreground} on ${surface.background}`]),
  );
}

test("a native Ribbon multiplies the label and the page under it", async () => {
  const surfaces = await light(sankey("A,B,10", { ...grey, sankey: { linkColor: "#ff8101" } }));

  // #404040 and #ffffff, each channel scaled by 1, 0.75294 and 0.50196.
  assert.equal(surfaces.get("A under A → B"), "#403020 on #ffc080");
});

test("a gradient Ribbon is measured at the worst colour across the label", async () => {
  const config = { ...grey, sankey: { nodeColors: { A: "#ffffff", B: "#000000" } } };

  const surfaces = await light(sankey("A,B,10", config));

  // Label A ends 61.5 units into the 580-unit run from white to black, and
  // label B at 573.5, where the Ribbon is 0.894 and 0.011 of white.
  assert.equal(surfaces.get("A under A → B"), "#3c3c3c on #f1f1f1");
  assert.equal(surfaces.get("B under A → B"), "#202020 on #808080");
});

test("nodes without a colour take Mermaid's Tableau palette in turn", async () => {
  const surfaces = await light(sankey("A,B,10\nB,C,10", { sankey: { linkColor: "target" } }));

  // C is the third node, so its Ribbon is Tableau's #e15759.
  assert.match(surfaces.get("B under B → C") ?? "", / on #f0abac$/);
});

test("the recipe blends a translucent Ribbon normally", async () => {
  const surfaces = await light(
    sankey("A,B,10", { ...grey, themeCSS: SANKEY_RECIPE, sankey: { linkColor: "#000000" } }),
  );

  // Black at 0.16 over #404040 and #ffffff.
  assert.equal(surfaces.get("A under A → B"), "#363636 on #d6d6d6");
});

test("Material paints the last legacy label in its label colour and restyles the nodes", async () => {
  const surfaces = await light(sankey("A,B,10", { sankey: { linkColor: "#ff8101" } }), MATERIAL);

  // #1d4f2a and the canvas #fdf6e3, multiplied as above.
  assert.equal(surfaces.get("B under A → B"), "#1d3b15 on #fdb971");
});

test("a label over a node rectangle is read against the node", async () => {
  const name = "Regionalwarehousedispatchandconsolidationcentre";

  const surfaces = await light(sankey(`${name},Hub,10\nHub,Door,10`, { sankey: { linkColor: "#ffffff" } }));

  // White Ribbons leave the page white. The label's box, an em for each of its
  // 50 characters, reaches past Hub's #f28e2c to Door's #e15759, which is darker.
  assert.equal(surfaces.get(name), "#333333 on #e15759");
});

test("the recipe is accepted ignoring comments, spacing and declaration order", async () => {
  for (const css of [SANKEY_RECIPE, "/* ribbons */ .link{stroke-opacity:0.16;mix-blend-mode:normal !important}"]) {
    assert.ok((await light(sankey("A,B,10", { themeCSS: css }))).size > 0, css);
  }
});

test("any other themeCSS is out of scope", async () => {
  for (const css of [
    SANKEY_RECIPE.replace("0.16", "0.3"),
    SANKEY_RECIPE.replace(" !important", ""),
    `${SANKEY_RECIPE} text { fill: red; }`,
    SANKEY_RECIPE.replace(".link", ".node"),
  ]) {
    const source = sankey("A,B,10", { themeCSS: css });

    const analysis = await analyzeSurfaces(source, await extractStats(source), GITHUB);

    assert.match(analysis.unsupported[0]?.reason ?? "", /^custom themeCSS is out of scope/, css);
  }
});

test("translucent node colours, zero volumes and crowded labels are measured", async () => {
  const translucent = { sankey: { linkColor: "target", nodeColors: { B: "#04785780" } } };
  const crowded = { sankey: { nodePadding: 0, height: 40 } };

  assert.ok((await light(sankey("A,B,10\nA,C,0", translucent))).size > 0);
  assert.ok((await light(sankey("A,B,-5\nA,C,5", {}))).size > 0);
  assert.ok((await light(sankey("A,B,1\nA,C,1\nA,D,1\nA,E,1\nA,F,1", crowded))).size > 0);
  assert.ok((await light(sankey("A,B,1", { sankey: { labelStyle: "outlined", linkColor: "source" } }))).size > 0);
});

test("a colour that is not a CSS colour is painted as the browser ignores it", async () => {
  const unstroked = await light(sankey("A,B,10", { ...grey, sankey: { linkColor: "nonsense" } }));

  const unstopped = await light(sankey("A,B,10", { ...grey, sankey: { nodeColors: { A: "nonsense" } } }));

  // An unknown stroke paints nothing, and an unknown gradient stop is black:
  // label A starts 6.5 units into the run from black to Tableau's first colour.
  assert.equal(unstroked.get("A"), "#404040 on #ffffff");
  assert.equal(unstopped.get("A under A → B"), "#202020 on #7f8080");
});

test("a circular flow is a render error, not an unauditable diagram", async () => {
  const findings = await analyzeMermaid(`\`\`\`mermaid\n${sankey("A,B,10\nB,A,5", {})}\n\`\`\``, TEXT);

  assert.deepEqual(
    findings.map((finding) => [finding.ruleId, finding.message.split(".")[0]]),
    [[PARSE_RULE, "Mermaid cannot render this diagram: circular link"]],
  );
});

test("a readable diagram passes in both themes", async () => {
  const config = { themeVariables: { textColor: "#000", mainBkg: "#fff" }, sankey: { labelStyle: "outlined" } };

  assert.deepEqual(await analyzeMermaid(`\`\`\`mermaid\n${sankey("A,B,10\nA,C,5", config)}\n\`\`\``, TEXT), []);
});
