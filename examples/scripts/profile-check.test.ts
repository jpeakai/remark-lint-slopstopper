import assert from "node:assert/strict";
import { test } from "node:test";
import { diagramType, fenceProblems, type ProfileExpectation, profileExpectation } from "./profile-check.ts";

const base = {
  fontFamily: '"Outfit", system-ui, sans-serif',
  look: "neo",
  themeVariables: { dropShadow: "none", nodeShadow: false, useGradient: false },
};

// As mermaid-config --diagram prints it: SVG labels for flowchart and state (DT-025).
const expected: ProfileExpectation = {
  config: (diagram) => {
    if (["flowchart", "stateDiagram-v2"].includes(diagram)) {
      return { ...base, htmlLabels: false };
    }

    // The skill prints a text outline for C4 and tree view.
    return diagram === "C4Context" ? { ...base, themeCSS: "text { stroke: #ffffff; }" } : base;
  },
  colours: new Set(["#ffc000", "#ffc00029", "rgba(255,192,0,0.16)"]),
  bodyStyles: (body) =>
    [...body.matchAll(/^\s*Person\((\w+)/gm)].map((m) => `UpdateElementStyle(${m[1]}, $fontColor="#1c1a20")`),
};

const flowchartConfig = expected.config("flowchart");
const frontmatter = (config: Record<string, unknown>) => `---\n${JSON.stringify({ config })}\n---\n`;
const flowchart = `flowchart LR
  subgraph web["Web"]
    a[Storefront]
  end
  classDef c0 fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  class web c0`;

test("a fence built from mermaid-config and group-styles passes, with diagram settings added", () => {
  const config = { ...flowchartConfig, flowchart: { nodeSpacing: 40 } };

  assert.deepEqual(fenceProblems(`${frontmatter(config)}${flowchart}`, expected), []);
});

test("a fence without the profile frontmatter, or pinning a theme, fails", () => {
  assert.match(fenceProblems(flowchart, expected).join("\n"), /has no frontmatter/);

  const pinned = fenceProblems(`${frontmatter({ ...flowchartConfig, theme: "base" })}${flowchart}`, expected);

  assert.match(pinned.join("\n"), /sets theme/);

  const font = fenceProblems(`${frontmatter({ ...flowchartConfig, fontFamily: "Arial" })}${flowchart}`, expected);

  assert.match(font.join("\n"), /config\.fontFamily differs/);

  const variables = flowchartConfig.themeVariables as Record<string, unknown>;
  const extra = { ...flowchartConfig, themeVariables: { ...variables, lineColor: "#878787" } };

  assert.match(
    fenceProblems(`${frontmatter(extra)}${flowchart}`, expected).join("\n"),
    /config\.themeVariables differs/,
  );
});

test("every colour comes from group-styles, and no text colour is set", () => {
  const body = `${frontmatter(flowchartConfig)}flowchart LR
  a --> b
  classDef solid fill:#fff1c3,stroke:#ffc000,color:#1a1818
  linkStyle default stroke:#767676
  %%{init: {"theme": "dark"}}%%`;
  const problems = fenceProblems(body, expected).join("\n");

  assert.match(problems, /#fff1c3 is not a group-styles colour/);
  assert.match(problems, /sets a text colour/);
  assert.match(problems, /#767676 is not a group-styles colour/);
  assert.match(problems, /has an init directive/);
});

test("sequence boxes and phase bands take the rgba() tint", () => {
  const ok = `${frontmatter(expected.config("sequenceDiagram"))}sequenceDiagram
  box rgba(255, 192, 0, 0.16) Customer side
  participant A
  end
  rect rgba(255,192,0,0.16)
  A->>A: ping
  end`;

  assert.deepEqual(fenceProblems(ok, expected), []);
  assert.match(
    fenceProblems(ok.replace("box rgba(255, 192, 0, 0.16)", "box rgba(112, 220, 255, 0.18)"), expected).join("\n"),
    /rgba\(112, 220, 255, 0\.18\) is not a group-styles colour/,
  );
});

test("the profile is read from the staged mermaidjs-diagrams skill, or the run stops", () => {
  assert.throws(() => profileExpectation("/repo", ["/run/skills/other/SKILL.md"]), /pass --skill/);
});

test("labels follow the diagram type: SVG for flowchart, HTML for ER, never set elsewhere", () => {
  assert.equal(diagramType(`${frontmatter(flowchartConfig)}%% note\nflowchart LR\n  a --> b`), "flowchart");

  const er = (config: Record<string, unknown>) => `${frontmatter(config)}erDiagram\n  A ||--o{ B : has`;

  assert.deepEqual(fenceProblems(er(base), expected), []);
  assert.match(fenceProblems(er({ ...base, htmlLabels: false }), expected).join("\n"), /sets htmlLabels/);
  assert.match(
    fenceProblems(er({ ...base, flowchart: { htmlLabels: false } }), expected).join("\n"),
    /sets flowchart\.htmlLabels/,
  );
  assert.match(
    fenceProblems(`${frontmatter(base)}${flowchart}`, expected).join("\n"),
    /config\.htmlLabels differs from design_profile\.ts mermaid-config --diagram flowchart/,
  );
});

test("themeCSS passes only where mermaid-config prints it", () => {
  const c4 = `${frontmatter(expected.config("C4Context"))}C4Context
  Person(a, "A")
  UpdateElementStyle(a, $fontColor="#1c1a20")`;

  assert.deepEqual(fenceProblems(c4, expected), []);
  assert.match(
    fenceProblems(
      `${frontmatter({ ...flowchartConfig, themeCSS: "text { stroke: #ffffff; }" })}${flowchart}`,
      expected,
    ).join("\n"),
    /sets themeCSS, which mermaid-config --diagram flowchart does not print/,
  );
});

test("a C4 fence carries exactly the lines body-styles prints for its body", () => {
  const head = `${frontmatter(expected.config("C4Context"))}C4Context
  Person(a, "A")
  Person(b, "B")`;
  const missing = fenceProblems(`${head}\n  UpdateElementStyle(a, $fontColor="#1c1a20")`, expected).join("\n");

  assert.match(missing, /lacks body-styles line: UpdateElementStyle\(b/);

  const extra = fenceProblems(
    `${head}\n  UpdateElementStyle(a, $fontColor="#1c1a20")\n  UpdateElementStyle(b, $fontColor="#1c1a20")\n  UpdateRelStyle(a, b, $textColor="red")`,
    expected,
  ).join("\n");

  assert.match(extra, /has a line body-styles does not print: UpdateRelStyle/);
  assert.match(
    fenceProblems(`${flowchart}\n  UpdateElementStyle(a, $fontColor="#1c1a20")`, expected).join("\n"),
    /style statement body-styles does not print for this type/,
  );
});
