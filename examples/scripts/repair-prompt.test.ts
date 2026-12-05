import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { repair, repairPrompt } from "./repair.ts";

const REAL = fileURLToPath(new URL("../../", import.meta.url));
const NAME = "01-flowchart--a";

test("a raw prompt names no skill or profile, and a skill prompt carries both", async () => {
  const raw = await repairPrompt(REAL, [NAME], [], { raw: true });
  const skilled = await repairPrompt(REAL, [NAME], ["/run/skills/mermaidjs-diagrams/SKILL.md"], {
    designProfile: "v2ai",
  });

  assert.doesNotMatch(raw, /skill|design.profile|group-styles|mermaid-config/i);
  assert.match(raw, /Lint with this package/);
  assert.match(skilled, /jpai-essentials:mermaidjs-diagrams/);
  assert.match(skilled, /fence contract/);
  assert.match(skilled, /- \/run\/skills\/mermaidjs-diagrams\/SKILL\.md/);
  assert.match(skilled, /--design-profile v2ai/);
});

test("a raw repair refuses a skill or a design profile before anything runs", async () => {
  await assert.rejects(
    repair(REAL, { examples: ["01"], raw: true, skills: ["/skill"], agentArgs: [] }),
    /A raw run stages no skill and no design profile/,
  );
  await assert.rejects(
    repair(REAL, { examples: ["01"], raw: true, designProfile: "v2ai", skills: [], agentArgs: [] }),
    /A raw run stages no skill and no design profile/,
  );
});
