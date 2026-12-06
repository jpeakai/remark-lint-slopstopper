import { realpathSync } from "node:fs";
import { copyFile, cp, mkdir, readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join } from "node:path";

// Where a Harness writes one run's session log, known before the agent starts:
// it is derived from what the runner minted, never searched for.
export type SessionSource = { harness: "claude"; log: string } | { harness: "codex"; home: string };

// Claude Code names a session's folder after its working directory, with every
// character that is not a letter or digit replaced by "-"; the folder is
// the resolved path, as the agent sees its own working directory.
export function claudeSessionLog(root: string, sessionId: string): string {
  const config = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");

  return join(config, "projects", realpathSync(root).replace(/[^a-zA-Z0-9]/g, "-"), `${sessionId}.jsonl`);
}

const exists = (path: string): Promise<boolean> =>
  stat(path).then(
    () => true,
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") {
        return false;
      }

      throw error;
    },
  );

// Claude writes the root transcript at the derived path and each subagent's
// transcript, with its .meta.json sidecar, under "<session id>/subagents/".
async function captureClaude(log: string, into: string): Promise<void> {
  if (!(await exists(log))) {
    throw new Error(`The Claude session log is not at its derived path ${log}`);
  }

  await copyFile(log, join(into, basename(log)));

  const subagents = join(log.replace(/\.jsonl$/, ""), "subagents");

  if (await exists(subagents)) {
    await cp(subagents, join(into, "subagents"), { recursive: true });
  }
}

// Codex writes one rollout per thread, root and subagent alike, under the
// run's private CODEX_HOME, in dated folders.
async function captureCodex(home: string, into: string): Promise<void> {
  const sessions = join(home, "sessions");
  const rollouts = (await exists(sessions))
    ? (await readdir(sessions, { recursive: true, withFileTypes: true })).filter(
        (entry) => entry.isFile() && /^rollout-.*\.jsonl$/.test(entry.name),
      )
    : [];

  if (!rollouts.length) {
    throw new Error(`Codex wrote no rollout under ${sessions}`);
  }

  for (const entry of rollouts) {
    await copyFile(join(entry.parentPath, entry.name), join(into, entry.name));
  }
}

// Copy one run's session log into the Cell's evidence, so the evidence
// outlives the Harness's own folders. A missing log stops the Cell.
export async function captureSessions(source: SessionSource, into: string): Promise<void> {
  await mkdir(into, { recursive: true });

  if (source.harness === "claude") {
    await captureClaude(source.log, into);
  } else {
    await captureCodex(source.home, into);
  }
}
