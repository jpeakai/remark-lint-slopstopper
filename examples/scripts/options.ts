// The agent CLI a repair runs under.
export type Harness = "codex" | "claude";

// Reasoning effort; both Harnesses name these rungs alike.
export const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

export type Effort = (typeof EFFORTS)[number];

export interface Options {
  examples: string[];
  harness?: Harness;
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
