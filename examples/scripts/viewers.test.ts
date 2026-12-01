import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { diagramDir, diagramNames } from "./paths.ts";
import { byProfile, viewerProfiles } from "./viewers.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const TMP = join(ROOT, "tmp");

async function scratchRoot(t: { after: (fn: () => Promise<void>) => void }, profiles: string): Promise<string> {
  await mkdir(TMP, { recursive: true });

  const root = await mkdtemp(join(TMP, "viewers-"));
  const name = (await diagramNames(ROOT)).find((entry) => entry.startsWith("03-")) ?? "";

  t.after(() => rm(root, { recursive: true, force: true }));
  await cp(diagramDir(ROOT, name), diagramDir(root, name), { recursive: true });
  await writeFile(join(root, "examples", "viewer-profiles.yml"), profiles);

  return root;
}

test("every profiled comparison exists and resolves as the policies resolve it", async () => {
  const profiles = await viewerProfiles(ROOT);
  const names = await diagramNames(ROOT);

  assert.ok(Object.keys(profiles).length > 0);
  assert.ok(Object.keys(profiles).every((name) => names.includes(name)));
  assert.ok(Object.values(profiles).some((options) => options.viewer === "mkdocs-material"));
});

test("a profile for an unknown folder or with invalid options fails to load", async (t) => {
  const unknown = await scratchRoot(t, "99-flowchart--missing--nothing:\n  viewer: github\n");

  await assert.rejects(viewerProfiles(unknown), /names an unknown example: 99-flowchart--missing--nothing/);

  const name = (await diagramNames(ROOT)).find((entry) => entry.startsWith("03-")) ?? "";
  const invalid = await scratchRoot(t, `${name}:\n  viewer: mkdocs-material\n`);

  await assert.rejects(viewerProfiles(invalid), /mkdocs-material needs host.light/);
});

test("comparisons are grouped by the profile they share, in selection order", () => {
  const material = { viewer: "mkdocs-material" as const };

  assert.deepEqual(byProfile(["a", "b", "c"], { b: material }), [
    { options: {}, names: ["a", "c"] },
    { options: material, names: ["b"] },
  ]);
});
