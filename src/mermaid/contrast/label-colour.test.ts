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
