import { prepareClaude } from "./claude-agent.ts";
import { prepareCodex } from "./codex-agent.ts";
import type { SessionSource } from "./evals/sessions/capture.ts";
import type { Harness, Options } from "./options.ts";

// How one agent CLI is prepared and launched. Everything else about a repair,
// the reset, the post-checks and the report, is the same for every Harness.
export interface AgentLaunch {
  command: string;
  args: string[];
  env: Record<string, string>;
}

// What a run asks of its Harness, whichever CLI it is.
export interface AgentRequest {
  root: string;
  run: string;
  sources: readonly string[];
  model?: string | undefined;
  effort?: string | undefined;
  agentArgs: readonly string[];
  options: Options;
}

export interface PreparedAgent {
  skills: string[];
  launch: AgentLaunch;

  // Where the agent will write its session log.
  sessions: SessionSource;
}

export const HARNESSES: Readonly<Record<Harness, (request: AgentRequest) => Promise<PreparedAgent>>> = {
  codex: prepareCodex,
  claude: prepareClaude,
};
