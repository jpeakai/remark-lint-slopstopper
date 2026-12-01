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

// Every backdrop the analysis measures a label on, in light mode.
const backdrops = async (source: string, viewer: Viewer, name: string) => {
  const analysis = await analyzeSurfaces(source, await extractStats(source), viewer);

  assert.deepEqual(analysis.unsupported, []);

  return new Set(
    analysis.surfaces
      .filter((surface) => surface.theme === "light" && surface.name === name)
      .map((surface) => surface.background.toLowerCase()),
  );
};

const WIDE = (body: string, extra = "") =>
  `---\nconfig:\n  htmlLabels: false\n  look: classic\n  usecase:\n    wrappingWidth: 300\n---\nusecase-beta\n${body}${extra}`;
const TRACK = "Trackeveryparcelfromthewarehousetothedoor";

test("an SVG label is measured on its body, its wide outline, its boundary and, past them, the page", async () => {
  const source = WIDE(
    `actor Buyer\nsystemBoundary shop["Shop"]\n  Pay[Pay]\n  Track("${TRACK}")\nend\nBuyer --> Pay\nPay --> Track`,
    "\nstyle Track stroke:#7c2d12,stroke-width:8px\nstyle Buyer fill:#fde68a",
  );

  // Pay and Buyer lead to Track, so the layout places them, and Buyer's
  // authored fill, wholly before it.
  assert.deepEqual([...(await backdrops(source, GITHUB, TRACK))].sort(), ["#7c2d12", "#ececff", "#ffffde", "#ffffff"]);
});

test("an SVG label of an ellipse takes the svg root's text colour", async () => {
  const surfaces = await light(WIDE('Track("Track")'), GITHUB);

  assert.equal(surfaces.get("Track"), "#333 on #ececff");
});

test("top to bottom, an overflowing label is measured beside every shape the diagram paints", async () => {
  const source = WIDE(
    `direction TB\nactor Buyer\nactor Clerk@{ type: hollow }\nsystemBoundary shop["Shop"]\n  Pay[Pay]\n  Track("${TRACK}")\nend\nBuyer --> Pay\nPay --> Track\nnote for Pay "Daily"\njson Order@{ "id": 7 }\nTrack -- "ships" --> Order`,
    "\nstyle Buyer fill:#fde68a\nstyle shop stroke:#1d4ed8,stroke-width:6px\nstyle Order stroke-width:6px",
  );

  const github = await backdrops(source, GITHUB, TRACK);

  for (const colour of ["#fde68a", "#1d4ed8", "#fff5ad", "#ffffff"]) {
    assert.ok(github.has(colour), `${colour} in ${[...github]}`);
  }

  const material = await backdrops(source, MATERIAL, TRACK);

  // Material's node fill reaches every actor glyph, the hollow one too.
  assert.ok(material.has(HOST.canvas));
  assert.ok(material.size > 4);
});

test("a colour theme tints an actor glyph and a wide boundary outline beside an overflowing label", async () => {
  const source = WIDE(
    `direction TB\nactor Buyer\nsystemBoundary shop["Shop"]\n  Track("${TRACK}")\nend\nBuyer --> Track`,
    "\nstyle shop stroke-width:6px",
  ).replace("    wrappingWidth: 300", "    wrappingWidth: 300\n    colorScheme: rotate\n  theme: redux-color");

  assert.ok((await backdrops(source, GITHUB, TRACK)).size >= 3);
});

test("a neo rectangle's SVG shadow lies past its edge, under a label that runs over it", async () => {
  const source = WIDE(`Ship[Ship${TRACK}]`).replace("look: classic", "look: neo\n  theme: redux");

  // redux paints the body and the page white, and its shadow black at 6%.
  assert.deepEqual([...(await backdrops(source, GITHUB, `Ship${TRACK}`))].sort(), ["#f0f0f0", "#ffffff"]);
});

test("a stroke width that is not a length is reported", async () => {
  const source = WIDE('Track("Track")', "\nstyle Track stroke-width:thick");

  const analysis = await analyzeSurfaces(source, await extractStats(source), GITHUB);

  assert.match(analysis.unsupported[0]?.reason ?? "", /stroke-width thick is not a length in pixels/);
});

// An edge label over a translucent box: GitHub's default edgeLabelBackground
// is #e8e8e8 at 80%, so one layer over the page is #ededed and two are
// #e9e9e9; over the #7c2d12 line, #d2c3bd and #e4e1df.
const LABELLED = (html: boolean) =>
  `---\nconfig:\n  htmlLabels: ${html}\n---\nusecase-beta\nactor Buyer\nPay[Pay order]\nBuyer wide@-- "browses" --> Pay\nstyle wide stroke:#7c2d12,stroke-width:8px,color:#b91c1c`;

test("an SVG edge label sits on one layer of its box, over the page and its line", async () => {
  assert.deepEqual([...(await backdrops(LABELLED(false), GITHUB, "edge browses"))].sort(), ["#d2c3bd", "#ededed"]);
  assert.deepEqual([...(await backdrops(LABELLED(true), GITHUB, "edge browses"))].sort(), ["#e4e1df", "#e9e9e9"]);
});

test("an edge label never takes its edge's authored colour", async () => {
  for (const html of [true, false]) {
    const surfaces = await light(LABELLED(html), GITHUB);

    assert.equal(surfaces.get("edge browses")?.split(" on ")[0], "#131300");
  }
});

test("Material clears an SVG edge label's box and fills its text with its label colour", async () => {
  assert.deepEqual([...(await backdrops(LABELLED(false), MATERIAL, "edge browses"))].sort(), ["#7c2d12", HOST.canvas]);
  assert.equal((await light(LABELLED(false), MATERIAL)).get("edge browses")?.split(" on ")[0], HOST.text);
  assert.equal((await light(LABELLED(true), MATERIAL)).get("edge browses"), `${HOST.edge} on ${HOST.canvas}`);
});
