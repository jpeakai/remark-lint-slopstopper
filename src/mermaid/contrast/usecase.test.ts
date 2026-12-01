import assert from "node:assert/strict";
import { test } from "node:test";
import { extractStats } from "../parsing/statistics.ts";
import { analyzeSurfaces } from "./analysis.ts";
import { GITHUB_CANVAS } from "./theme.ts";
import type { Viewer } from "./viewer.ts";

// Use case paint, as examples/scripts/browser/viewer.test.ts reads it from
// Chromium on both viewers.

const SOURCE = `usecase-beta
actor Buyer
systemBoundary shop["Shop"]
  Pay[Pay order] <<Core>>
  Track("Track parcel")
end
Buyer -- "starts" --> Pay
Pay ..> : include Track
note for Track "Daily"
json Order@{ "id": 7 }
Track --> Order`;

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

const light = async (source: string, viewer: Viewer) => {
  const analysis = await analyzeSurfaces(source, await extractStats(source), viewer);

  assert.deepEqual(analysis.unsupported, []);

  return new Map(
    analysis.surfaces
      .filter((surface) => surface.theme === "light")
      .map((surface) => [surface.name, `${surface.foreground} on ${surface.background}`]),
  );
};

test("each use case role takes its own theme colour on GitHub", async () => {
  const surfaces = await light(SOURCE, GITHUB);

  assert.equal(surfaces.get("Buyer"), "black on #ffffff");
  assert.equal(surfaces.get("Shop"), "#333 on #ffffde");
  assert.equal(surfaces.get("Pay order stereotype"), "#131300 on #ececff");
  assert.equal(surfaces.get("note Daily"), "black on #fff5ad");
  assert.equal(surfaces.get("Order id"), "#131300 on #ececff");
  assert.ok(surfaces.has("edge «include»"));
});

test("Material repaints use case text, but its role rules keep the colour theme's fills", async () => {
  const surfaces = await light(SOURCE, MATERIAL);

  // redux-color's palette fills the boundary and its role colour the bodies.
  assert.equal(surfaces.get("Shop"), `${HOST.text} on #fdf4ff`);
  assert.equal(surfaces.get("Track parcel"), `${HOST.text} on #f0fdfa`);
  assert.equal(surfaces.get("Pay order stereotype"), "#28253D on #f0fdfa");
  assert.equal(surfaces.get("edge starts"), `${HOST.edge} on ${HOST.canvas}`);
});

test("an authored use case fill is composited, and its colour yields to Material's label rule", async () => {
  const styled = `${SOURCE}\nstyle Pay fill:#7c2d1299,color:#ffffff`;

  assert.equal((await light(styled, GITHUB)).get("Pay order"), "#ffffff on #a0705b");
  assert.equal((await light(styled, MATERIAL)).get("Pay order")?.split(" on ")[0], HOST.text);
});

test("a business use case's stereotype is its own label, which Material repaints", async () => {
  const source = 'usecase-beta\nPay("Pay order")@{ business: true } <<Core>>';

  assert.equal((await light(source, GITHUB)).get("Pay order stereotype"), "#131300 on #ececff");
  assert.equal((await light(source, MATERIAL)).get("Pay order stereotype")?.split(" on ")[0], HOST.text);
});

test("a use case style the audit cannot model is reported", async () => {
  const source = `${SOURCE}\nstyle Pay fill:#ffffff,opacity:0.5`;

  const analysis = await analyzeSurfaces(source, await extractStats(source), GITHUB);

  assert.match(analysis.unsupported[0]?.reason ?? "", /usecase Pay has unsupported style properties opacity/);
});

test("use case relationships take their role line colours", async () => {
  const source = await analyzeSurfaces(SOURCE, await extractStats(SOURCE), MATERIAL);
  const lines = source.surfaces.filter((surface) => surface.kind === "connector" && surface.theme === "light");

  assert.ok(lines.some((surface) => surface.name.includes("Pay → Track line") && surface.foreground === "#38BDF8"));
  assert.ok(lines.some((surface) => surface.name.includes("arrowhead") && surface.foreground === HOST.edge));
});
