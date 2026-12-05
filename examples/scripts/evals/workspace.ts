import { execFile, spawnSync } from "node:child_process";
import { copyFile, lstat, mkdir, symlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { assertOwnedLocation } from "../paths.ts";

// An isolated Cell repairs in its own copy of the checkout, so Cells of one
// example never collide. The copy holds every file git would commit, edits
// included, and links the installed packages rather than copying them. It is
// never a git worktree: it gets a repository of its own, so git run inside it
// never reaches the checkout that holds it.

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
  await snapshotRepository(workspace);

  return workspace;
}

// One commit of the copy as it was made, so an agent's git diff shows its own
// changes and a reset restores the copy, not the checkout.
async function snapshotRepository(workspace: string): Promise<void> {
  const steps = [
    ["init", "-q"],
    ["add", "-A"],
    ["-c", "user.name=eval", "-c", "user.email=eval@localhost", "commit", "-q", "--no-verify", "-m", "Cell workspace"],
  ];

  // Asynchronous, so Cells copying at once do not wait on each other's git.
  for (const args of steps) {
    await git(args, { cwd: workspace }).catch((error: Error & { stderr?: string }) => {
      throw new Error(`git ${args.join(" ")} failed in ${workspace}: ${(error.stderr ?? error.message).trim()}`);
    });
  }
}

const git = promisify(execFile).bind(null, "git");
