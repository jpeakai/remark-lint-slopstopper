import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { lstat, mkdir, mkdtemp, readFile, readlink, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createWorkspace } from "./workspace.ts";

const TMP = fileURLToPath(new URL("../../../tmp/", import.meta.url));

const git = (cwd: string, ...args: string[]) => {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });

  assert.equal(result.status, 0, result.stderr);
};

// A real git checkout with one file of each kind the copy must tell apart.
async function checkout(t: { after: (fn: () => Promise<void>) => void }): Promise<string> {
  await mkdir(TMP, { recursive: true });

  const root = await mkdtemp(join(TMP, "workspace-"));

  t.after(() => rm(root, { recursive: true, force: true }));
  git(root, "init", "-q");
  await mkdir(join(root, "src"), { recursive: true });
  await mkdir(join(root, "node_modules", "pkg"), { recursive: true });
  await mkdir(join(root, "tmp"), { recursive: true });
  await writeFile(join(root, ".gitignore"), "node_modules/\ntmp/\nignored.txt\n");
  await writeFile(join(root, "src", "kept.ts"), "committed");
  await writeFile(join(root, "src", "edited.ts"), "committed");
  await writeFile(join(root, "deleted.ts"), "committed");
  git(root, "add", ".");
  git(root, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "base");
  await writeFile(join(root, "src", "edited.ts"), "edited in the working tree");
  await rm(join(root, "deleted.ts"));
  await writeFile(join(root, "src", "new.ts"), "not yet committed");
  await writeFile(join(root, "ignored.txt"), "ignored");
  await writeFile(join(root, "node_modules", "pkg", "index.js"), "installed");

  return root;
}

test("a workspace copies what git would commit, edits included, and links the packages", async (t) => {
  const root = await checkout(t);
  const workspace = await createWorkspace(root, join(root, "tmp", "cell", "workspace"));

  assert.equal(await readFile(join(workspace, "src", "kept.ts"), "utf8"), "committed");
  assert.equal(await readFile(join(workspace, "src", "edited.ts"), "utf8"), "edited in the working tree");
  assert.equal(await readFile(join(workspace, "src", "new.ts"), "utf8"), "not yet committed");
  await assert.rejects(lstat(join(workspace, "deleted.ts")), /ENOENT/);
  await assert.rejects(lstat(join(workspace, "ignored.txt")), /ENOENT/);
  assert.equal(await readlink(join(workspace, "node_modules")), join(root, "node_modules"));
  assert.equal(await readFile(join(workspace, "node_modules", "pkg", "index.js"), "utf8"), "installed");
});

// The workspace sits inside the checkout's tmp/, so without a repository of
// its own an agent's git commands would reach the checkout.
test("git inside a workspace reaches only the workspace, never the checkout", async (t) => {
  const root = await checkout(t);
  const workspace = await createWorkspace(root, join(root, "tmp", "cell", "workspace"));
  const run = (...args: string[]) => spawnSync("git", args, { cwd: workspace, encoding: "utf8" });
  const top = run("rev-parse", "--show-toplevel");

  assert.equal(top.status, 0, top.stderr);
  assert.equal(await realpath(top.stdout.trim()), await realpath(workspace));
  assert.equal(run("status", "--porcelain").stdout, "");

  await writeFile(join(workspace, "src", "kept.ts"), "repaired");
  assert.equal(run("checkout", "--", ".").status, 0);
  assert.equal(await readFile(join(workspace, "src", "kept.ts"), "utf8"), "committed");
  assert.equal(await readFile(join(root, "src", "edited.ts"), "utf8"), "edited in the working tree");
  assert.equal(await readFile(join(root, "src", "new.ts"), "utf8"), "not yet committed");
});

test("a workspace outside the checkout's tmp/, or over a link, is refused", async (t) => {
  const root = await checkout(t);

  await assert.rejects(createWorkspace(root, join(root, "cell")), /must be inside the project's tmp\/ directory/);

  await symlink(join(root, "src"), join(root, "src", "loop"));
  await assert.rejects(createWorkspace(root, join(root, "tmp", "cell")), /src\/loop.*not a regular file/);
});
