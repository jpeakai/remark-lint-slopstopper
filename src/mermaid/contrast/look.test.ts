import assert from "node:assert/strict";
import { test } from "node:test";
import Color from "colorjs.io";
import { extractStats } from "../parsing/statistics.ts";
import { analyzeSurfaces } from "./analysis.ts";
import { compositeOver } from "./colors.ts";
import { GITHUB_CANVAS } from "./theme.ts";
import type { Viewer } from "./viewer.ts";

// The handDrawn look, measured as the flat colour of each scribble's pen
// (SLOP-0047). examples/scripts/browser/viewer.test.ts checks every family
// against Chromium's paint on both viewers; these pin the rules it found.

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

const handDrawn = (body: string, config = "") => `---\nconfig:\n  look: handDrawn\n${config}---\n${body}`;

async function backdrops(source: string, viewer: Viewer, theme = "light"): Promise<Record<string, string>> {
  const analysis = await analyzeSurfaces(source, await extractStats(source), viewer);

  assert.deepEqual(analysis.unsupported, []);

  return Object.fromEntries(
    analysis.surfaces
      .filter((surface) => surface.theme === theme && surface.kind === "label")
      .map((surface) => [surface.name, hex(surface.background)]),
  );
}

const hex = (colour: string) => new Color(colour).to("srgb").toString({ format: "hex", collapse: false });

test("a handDrawn diagram is audited rather than reported as unmodelled", async () => {
  const source = handDrawn("flowchart LR\n  A[Cart] --> B[Pay]");

  const analysis = await analyzeSurfaces(source, await extractStats(source), GITHUB);

  assert.deepEqual(analysis.unsupported, []);
  assert.ok(analysis.surfaces.some((surface) => surface.name === "A"));
});

test("a node's pen is mainBkg, or its authored fill composited over its container's pen", async () => {
  const source = handDrawn(
    "flowchart LR\n  subgraph shop[Shop]\n    A[Cart] --> B[Pay]\n  end\n  style B fill:#1e3a8acc",
    "  theme: default\n",
  );

  const seen = await backdrops(source, GITHUB);

  assert.equal(seen.A, "#ececff");
  assert.equal(seen.shop, "#ffffde");
  assert.equal(seen.B, hex(compositeOver("#1e3a8acc", "#ffffde")));
});

test("Material's node and cluster rules miss a handDrawn pen", async () => {
  const source = handDrawn(
    'flowchart LR\n  subgraph shop[Shop]\n    A[Cart]\n  end\n  B[Pay]\n  click B href "https://example.com"',
    "  theme: default\n",
  );

  const seen = await backdrops(source, MATERIAL);

  assert.equal(seen.A, "#ececff");
  assert.equal(seen.B, "#ececff");
  assert.equal(seen.shop, "#ffffde");
});

test("a colour theme strokes a container's pen in its slot's border colour", async () => {
  const source = handDrawn("flowchart LR\n  subgraph shop[Shop]\n    A[Cart]\n  end", "  theme: redux-color\n");

  const seen = await backdrops(source, GITHUB);

  assert.equal(seen.shop, "#e879f9");
  assert.equal(seen.A, "#ffffff");
});

test("a handDrawn swimlane hatches only its title strip", async () => {
  const source = handDrawn(
    "swimlane-beta LR\n  subgraph Buyer\n    ask[Request return] -->|ship| pack[Pack parcel]\n  end",
    "  theme: default\n",
  );

  const analysis = await analyzeSurfaces(source, await extractStats(source), GITHUB);
  const light = analysis.surfaces.filter((surface) => surface.theme === "light");

  assert.equal(hex(light.find((surface) => surface.name === "Buyer")?.background ?? ""), "#ffffde");

  // The edge label's box sits over the page, not over the lane; its line is no backdrop (SLOP-0055).
  assert.deepEqual(
    light.filter((surface) => surface.name === "edge 0").map((surface) => hex(surface.background)),
    ["#ededed"],
  );
});

test("ER rows hatch in the theme's row colours, which a colour theme leaves unset", async () => {
  const source = handDrawn("erDiagram\n  ORDER {\n    string id\n    int total\n  }", "  theme: redux-color\n");

  const seen = await backdrops(source, MATERIAL);

  assert.deepEqual(new Set(Object.values(seen)), new Set(["#ffffff"]));
});

test("a Venn circle's pen is three times as opaque as its classic fill", async () => {
  const body = "venn-beta\nset Mobile: 70\nset Web: 65\nunion Mobile,Web: 25";

  const region = async (source: string) => {
    const analysis = await analyzeSurfaces(source, await extractStats(source), GITHUB);

    assert.deepEqual(analysis.unsupported, []);

    return new Color(
      analysis.surfaces.find((surface) => surface.theme === "light" && surface.name === "region Web")?.background ?? "",
    ).to("srgb");
  };

  const page = new Color(GITHUB_CANVAS.light).to("srgb");

  const pen = await region(handDrawn(body));

  const classic = await region(body);

  // Over the white page each channel's distance from white scales with opacity.
  for (const channel of [0, 1, 2]) {
    const away = (colour: Color) => (page.coords[channel] ?? 0) - (colour.coords[channel] ?? 0);

    assert.ok(Math.abs(away(pen) - 3 * away(classic)) < 0.01);
  }
});
