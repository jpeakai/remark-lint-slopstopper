import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { claudeSessionLog } from "./evals/sessions/capture.ts";
import type { AgentLaunch, AgentRequest, PreparedAgent } from "./harness.ts";
import { copySkills } from "./run-dir.ts";

// Claude Code in print mode, headless under the user's own login and config
// folder. No settings file loads, so no personal plugin, hook or skill reaches
// the agent; the run's settings, the staged skills and the repository's
// CLAUDE.md are passed in explicitly.

// Claude Code's own sandbox stays on; a command may ask to run outside it,
// for the automatic reviewer to approve.
export const CLAUDE_SETTINGS = {
  sandbox: {
    enabled: true,
    failIfUnavailable: true,
    autoAllowBashIfSandboxed: true,
    allowUnsandboxedCommands: true,
  },
};

// Edits and sandboxed commands run unprompted; "auto" adds the reviewer that
// approves or denies the rest.
const CLAUDE_PERMISSION_MODE = "auto";

export interface ClaudeLaunch {
  root: string;
  settings: string;
  plugin: string | null;
  sessionId: string;
  model?: string | undefined;
  effort?: string | undefined;
  agentArgs: readonly string[];
}

export const claudeLaunch = (l: ClaudeLaunch): AgentLaunch => ({
  command: "claude",
  args: [
    "--print",
    "--setting-sources",
    "",
    "--settings",
    l.settings,
    ...(l.plugin ? ["--plugin-dir", l.plugin] : []),
    "--add-dir",
    l.root,
    "--session-id",
    l.sessionId,
    "--permission-mode",
    CLAUDE_PERMISSION_MODE,
    "--permission-prompts",
    "none",
    ...(l.model ? ["--model", l.model] : []),
    ...(l.effort ? ["--effort", l.effort] : []),
    ...l.agentArgs,
  ],

  // With --add-dir, this loads the repository's CLAUDE.md and nothing above it.
  env: { CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: "1" },
});

// A --plugin-dir registers skills where --add-dir only grants access, so the
// staged skills are wrapped as one plugin for the session.
async function skillPlugin(run: string, sources: readonly string[]): Promise<{ plugin: string; skills: string[] }> {
  const plugin = join(run, "claude-plugin");

  await mkdir(join(plugin, ".claude-plugin"), { recursive: true });
  await writeFile(
    join(plugin, ".claude-plugin", "plugin.json"),
    `${JSON.stringify({ name: "repair-skills", version: "0.0.0", description: "Skills staged for one repair run" }, null, 2)}\n`,
  );

  return { plugin, skills: await copySkills(join(plugin, "skills"), sources) };
}

export async function prepareClaude(request: AgentRequest): Promise<PreparedAgent> {
  const settings = join(request.run, "claude-settings.json");
  const staged = request.sources.length ? await skillPlugin(request.run, request.sources) : null;
  const sessionId = randomUUID();

  await writeFile(settings, `${JSON.stringify(CLAUDE_SETTINGS, null, 2)}\n`, { flag: "wx" });

  return {
    skills: staged?.skills ?? [],
    launch: claudeLaunch({
      root: request.root,
      settings,
      plugin: staged?.plugin ?? null,
      sessionId,
      model: request.model,
      effort: request.effort,
      agentArgs: request.agentArgs,
    }),
    sessions: { harness: "claude", log: claudeSessionLog(request.root, sessionId) },
  };
}
