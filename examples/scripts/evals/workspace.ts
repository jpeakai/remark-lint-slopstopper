import { spawnSync } from "node:child_process";
import { copyFile, lstat, mkdir, symlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import { assertOwnedLocation } from "../paths.ts";

// An isolated Cell repairs in its own copy of the checkout, so Cells of one
// example never collide. The copy holds every file git would commit, edits
// included, and links the installed packages rather than copying them. It is
// never a git worktree.

// Every tracked and unignored file in the checkout, as it stands on disk.
function workingFiles(checkout: string): string[] {
  const listed = spawnSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: checkout,
    encoding: "utf8",
  });

  if (listed.status !== 0) {
    throw new Error(`git ls-files failed in ${checkout}: ${listed.stderr.trim()}`);
  }

  return [...new Set(listed.stdout.split("\0").filter(Boolean))];
}

// Copy the checkout into a new directory inside its tmp/, and return it.
export async function createWorkspace(checkout: string, workspace: string): Promise<string> {
  await assertOwnedLocation(checkout, workspace);
  await mkdir(workspace, { recursive: true });

  for (const file of workingFiles(checkout)) {
    const source = join(checkout, file);
    const found = await lstat(source).catch(() => null);

    // A tracked file deleted from the working tree stays deleted in the copy.
    if (!found) {
      continue;
    }

    if (!found.isFile()) {
      throw new Error(`Cannot copy ${file} into a Cell workspace: it is not a regular file`);
    }

    await mkdir(dirname(join(workspace, file)), { recursive: true });
    await copyFile(source, join(workspace, file));
  }

  await symlink(join(checkout, "node_modules"), join(workspace, "node_modules"), "dir");

  return workspace;
}
