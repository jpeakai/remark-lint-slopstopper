import assert from "node:assert/strict";
import { test } from "node:test";
import Color from "colorjs.io";
import { extractStats } from "../parsing/statistics.ts";
import { analyzeSurfaces } from "./analysis.ts";
import { GITHUB_CANVAS } from "./theme.ts";

// Label backdrops of flowchart shapes, as examples/scripts/browser/viewer.test.ts
// reads them from Chromium. A #00000080 fill passes 127 of every 255 units,
// rounded to eight bits at each layer as a browser does: over the white page
// it is #7f7f7f in one layer, #3f3f3f in two and #1f1f1f in three.

const hex = (value: string) => new Color(value).to("srgb").toString({ format: "hex", collapse: false });

async function lightLabels(shape: string) {
  const source = `---\nconfig:\n  theme: default\n  look: classic\n---\nflowchart LR\n  n["Order"]@{ shape: ${shape} }\n  style n fill:#00000080`;

  const analysis = await analyzeSurfaces(source, await extractStats(source), { name: "github", canvas: GITHUB_CANVAS });

  assert.deepEqual(analysis.unsupported, [], shape);

  return analysis.surfaces
    .filter((surface) => surface.theme === "light" && surface.kind === "label")
    .map((surface) => ({
      name: surface.name,
      foreground: hex(surface.foreground),
      background: hex(surface.background),
    }));
}

test("a single-layer shape's label sits on its fill composited once", async () => {
  for (const shape of ["rect", "stadium", "doc", "lin-rect", "tag-doc"]) {
    assert.deepEqual(await lightLabels(shape), [{ name: "n", foreground: "#333333", background: "#7f7f7f" }], shape);
  }
});

test("a double circle's label sits on its fill composited twice", async () => {
  for (const shape of ["dbl-circ", "double-circle"]) {
    assert.deepEqual(await lightLabels(shape), [{ name: "n", foreground: "#333333", background: "#3f3f3f" }], shape);
  }
});

test("a classic double circle composites twice inside a translucent container", async () => {
  const source =
    "---\nconfig:\n  theme: default\n  look: classic\n---\nflowchart LR\n  subgraph box[Box]\n    n(((Order)))\n  end\n  style box fill:#00000080\n  style n fill:#00000080";

  const analysis = await analyzeSurfaces(source, await extractStats(source), { name: "github", canvas: GITHUB_CANVAS });
  const node = analysis.surfaces.find((surface) => surface.theme === "light" && surface.name === "n");

  assert.equal(hex(node?.background ?? ""), "#1f1f1f");
});

test("braces and BPMN captions set the label on the backdrop behind the node", async () => {
  for (const shape of ["brace", "comment", "brace-r", "braces", "bpmn-start", "bpmn-data-store", "bpmn-annotation"]) {
    assert.deepEqual(await lightLabels(shape), [{ name: "n", foreground: "#333333", background: "#ffffff" }], shape);
  }
});

test("shapes that drop their label measure no text", async () => {
  for (const shape of ["hourglass", "bolt", "cross-circ", "f-circ", "fork", "sm-circ", "fr-circ", "anchor", "choice"]) {
    assert.deepEqual(await lightLabels(shape), [], shape);
  }
});

test("the console shape's glyph is measured in the theme's node border colour on its fill", async () => {
  assert.deepEqual(await lightLabels("console"), [
    { name: "n", foreground: "#333333", background: "#7f7f7f" },
    { name: "n glyph", foreground: "#9370db", background: "#7f7f7f" },
  ]);
});

test("a flowchart note paints as a node, and a composite ignores its style statement", async () => {
  assert.deepEqual(await lightLabels("note"), [{ name: "n", foreground: "#333333", background: "#7f7f7f" }]);
  assert.deepEqual(await lightLabels("composite"), [{ name: "n", foreground: "#333333", background: "#ececff" }]);
});
