import assert from "node:assert/strict";
import { test } from "node:test";
import { fenceProblems, type ProfileExpectation, profileExpectation } from "./profile-check.ts";

const expected: ProfileExpectation = {
  config: {
    fontFamily: '"Outfit", system-ui, sans-serif',
    look: "neo",
    themeVariables: { dropShadow: "none", nodeShadow: false, useGradient: false },
  },
  colours: new Set(["#ffc000", "#ffc00029", "rgba(255,192,0,0.16)"]),
};

const frontmatter = (config: Record<string, unknown>) => `---\n${JSON.stringify({ config })}\n---\n`;
const flowchart = `flowchart LR
  subgraph web["Web"]
    a[Storefront]
  end
  classDef c0 fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  class web c0`;

test("a fence built from mermaid-config and group-styles passes, with diagram settings added", () => {
  const config = { ...expected.config, flowchart: { nodeSpacing: 40 } };

  assert.deepEqual(fenceProblems(`${frontmatter(config)}${flowchart}`, expected), []);
});

test("a fence without the profile frontmatter, or pinning a theme, fails", () => {
  assert.match(fenceProblems(flowchart, expected).join("\n"), /has no frontmatter/);

  const pinned = fenceProblems(`${frontmatter({ ...expected.config, theme: "base" })}${flowchart}`, expected);

  assert.match(pinned.join("\n"), /sets theme/);

  const font = fenceProblems(`${frontmatter({ ...expected.config, fontFamily: "Arial" })}${flowchart}`, expected);

  assert.match(font.join("\n"), /config\.fontFamily differs/);

  const variables = expected.config.themeVariables as Record<string, unknown>;
  const extra = { ...expected.config, themeVariables: { ...variables, lineColor: "#878787" } };

  assert.match(
    fenceProblems(`${frontmatter(extra)}${flowchart}`, expected).join("\n"),
    /config\.themeVariables differs/,
  );
});

test("every colour comes from group-styles, and no text colour is set", () => {
  const body = `${frontmatter(expected.config)}flowchart LR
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
  const ok = `${frontmatter(expected.config)}sequenceDiagram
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
