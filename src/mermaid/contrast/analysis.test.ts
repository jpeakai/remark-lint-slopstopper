import assert from "node:assert/strict";
import { test } from "node:test";
import Color from "colorjs.io";
import { siteConfig } from "../compat/api.ts";
import { getMermaidCore } from "../parsing/engine.ts";
import { extractStats } from "../parsing/statistics.ts";
import { analyzeSurfaces } from "./analysis.ts";
import { erColourLabelBox, erLabelBox } from "./look.ts";
import { GITHUB_CANVAS } from "./theme.ts";

const analyze = async (source: string) =>
  analyzeSurfaces(source, await extractStats(source), { name: "github", canvas: GITHUB_CANVAS });

test("surfaces expose kind, theme, colours and the authored source line", async () => {
  const source = "---\ntitle: Orders\n---\nflowchart TD\n  A[Api] --> B[Db]\n  style A fill:#000000,color:#ffffff";

  const analysis = await analyze(source);

  assert.deepEqual(analysis.unsupported, []);
  assert.deepEqual(
    analysis.surfaces.filter((surface) => surface.name === "A"),
    ["light", "dark"].map((theme) => ({
      kind: "label",
      name: "A",
      theme,
      foreground: "#ffffff",
      background: "#000000",
      line: 6,
    })),
  );
  assert.deepEqual(
    analysis.surfaces.filter((surface) => surface.kind === "title").map(({ theme, background }) => [theme, background]),
    [
      ["light", GITHUB_CANVAS.light],
      ["dark", GITHUB_CANVAS.dark],
    ],
  );
});

test("diagram-wide unsupported styling is explicit and yields no surfaces", async () => {
  const source = "---\nconfig:\n  themeCSS: '.node { fill: red }'\n---\nflowchart TD\n  A";

  const analysis = await analyze(source);

  assert.deepEqual(analysis, { surfaces: [], unsupported: [{ reason: "custom themeCSS is out of scope" }] });
});

test("declaration-level unsupported styling carries its selector and line", async () => {
  const source =
    "sequenceDiagram\n  participant A\n  participant C\n  box Aqua Shop\n  participant B\n  participant A\n  end\n  A->>B: hi";

  const analysis = await analyze(source);

  assert.deepEqual(analysis.unsupported, [
    {
      reason: "participant group Shop has members declared apart, so its painted extent cannot be measured",
      selector: "box",
      line: 1,
    },
  ]);
  assert.ok(analysis.surfaces.some((surface) => surface.name === "actorTextColor" && surface.theme === "dark"));
});

test("a failure after theme resolution restores Mermaid's site configuration", async () => {
  const mermaid = await getMermaidCore();
  const prior = JSON.stringify(siteConfig(mermaid));
  const source = [
    "---",
    "config:",
    "  theme: dark",
    "  themeVariables:",
    "    primaryColor: '#123456'",
    "---",
    "flowchart TD",
    "  A[\"<span style='color:red'>x</span>\"]",
  ].join("\n");

  const analysis = await analyze(source);

  assert.deepEqual(analysis.unsupported, [{ reason: "inline HTML label styles are out of scope" }]);
  assert.equal(JSON.stringify(siteConfig(mermaid)), prior);
});

// Expected colours below were read from Chromium's paint of Mermaid 12.4.0,
// by examples/scripts/browser/viewer.test.ts, not derived from the model.
const hex = (value: string) => new Color(value).to("srgb").toString({ format: "hex", collapse: false });

const paintOf = async (source: string, name: (surfaceName: string) => boolean) =>
  (await analyze(source)).surfaces
    .filter((surface) => surface.kind !== "connector" && name(surface.name))
    .map((surface) => [surface.theme, hex(surface.foreground), hex(surface.background)]);

test("an HTML edge label shows its paragraph box over the backdrop it crosses", async () => {
  const clustered = "flowchart LR\n  subgraph shop[Shop]\n    cart -->|checkout| pay\n  end";

  assert.deepEqual(await paintOf(clustered, (name) => name === "edge 0"), [
    ["light", "#333333", "#eaeae7"],

    // The edge runs under its own label, and the box lets a tenth of it through.
    ["light", "#333333", "#d6d6d6"],
    ["dark", "#cccccc", "#585858"],
  ]);
  assert.deepEqual(await paintOf("stateDiagram-v2\n  A --> B : submit", (name) => name.startsWith("edge")), [
    ["light", "#333333", "#ededed"],
    ["light", "#333333", "#c4c4c4"],
    ["dark", "#cccccc", "#585858"],
  ]);

  // The browser quantises the half-opacity backing to 8-bit channels.
  const [er] = await paintOf("erDiagram\n  ORDER ||--o{ LINE : contains", (name) => name.startsWith("edge"));
  const channels = (value: string) => (new Color(value).to("srgb").coords as number[]).map((c) => Math.round(c * 255));
  const painted = channels("#fcfff5");

  assert.deepEqual(er?.slice(0, 2), ["light", "#333333"]);
  assert.ok(channels(er?.[2] ?? "").every((value, index) => Math.abs(value - (painted[index] ?? 0)) <= 1));
});

