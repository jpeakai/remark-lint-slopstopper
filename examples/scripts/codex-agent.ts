import { spawnSync } from "node:child_process";
import { chmod, copyFile, mkdir, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentLaunch, AgentRequest, PreparedAgent } from "./harness.ts";
import type { Variant } from "./options.ts";
import { copySkills } from "./run-dir.ts";

// Codex has no session id to correlate a run with, so each run gets a private
// CODEX_HOME inside its run directory, seeded with the saved login only.

async function authenticationFile(explicit?: string): Promise<string | undefined> {
  if (explicit) {
    return realpath(resolve(explicit));
  }

  if (process.env.CODEX_API_KEY?.trim()) {
    return;
  }

  const sourceHome = process.env.CODEX_HOME || join(homedir(), ".codex");

  return realpath(join(sourceHome, "auth.json")).catch((error: NodeJS.ErrnoException): undefined => {
    if (error.code !== "ENOENT") {
      throw error;
    }
  });
}

function verifyAuthentication(root: string, home: string): void {
  if (process.env.CODEX_API_KEY?.trim()) {
    return;
  }

  const result = spawnSync("codex", ["login", "status"], {
    cwd: root,
    env: { ...process.env, CODEX_HOME: home },
    stdio: "ignore",
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(
      "Codex is not authenticated in the isolated home. Run codex login, or supply --auth-file PATH or CODEX_API_KEY, then retry. No fixed diagrams were reset.",
    );
  }
}

// "sandboxed" refuses escalation outright; "escalated" keeps the
// workspace-write sandbox and routes escalation requests to automatic review.
export interface CodexLaunch {
  home: string;
  variant: Variant;
  model?: string | undefined;
  effort?: string | undefined;
  agentArgs: readonly string[];
}

export const codexLaunch = ({ home, variant, model, effort, agentArgs }: CodexLaunch): AgentLaunch => ({
  command: "codex",
  args: [
    "exec",
    ...(variant === "escalated" ? ["--approve-for-me"] : ["--sandbox", "workspace-write"]),
    ...(model ? ["--model", model] : []),
    ...(effort ? ["-c", `model_reasoning_effort=${effort}`] : []),
    ...agentArgs,
    "-",
  ],
  env: { CODEX_HOME: home },
});

export async function prepareCodex(request: AgentRequest): Promise<PreparedAgent> {
  const auth = await authenticationFile(request.options.authFile);

  if (auth && !(await stat(auth)).isFile()) {
    throw new Error("Expected an authentication file");
  }

  const home = join(request.run, "codex-home");

  await mkdir(home, { mode: 0o700 });

  const skills = await copySkills(join(home, "skills"), request.sources);

  if (auth) {
    await copyFile(auth, join(home, "auth.json"));
    await chmod(join(home, "auth.json"), 0o600);
  }

  verifyAuthentication(request.root, home);

  return { skills, launch: codexLaunch({ ...request, home }) };
}
