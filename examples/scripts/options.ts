// The agent CLI a repair runs under.
export type Harness = "codex" | "claude";

// How the harness sandboxes the agent's commands. Both keep the harness's own
// sandbox on: "sandboxed" refuses every request to leave it, and "escalated"
// lets the harness's automatic reviewer approve a command outside it.
export type Variant = "sandboxed" | "escalated";

// Reasoning effort; both Harnesses name these rungs alike.
export const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

export type Effort = (typeof EFFORTS)[number];

export interface Options {
  examples: string[];
  harness?: Harness;
  variant?: Variant;
  runDir?: string;
  model?: string;
  effort?: Effort;
  designProfile?: string;
  authFile?: string;
  browser?: string;
  render?: "full" | "matched";
  skills: string[];
  agentArgs: string[];
}