test("an SVG ER relationship label sits on its theme's label box, and entity text takes textColor", async () => {
  const svg = (theme: string, overrides = "") =>
    `---\nconfig:\n  htmlLabels: false\n  theme: ${theme}\n${overrides}---\nerDiagram\n  ORDER ||--o{ LINE : contains`;
  const light = async (source: string, name: (surfaceName: string) => boolean) =>
    (await paintOf(source, name)).filter(([theme]) => theme === "light");
  const edge = (name: string) => name.startsWith("edge");

  // A colour theme's opaque erEdgeLabelBackground ignores an override, so no line shows through.
  const translucent = "  themeVariables:\n    erEdgeLabelBackground: '#1e3a8acc'\n";

  assert.deepEqual(await light(svg("redux-color", translucent), edge), [["light", "#28253d", "#ffffff"]]);
  assert.deepEqual(await light(svg("redux-dark-color"), edge), [["light", "#cccccc", "#16141f"]]);

  // Any other theme fills it with edgeLabelBackground at its own alpha, over the line.
  assert.deepEqual(await light(svg("default", "  themeVariables:\n    edgeLabelBackground: '#7c2d12cc'\n"), edge), [
    ["light", "#333333", "#965741"],
    ["light", "#333333", "#6d2e19"],
  ]);

  // The root rule fills SVG entity text with textColor, not the HTML label's nodeTextColor.
  assert.deepEqual(await light(svg("redux-dark-color"), (name) => name.includes("ORDER") && !edge(name)), [
    ["light", "#cccccc", "#0d0d16"],
  ]);
});

test("an HTML ER relationship label takes nodeTextColor, on a colour theme's opaque box in every look", async () => {
  const html = (theme: string, look: string) =>
    `---\nconfig:\n  look: ${look}\n  theme: ${theme}\n---\nerDiagram\n  ORDER ||--o{ LINE : contains`;
  const edges = async (source: string) =>
    (await paintOf(source, (name) => name.startsWith("edge"))).filter(([theme]) => theme === "light");

  for (const look of ["classic", "neo"]) {
    // The neo look's labelBkg rule never reaches the label's div, so the box stays opaque.
    assert.deepEqual(await edges(html("redux-dark-color", look)), [["light", "#e0dfdf", "#16141f"]]);

    // Any other theme backs it with tertiaryColor at half opacity, over the line.
    assert.deepEqual(await edges(html("redux-dark", look)), [
      ["light", "#e0dfdf", "#908f8f"],
      ["light", "#e0dfdf", "#767676"],
    ]);
  }
});

test("a colour theme picks its ER label box by name alone, palette or none", () => {
  const vars = { erEdgeLabelBackground: "#16141f", edgeLabelBackground: "#7c2d12" };

  assert.equal(erColourLabelBox({ theme: "redux-dark-color", look: "classic" }, vars), "#16141f");
  assert.equal(erColourLabelBox({ theme: "redux-dark", look: "neo" }, vars), undefined);
  assert.equal(erLabelBox({ theme: "redux-dark", look: "neo" }, vars), "#7c2d12");
});

test("class multiplicities are measured on the backdrop beside each end", async () => {
  const surfaces = await paintOf('classDiagram\n  Order "1" --> "many" Line : contains', (name) =>
    name.includes("multiplicity"),
  );

  assert.deepEqual(surfaces, [
    ["light", "#131300", "#ffffff"],
    ["light", "#131300", "#ffffff"],
    ["dark", "#e0dfdf", "#0d1117"],
    ["dark", "#e0dfdf", "#0d1117"],
  ]);
});

test("flowchart, class and state titles paint in textColor", async () => {
  for (const body of ["flowchart LR\n  A", "classDiagram\n  class A", "stateDiagram-v2\n  A"]) {
    assert.deepEqual(await paintOf(`---\ntitle: Orders\n---\n${body}`, (name) => name === "diagram title"), [
      ["light", "#333333", "#ffffff"],
      ["dark", "#cccccc", "#0d1117"],
    ]);
  }
});

test("GitHub paints a linked node in its accent unless the author sets a colour", async () => {
  const source =
    'flowchart LR\n  A --> B\n  click A href "https://example.com"\n  click B href "https://example.com"\n  style B color:#ff0000';

  assert.deepEqual(
    (await paintOf(source, (name) => ["A", "B"].includes(name))).map(([theme, foreground]) => [theme, foreground]),
    [
      ["light", "#0969da"],
      ["light", "#ff0000"],
      ["dark", "#4493f8"],
      ["dark", "#ff0000"],
    ],
  );
});

test("a styled ER entity's rows follow the paths its theme restyles", async () => {
  const entity = "erDiagram\n  ORDER {\n    string id\n    int total\n  }\n  NOTE {\n    string text\n  }";
  const styled = `${entity}\n  style ORDER fill:#1e3a8acc,color:#ffffff`;
  const light = async (source: string, name: (surfaceName: string) => boolean) =>
    (await paintOf(source, name)).filter(([theme]) => theme === "light");

  // A redux theme draws no row fills and restyles the box inline, so every row shows the box.
  assert.deepEqual(
    await light(`---\nconfig:\n  look: classic\n  theme: redux\n---\n${styled}`, (name) => name.includes("ORDER")),
    [
      ["light", "#ffffff", "#4b61a1"],
      ["light", "#ffffff", "#4b61a1"],
      ["light", "#ffffff", "#4b61a1"],
    ],
  );

  // Elsewhere the odd row keeps rowOdd and only the even row takes the fill, over the box.
  assert.deepEqual(await light(`---\nconfig:\n  look: classic\n---\n${styled}`, (name) => name.includes("ORDER")), [
    ["light", "#ffffff", "#4b61a1"],
    ["light", "#ffffff", "#ffffff"],
    ["light", "#ffffff", "#27428f"],
  ]);

  // An entity of one attribute has no even row.
  const rows = (await analyze(entity)).surfaces.filter((s) => s.theme === "light" && s.name.startsWith("NOTE"));

  assert.deepEqual(
    rows.map((surface) => surface.name),
    ["NOTE rowOdd"],
  );
});
