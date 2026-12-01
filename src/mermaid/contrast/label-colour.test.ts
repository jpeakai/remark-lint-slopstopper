import assert from "node:assert/strict";
import { test } from "node:test";
import contrastTextBelowAa from "../../rules/mermaid/contrast-text-below-aa.ts";
import { analyzeMermaid } from "../analyze.ts";
import { authoredLabelColour, drawsHtml } from "./label-colour.ts";

const HOST = {
  canvas: "#ffffff",
  text: "#36464e",
  edge: "#526cfe",
  nodeFill: "#526cfe1a",
  accent: "#526cfe",
  clusterFill: "#00000012",
  accentText: "#ffffff",
  line: "#5f6b7a",
  pageText: "#000000de",
};

test("a node label reads only the root htmlLabels", () => {
  assert.equal(drawsHtml({}, "node"), true);
  assert.equal(drawsHtml({ htmlLabels: false }, "node"), false);
  assert.equal(drawsHtml({ flowchart: { htmlLabels: false } }, "node"), true);
});

test("container and edge labels fall back to the deprecated flowchart.htmlLabels", () => {
  for (const role of ["container", "edge"] as const) {
    assert.equal(drawsHtml({ flowchart: { htmlLabels: false } }, role), false);
    assert.equal(drawsHtml({ htmlLabels: true, flowchart: { htmlLabels: false } }, role), true);
    assert.equal(drawsHtml({ htmlLabels: false }, role), false);
  }
});

test("a swimlane lane title reads only flowchart.htmlLabels", () => {
  assert.equal(drawsHtml({ htmlLabels: false }, "lane"), true);
  assert.equal(drawsHtml({ flowchart: { htmlLabels: false } }, "lane"), false);
});

test("Material's label colour replaces an authored colour only on an HTML label", () => {
  assert.equal(authoredLabelColour("#b91c1c", true, HOST), undefined);
  assert.equal(authoredLabelColour("#b91c1c", false, HOST), "#b91c1c");
  assert.equal(authoredLabelColour("#b91c1c", true, undefined), "#b91c1c");
});

const fenced = (body: string) => `\`\`\`mermaid\n${body}\n\`\`\``;
const TEXT = { rules: [contrastTextBelowAa.id] };

