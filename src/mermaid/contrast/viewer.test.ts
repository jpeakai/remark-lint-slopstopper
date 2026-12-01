import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import contrastConnectorsBelowMinimum from "../../rules/mermaid/contrast-connectors-below-minimum.ts";
import contrastTextBelowAa from "../../rules/mermaid/contrast-text-below-aa.ts";
import { analyzeMermaid } from "../analyze.ts";
import { extractStats } from "../parsing/statistics.ts";
import { analyzeSurfaces } from "./analysis.ts";
import { resolveViewer } from "./viewer.ts";

const LIGHT = {
  canvas: "#ffffff",
  text: "#36464e",
  edge: "#36464e",
  nodeFill: "#526cfe1a",
  accent: "#526cfe",
  clusterFill: "#00000012",
  accentText: "#ffffff",
  line: "#5f6b7a",
  pageText: "#000000de",
};
const DARK = { ...LIGHT, canvas: "#1e2129", text: "#d5d8e2", edge: "#d5d8e2", clusterFill: "#e3e5ec1f" };

const material = (light: Record<string, string> = LIGHT, dark: Record<string, string> = DARK) => ({
  viewer: "mkdocs-material" as const,
  host: { light, dark },
});

const TEXT = { rules: [contrastTextBelowAa.id] };
const CONNECTORS = { rules: [contrastConnectorsBelowMinimum.id] };

const fenced = (body: string, config: Record<string, unknown> = {}) =>
  `\`\`\`mermaid\n---\nconfig: ${JSON.stringify(config)}\n---\n${body}\n\`\`\``;

const names = (findings: { message: string }[]) => findings.map((finding) => finding.message.split(":")[0]);

test("the github viewer keeps the existing canvas defaults and rejects host colours", () => {
  assert.deepEqual(resolveViewer({}), { name: "github", canvas: { light: "#ffffff", dark: "#0d1117" } });
  assert.throws(() => resolveViewer({ host: { light: LIGHT, dark: DARK } }), /only to the mkdocs-material viewer/);
  assert.throws(() => resolveViewer({ viewer: "confluence" as never }), /not github or mkdocs-material/);
});

test("mkdocs-material requires every measured anchor in both modes", () => {
  assert.throws(() => resolveViewer({ viewer: "mkdocs-material" }), /needs host.light with measured canvas, text/);
  assert.throws(() => resolveViewer(material({ ...LIGHT, edge: undefined } as never)), /host.light is missing edge/);
  assert.throws(
    () => resolveViewer(material({ ...LIGHT, accentText: undefined } as never)),
    /host.light is missing accentText/,
  );
  assert.throws(
    () => resolveViewer(material(LIGHT, { ...DARK, glow: "#fff" })),
    /host.dark.glow is not a known anchor/,
  );
  assert.throws(() => resolveViewer(material({ ...LIGHT, text: "inherit" })), /host.light.text is not a CSS colour/);
  assert.throws(() => resolveViewer(material({ ...LIGHT, canvas: "#ffffff80" })), /host.light.canvas is translucent/);
  assert.throws(() => resolveViewer({ ...material(), canvas: { light: "#fff" } }), /takes its canvas from host/);
  assert.deepEqual(resolveViewer(material()).canvas, { light: "#ffffff", dark: "#1e2129" });
});

test("host text beats authored theme variables and an HTML label's authored colour, while an inline fill beats the host", async () => {
  const pale = { ...LIGHT, text: "#dddddd" };
  const body = "flowchart LR\n  A --> B\n  style B fill:#ffffff,color:#000000";

  const findings = await analyzeMermaid(fenced(body, { themeVariables: { primaryTextColor: "#000000" } }), {
    ...TEXT,
    ...material(pale),
  });

  assert.deepEqual(new Set(names(findings)), new Set(["A", "B"]));
  assert.ok(
    findings.some((finding) =>
      /^B: text #dddddd resolves to #dddddd on #ffffff in the light theme/.test(finding.message),
    ),
  );
});

test("an SVG label keeps its authored colour over Material's label colour", async () => {
  const pale = { ...LIGHT, text: "#dddddd" };
  const body = "flowchart LR\n  A --> B\n  style B fill:#ffffff,color:#000000";

  const findings = await analyzeMermaid(fenced(body, { htmlLabels: false }), { ...TEXT, ...material(pale) });

  assert.deepEqual(names(findings), ["A"]);
});

