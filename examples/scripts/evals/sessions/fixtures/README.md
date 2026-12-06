# Session log fixtures

Real session logs from recorded runs, trimmed to the fields the parsers read.
Every record stays, in order, but text, tool output, absolute paths and account ids are removed.

| Fixture | Harness | CLI version | What it holds |
|---|---|---|---|
| `claude/` | Claude Code | 2.1.337 | One Cell's root transcript, with 2 commands the reviewer let leave the sandbox |
| `codex-spawn/` | Codex | codex-cli 0.174.0 | One Cell's root rollout and one subagent rollout that opens with a copy of its parent's history |
| `codex-review/` | Codex | codex-cli 0.174.0 | A root rollout and its reviewer rollout, with one command approved and one refused |
