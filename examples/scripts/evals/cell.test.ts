import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { revisions } from "./cell.ts";

const CHECKOUT = fileURLToPath(new URL("../../../", import.meta.url));
const TMP = join(CHECKOUT, "tmp");

// An installed skill is a plain folder, not a git repository, so its revision
// must come from what it holds.
test("a skill's revision is its content, the same wherever it is installed", async (t) => {
  await mkdir(TMP, { recursive: true });

  const root = await mkdtemp(join(TMP, "skill-revision-"));

  t.after(() => rm(root, { recursive: true, force: true }));

  const skill = join(root, "installed", "mermaidjs-diagrams");

  await mkdir(join(skill, "resources"), { recursive: true });
  await writeFile(join(skill, "SKILL.md"), "# Skill\n");
  await writeFile(join(skill, "resources", "guide.md"), "guidance\n");
  await cp(skill, join(root, "copy"), { recursive: true });

  const first = revisions(CHECKOUT, [skill]).skill;

  assert.match(first ?? "", /^[0-9a-f]{12}$/);
  assert.equal(revisions(CHECKOUT, [join(root, "copy")]).skill, first);

  await writeFile(join(skill, "resources", "guide.md"), "changed guidance\n");
  assert.notEqual(revisions(CHECKOUT, [skill]).skill, first);
  assert.equal(revisions(CHECKOUT, []).skill, null);
});