test("a translucent host node fill is composited over the canvas before measuring", async () => {
  // The classic look casts no shadow under the node.
  const findings = await analyzeMermaid(fenced("flowchart LR\n  A", { look: "classic" }), {
    ...TEXT,
    ...material({ ...LIGHT, nodeFill: "rgba(0, 0, 0, 0.5)", text: "#808080" }),
  });

  assert.deepEqual(names(findings), ["A"]);
  assert.match(findings[0]?.message ?? "", /on #808080 in the light theme \(1\.00:1/);
});

test("Material renders unstyled families with the default theme in its dark palette too", async () => {
  const radar = fenced(
    'radar-beta\n  title Capability\n  axis a["Speed"], b["Cost"], c["Reach"]\n  curve now["Now"]{3,4,3}',
  );

  const github = await analyzeMermaid(radar, TEXT);

  const hosted = await analyzeMermaid(radar, { ...TEXT, ...material() });

  assert.ok(!github.some((finding) => finding.message.startsWith("diagram title")));
  assert.ok(hosted.some((finding) => /^diagram title: .* in the dark theme/.test(finding.message)));
});

test("every family Material restyles is measured in its colours, never reported unauditable", async () => {
  const pale = material({ ...LIGHT, text: "#eeeeee" });

  const findings = await analyzeMermaid(fenced('pie\n  title Orders\n  "Kept": 3'), { ...TEXT, ...pale });

  assert.ok(!findings.some((finding) => /cannot be audited/.test(finding.message)));
  assert.match(findings.find((finding) => finding.message.startsWith("legend Kept"))?.message ?? "", /text #eeeeee /);
});

test("a diagram's own themeCSS replaces Material's, so the host colours do not apply", async () => {
  const outlined = fenced('C4Context\n  Person(u, "User")', {
    themeCSS: "text { paint-order: stroke; stroke: #ffffff; stroke-width: 3px; stroke-linejoin: round; }",
  });

  const pale = await analyzeMermaid(outlined, { ...TEXT, ...material({ ...LIGHT, text: "#eeeeee", edge: "#eeeeee" }) });

  assert.deepEqual(pale, await analyzeMermaid(outlined, { ...TEXT, ...material() }));
  assert.ok(!pale.some((finding) => finding.message.includes("#eeeeee")));
});

test("Material repaints sequence groups and paints number badges in its accent text", async () => {
  // In the default theme, so no colour-theme palette fills the participant boxes.
  const grouped = fenced(
    "sequenceDiagram\n  box rgb(0,0,0) Shop\n  participant A\n  participant B\n  end\n  A->>B: hi",
    { theme: "default", look: "classic" },
  );
  const numbered = fenced("sequenceDiagram\n  autonumber\n  A->>B: hi", { theme: "default", look: "classic" });

  assert.deepEqual(await analyzeMermaid(grouped, { ...TEXT, ...material() }), []);

  // Material paints the badge in its edge colour, so white text fails on the light slate edge.
  assert.deepEqual(
    [...new Set(names(await analyzeMermaid(numbered, { ...TEXT, ...material() })))],
    ["sequenceNumberColor"],
  );
});

test("connectors take the host edge colour unless a link style sets one", async () => {
  const pale = { ...LIGHT, edge: "#eeeeee" };

  const findings = await analyzeMermaid(fenced("flowchart LR\n  A --> B\n  B --> C\n  linkStyle 1 stroke:#888888"), {
    ...CONNECTORS,
    ...material(pale),
  });

  assert.deepEqual([...new Set(names(findings))], ["edge A → B line", "edge A → B arrowhead"]);
});

test("the Material fixture fails only the sections that say so in both modes", async () => {
  const markdown = await readFile(new URL("../fixtures/mkdocs-material.md", import.meta.url), "utf8");
  const section = (offset: number) => [...markdown.slice(0, offset).matchAll(/^## (.+)$/gm)].at(-1)?.[1] ?? "";

  const findings = await analyzeMermaid(markdown, { ...material() });

  assert.deepEqual(
    [
      ...new Set(
        findings.map((finding) => `${section(finding.start)} | ${finding.message.match(/in the (\w+) theme/)?.[1]}`),
      ),
    ],
    [
      "Failing: a colour-theme cluster on the dark palette | dark",
      "Failing: colour-theme participant boxes on the dark palette | dark",
      "Failing: sequence arrowheads keep the theme on the dark palette | dark",
      "Failing: sequence frame labels in the accent colour | light",
      "Failing: sequence frame labels in the accent colour | dark",
      "Failing: a light radar on the dark palette | dark",
    ],
  );
});

// Material behaviour read from Chromium's paint of a Material page with
// Mermaid 12.4.0, by examples/scripts/browser/viewer.test.ts.
const DISTINCT = {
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

const hostSurfaces = async (source: string) =>
  (
    await analyzeSurfaces(source, await extractStats(source), resolveViewer(material(DISTINCT, DISTINCT)))
  ).surfaces.filter((surface) => surface.theme === "light");

test("Material paints state notes in its label colour, and class arrowheads keep the theme", async () => {
  const state = await hostSurfaces("stateDiagram-v2\n  A --> B\n  note right of A : editable");
  const note = state.find((surface) => surface.name.startsWith("note"));

  assert.equal(note?.foreground, DISTINCT.text);

  const classes = await hostSurfaces("classDiagram\n  Order --> Line");

  assert.deepEqual(
    classes.filter((surface) => surface.kind === "connector").map((surface) => [surface.name, surface.foreground]),
    [
      ["edge Order → Line line", DISTINCT.edge],
      ["edge Order → Line arrowhead", "#000000"],
    ],
  );
});

test("Material paints sequence number badges in its edge colour and arrowheads in the theme's", async () => {
  const surfaces = await hostSurfaces("sequenceDiagram\n  autonumber\n  A->>B: hi");

  assert.ok(
    surfaces.some((surface) => surface.name.startsWith("sequenceNumberColor") && surface.background === DISTINCT.edge),
  );
  assert.deepEqual(
    [
      ...new Set(
        surfaces.filter((surface) => surface.name.includes("(arrowhead)")).map((surface) => surface.foreground),
      ),
    ],
    ["#28253d"],
  );
});

test("Material repaints only the first C4 relationship line, the SVG line its bare line rule reaches", async () => {
  const surfaces = await hostSurfaces(
    'C4Context\n  System(a, "A")\n  System(b, "B")\n  System(c, "C")\n  Rel(a, b, "uses")\n  Rel(b, c, "pays")',
  );
  const connectors = surfaces.filter((surface) => surface.kind === "connector");

  assert.deepEqual(
    connectors.map((surface) => [surface.name, surface.foreground]),
    [
      ["relation a → b line", DISTINCT.line],
      ["relation a → b arrowhead", DISTINCT.edge],
      ["relation b → c line", "#444444"],
      ["relation b → c arrowhead", DISTINCT.edge],
    ],
  );
});
