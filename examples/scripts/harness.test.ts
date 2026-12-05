import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { claudeLaunch, claudePermissionMode, claudeSettings, prepareClaude } from "./claude-agent.ts";
import { parseOptions } from "./cli.ts";
import { codexLaunch } from "./codex-agent.ts";

const TMP = fileURLToPath(new URL("../../tmp/", import.meta.url));

test("harness, variant, model, effort and design profile reach the runner as options", () => {
  const options = parseOptions([
    "01-flowchart",
    "--harness",
    "claude",
    "--variant",
    "escalated",
    "--model",
    "opus",
    "--effort",
    "high",
    "--design-profile",
    "v2ai",
  ]);

  assert.deepEqual(
    [options.harness, options.variant, options.model, options.effort, options.designProfile],
    ["claude", "escalated", "opus", "high", "v2ai"],
  );
  assert.throws(() => parseOptions(["--harness", "gemini"]), /Expected codex or claude after --harness/);
  assert.throws(() => parseOptions(["--variant"]), /Expected sandboxed or escalated after --variant/);
  assert.throws(() => parseOptions(["--effort", "huge"]), /Expected low or medium or high or xhigh or max/);
});

test("Codex keeps workspace-write; only the escalated variant routes requests to review", () => {
  const sandboxed = codexLaunch({
    home: "/run/codex-home",
    variant: "sandboxed",
    model: "gpt",
    effort: "high",
    agentArgs: ["--search"],
  });
  const escalated = codexLaunch({ home: "/run/codex-home", variant: "escalated", agentArgs: [] });

  assert.deepEqual(sandboxed.args, [
    "exec",
    "--sandbox",
    "workspace-write",
    "--model",
    "gpt",
    "-c",
    "model_reasoning_effort=high",
    "--search",
    "-",
  ]);
  assert.deepEqual(escalated.args, ["exec", "--approve-for-me", "-"]);
  assert.deepEqual(sandboxed.env, { CODEX_HOME: "/run/codex-home" });
});

test("Claude Code runs under the user's own login, loading no settings file but the run's", () => {
  const launch = claudeLaunch({
    root: "/repo",
    settings: "/run/claude-settings.json",
    plugin: "/run/claude-plugin",
    sessionId: "s",
    variant: "sandboxed",
    model: "opus",
    effort: "max",
    agentArgs: [],
  });

  assert.deepEqual(launch.args, [
    "--print",
    "--setting-sources",
    "",
    "--settings",
    "/run/claude-settings.json",
    "--plugin-dir",
    "/run/claude-plugin",
    "--add-dir",
    "/repo",
    "--session-id",
    "s",
    "--permission-mode",
    "acceptEdits",
    "--permission-prompts",
    "none",
    "--model",
    "opus",
    "--effort",
    "max",
  ]);
  assert.equal("CLAUDE_CONFIG_DIR" in launch.env, false);
});

test("both Claude variants keep the sandbox on; only escalated may leave it, by review", () => {
  assert.equal(claudeSettings("sandboxed").sandbox.enabled, true);
  assert.equal(claudeSettings("escalated").sandbox.enabled, true);
  assert.equal(claudeSettings("sandboxed").sandbox.allowUnsandboxedCommands, false);
  assert.equal(claudeSettings("escalated").sandbox.allowUnsandboxedCommands, true);
  assert.equal(claudePermissionMode("sandboxed"), "acceptEdits");
  assert.equal(claudePermissionMode("escalated"), "auto");
});

test("Claude stages skills as one plugin and writes the variant's settings into the run", async (t) => {
  await mkdir(TMP, { recursive: true });

  const run = await mkdtemp(join(TMP, "claude-agent-"));
  const skill = join(run, "src", "demo-skill");

  t.after(() => rm(run, { recursive: true, force: true }));
  await mkdir(skill, { recursive: true });
  await writeFile(join(skill, "SKILL.md"), "# Demo\n");

  const prepared = await prepareClaude({
    root: "/repo",
    run,
    sources: [skill],
    variant: "escalated",
    agentArgs: [],
    options: parseOptions([]),
  });

  assert.deepEqual(prepared.skills, [join(run, "claude-plugin", "skills", "demo-skill", "SKILL.md")]);
  assert.equal(
    JSON.parse(await readFile(join(run, "claude-plugin", ".claude-plugin", "plugin.json"), "utf8")).name,
    "repair-skills",
  );
  assert.deepEqual(JSON.parse(await readFile(join(run, "claude-settings.json"), "utf8")), claudeSettings("escalated"));
});