test("a requirement's authored fill and colour are measured on github", async () => {
  const body = "requirementDiagram\n  requirement r {\n    id: 1\n  }\n  style r fill:#ffffff,color:#eeeeee";

  const findings = await analyzeMermaid(fenced(body), TEXT);

  assert.ok(findings.some((finding) => /^r: text #eeeeee resolves to #eeeeee on #ffffff/.test(finding.message)));
});

test("a requirement's authored colour gives way to Material's on an HTML label", async () => {
  const body = "requirementDiagram\n  requirement r {\n    id: 1\n  }\n  style r fill:#ffffff,color:#eeeeee";
  const host = { light: HOST, dark: { ...HOST, canvas: "#1e2129" } };

  const findings = await analyzeMermaid(fenced(body), { ...TEXT, viewer: "mkdocs-material", host });

  assert.ok(!findings.some((finding) => finding.message.startsWith("r:")));
});

test("a requirement style the model cannot paint is reported, not guessed", async () => {
  const body = "requirementDiagram\n  requirement r {\n    id: 1\n  }\n  style r font-style:italic";

  const findings = await analyzeMermaid(fenced(body), TEXT);

  assert.ok(findings.some((finding) => /unsupported style properties font-style/.test(finding.message)));
});

// A swimlane draws each edge label as a Label Node in a lane on the edge's
// route (issue #69), so these lanes are filled distinctly from the page.
const lanes = (head: string, links: string) =>
  `${head}swimlane-beta LR\n  subgraph A\n    a1[One] -->|near| a2[Two]\n  end\n  subgraph B\n    b1[Three]\n  end\n  subgraph C\n    c1[Four]\n  end\n  a2 -->|far| c1\n  style A fill:#fafafa\n  style B fill:#f5f5f5\n  style C fill:#f0f0f0\n${links}`;
const SVG = "---\nconfig:\n  htmlLabels: false\n---\n";
const DEPRECATED = "---\nconfig:\n  flowchart:\n    htmlLabels: false\n---\n";

const backdropsOf = async (body: string, edge: string, options = {}) => {
  const findings = await analyzeMermaid(fenced(body), { ...TEXT, ...options });
  const pattern = new RegExp(`^${edge}: text #eeeeee resolves to #eeeeee on (#[0-9a-f]{6}) in the light theme`);

  return new Set(findings.flatMap((finding) => finding.message.match(pattern)?.[1] ?? []));
};

test("a swimlane's SVG edge label has no box, so its text sits straight on its lane", async () => {
  const backdrops = await backdropsOf(lanes(SVG, "  linkStyle 0 color:#eeeeee"), "edge 0");

  assert.deepEqual(backdrops, new Set(["#fafafa"]));
});

test("a swimlane edge label reads only the root htmlLabels, as a node label does", async () => {
  // The paragraph's rgba(232, 232, 232, 0.8) over the #fafafa lane and over the #333333 line.
  const backdrops = await backdropsOf(lanes(DEPRECATED, "  linkStyle 0 color:#eeeeee"), "edge 0");

  assert.deepEqual(backdrops, new Set(["#ececec", "#c4c4c4"]));
});

test("a label crossing swimlanes is measured on every lane its edge runs through, never the page", async () => {
  const backdrops = await backdropsOf(lanes(SVG, "  linkStyle 1 color:#eeeeee !important"), "edge 1");

  assert.deepEqual(backdrops, new Set(["#fafafa", "#f5f5f5", "#f0f0f0"]));
});

test("a swimlane edge label takes only its first link style", async () => {
  const later = await backdropsOf(lanes(SVG, "  linkStyle 0 stroke:#000000,color:#eeeeee"), "edge 0");

  const first = await backdropsOf(lanes(SVG, "  linkStyle 0 color:#eeeeee,stroke:#000000"), "edge 0");

  assert.deepEqual(later, new Set());
  assert.deepEqual(first, new Set(["#fafafa"]));
});

test("on Material a swimlane's SVG edge label keeps its authored colour on its lane", async () => {
  const host = { light: HOST, dark: { ...HOST, canvas: "#1e2129" } };
  const options = { viewer: "mkdocs-material", host };

  const svg = await backdropsOf(lanes(SVG, "  linkStyle 0 color:#eeeeee"), "edge 0", options);

  const html = await backdropsOf(lanes(DEPRECATED, "  linkStyle 0 color:#eeeeee"), "edge 0", options);

  // On its lane and on the line, which Material strokes in its edge colour.
  assert.deepEqual(svg, new Set(["#fafafa", "#526cfe"]));
  assert.deepEqual(html, new Set());
});

test("with automatic lane ordering a crossing label is measured on every lane", async () => {
  const head = "---\nconfig:\n  htmlLabels: false\n  swimlane:\n    automaticLaneOrdering: true\n---\n";

  const backdrops = await backdropsOf(lanes(head, "  b1 -->|back| a1\n  linkStyle 2 color:#eeeeee"), "edge 2");

  assert.deepEqual(backdrops, new Set(["#fafafa", "#f5f5f5", "#f0f0f0"]));
});

test("a node outside every lane sits in a Default Lane drawn before the others", async () => {
  const body = lanes(SVG, "  out[Outside] -->|in| b1\n  linkStyle 2 color:#eeeeee");

  const backdrops = await backdropsOf(body, "edge 2");

  // The Default Lane takes the theme's #ffffde cluster fill; lane C lies beyond the target.
  assert.deepEqual(backdrops, new Set(["#ffffde", "#fafafa", "#f5f5f5"]));
});

test("a label on an edge into a lane itself is measured on the lanes up to that lane", async () => {
  const backdrops = await backdropsOf(lanes(SVG, "  a1 -->|hand| B\n  linkStyle 2 color:#eeeeee"), "edge 2");

  assert.deepEqual(backdrops, new Set(["#fafafa", "#f5f5f5"]));
});
