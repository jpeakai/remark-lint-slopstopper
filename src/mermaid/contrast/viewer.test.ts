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
    () => resolveViewer(material(LIGHT, { ...DARK, glow: "#fff" })),
    /host.dark.glow is not a known anchor/,
  );
  assert.throws(() => resolveViewer(material({ ...LIGHT, text: "inherit" })), /host.light.text is not a CSS colour/);
  assert.throws(() => resolveViewer(material({ ...LIGHT, canvas: "#ffffff80" })), /host.light.canvas is translucent/);
  assert.throws(() => resolveViewer({ ...material(), canvas: { light: "#fff" } }), /takes its canvas from host/);
  assert.deepEqual(resolveViewer(material()).canvas, { light: "#ffffff", dark: "#1e2129" });
});

test("host text beats authored theme variables, while inline styles beat the host", async () => {
  const pale = { ...LIGHT, text: "#dddddd" };
  const body = "flowchart LR\n  A --> B\n  style B fill:#ffffff,color:#000000";

  const findings = await analyzeMermaid(fenced(body, { themeVariables: { primaryTextColor: "#000000" } }), {
    ...TEXT,
    ...material(pale),
  });

  assert.deepEqual(names(findings), ["A"]);
  assert.match(findings[0]?.message ?? "", /text #dddddd .* in the light theme/);
});

test("a translucent host node fill is composited over the canvas before measuring", async () => {
  const findings = await analyzeMermaid(fenced("flowchart LR\n  A"), {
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

test("Material families it restyles without a model cannot be audited", async () => {
  const findings = await analyzeMermaid(fenced('pie\n  title Orders\n  "Kept": 3'), { ...TEXT, ...material() });

  assert.equal(findings.length, 1);
  assert.match(findings[0]?.message ?? "", /mkdocs-material restyles pie with CSS that is not modeled/);
});

test("Material repaints sequence groups and needs accentText only for numbered messages", async () => {
  const grouped = fenced(
    "sequenceDiagram\n  box rgb(0,0,0) Shop\n  participant A\n  participant B\n  end\n  A->>B: hi",
  );
  const numbered = fenced("sequenceDiagram\n  autonumber\n  A->>B: hi");
  const withoutBadgeText = material({ ...LIGHT, accentText: undefined } as never);

  assert.deepEqual(await analyzeMermaid(grouped, { ...TEXT, ...material() }), []);
  assert.deepEqual(names(await analyzeMermaid(numbered, { ...TEXT, ...withoutBadgeText })), [
    "Contrast cannot be audited for autonumber",
  ]);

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
      "Failing: sequence arrowheads keep the theme on the dark palette | dark",
      "Failing: sequence frame labels in the accent colour | light",
      "Failing: sequence frame labels in the accent colour | dark",
      "Failing: a light radar on the dark palette | dark",
    ],
  );
});

// Material behaviour read from Chromium's paint of a Material page with
// Mermaid 11.17.2, by examples/scripts/browser/viewer.test.ts.
const DISTINCT = {
  canvas: "#fdf6e3",
  text: "#1d4f2a",
  edge: "#8a3b12",
  nodeFill: "#0a7d7d26",
  accent: "#5b2a86",
  clusterFill: "#eadfce",
  accentText: "#fefae0",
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
      ["edge Order → Line arrowhead", "#333333"],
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
    ["#333333"],
  );
});
