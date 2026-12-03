import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { AgentLaunch, AgentRequest, PreparedAgent } from "./harness.ts";
import type { Variant } from "./options.ts";
import { copySkills } from "./run-dir.ts";

// Claude Code in print mode, headless under the user's own login and config
// folder. No settings file loads, so no personal plugin, hook or skill reaches
// the agent; the run's settings, the staged skills and the repository's
// CLAUDE.md are passed in explicitly.

// Claude Code's own sandbox stays on in both variants; "escalated" lets a
// command ask to run outside it, for the automatic reviewer to approve.
export const claudeSettings = (variant: Variant) => ({
  sandbox: {
    enabled: true,
    failIfUnavailable: true,
    autoAllowBashIfSandboxed: true,
    allowUnsandboxedCommands: variant === "escalated",
  },
});

// Edits and sandboxed commands run unprompted; "auto" adds the reviewer that
// approves or denies the rest.
export const claudePermissionMode = (variant: Variant): string => (variant === "escalated" ? "auto" : "acceptEdits");

export interface ClaudeLaunch {
  root: string;
  settings: string;
  plugin: string | null;
  sessionId: string;
  variant: Variant;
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
    claudePermissionMode(l.variant),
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

  await writeFile(settings, `${JSON.stringify(claudeSettings(request.variant), null, 2)}\n`, { flag: "wx" });

  return {
    skills: staged?.skills ?? [],
    launch: claudeLaunch({
      root: request.root,
      settings,
      plugin: staged?.plugin ?? null,
      sessionId: randomUUID(),
      variant: request.variant,
      model: request.model,
      effort: request.effort,
      agentArgs: request.agentArgs,
    }),
  };
}
