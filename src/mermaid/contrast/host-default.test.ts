import assert from "node:assert/strict";
import { test } from "node:test";
import contrastTextBelowAa from "../../rules/mermaid/contrast-text-below-aa.ts";
import { analyzeMermaid } from "../analyze.ts";
import type { AnalyzedSurface } from "./analysis.ts";
import { HOST_DEFAULT_TOLERANCE, reportContrast } from "./policy.ts";

const findings = async (body: string) =>
  (await analyzeMermaid(`\`\`\`mermaid\n${body}\n\`\`\``, { rules: [contrastTextBelowAa.id] })).map(
    (item) => item.message,
  );

// Mermaid 12.4.0's dark theme paints an unstyled edge label #ccc on #585858, 4.43:1.
test("an unstyled edge label within the tolerance passes, whatever group tint it crosses", async () => {
  assert.deepEqual(await findings("flowchart TD\n  a -->|Approved| b"), []);
  assert.deepEqual(await findings("stateDiagram-v2\n  A --> B: approved"), []);
  assert.deepEqual(
    await findings(
      "flowchart TD\n  subgraph g[Group]\n  a -->|Approved| b\n  end\n  classDef t fill:#ffc00029,stroke:#ffc000\n  class g t",
    ),
    [],
  );
});

test("a label the fence colours is held to the full target", async () => {
  const linked = await findings("flowchart TD\n  a -->|Approved| b\n  linkStyle 0 color:#cccccc");

  assert.ok(linked.some((message) => /#585858 in the dark theme \(4\.43:1 < 4\.5:1\)/.test(message)));

  const themed = await findings(
    "---\nconfig:\n  themeVariables:\n    edgeLabelBackground: '#585858'\n---\nflowchart TD\n  a -->|Approved| b",
  );

  assert.ok(themed.some((message) => /dark theme \(4\.43:1 < 4\.5:1\)/.test(message)));
});

const surface = (background: string, hostDefault: boolean): AnalyzedSurface => ({
  kind: "label",
  name: "edge 0",
  theme: "dark",
  foreground: "#cccccc",
  background,
  ...(hostDefault ? { hostDefault: true as const } : {}),
});

const reported = (surfaces: AnalyzedSurface[]): string[] => {
  const out: string[] = [];

  reportContrast({ surfaces, unsupported: [] }, (message) => out.push(message));

  return out;
};

test("the tolerance is a fraction of the target and applies only to a Host Default Surface", () => {
  assert.equal(HOST_DEFAULT_TOLERANCE, 0.05);

  // #ccc on #585858 is 4.43:1, inside 4.275:1; on #5f5f5f it is 3.98:1, outside.
  assert.deepEqual(reported([surface("#585858", true)]), []);
  assert.equal(reported([surface("#585858", false)]).length, 1);
  assert.equal(reported([surface("#5f5f5f", true)]).length, 1);
});

// Mermaid 12.4.0's dark theme paints a sequence note #b8b6b6 on #474949, 4.49:1.
test("a sequence note is a Host Default Surface unless the fence states a theme colour", async () => {
  const note = "sequenceDiagram\n  participant A\n  Note over A: await earlier jobs";

  assert.deepEqual(await findings(note), []);

  const themed = await findings(`---\nconfig:\n  themeVariables:\n    noteBkgColor: '#474949'\n---\n${note}`);

  assert.ok(themed.some((message) => /noteTextColor: .* dark theme \(4\.49:1 < 4\.5:1\)/.test(message)));
});
