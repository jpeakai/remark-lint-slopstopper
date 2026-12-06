import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { CLAUDE_SETTINGS, claudeLaunch, prepareClaude } from "./claude-agent.ts";
import { parseOptions } from "./cli.ts";
import { codexLaunch } from "./codex-agent.ts";

const TMP = fileURLToPath(new URL("../../tmp/", import.meta.url));

test("harness, model, effort and design profile reach the runner as options", () => {
  const options = parseOptions([
    "01-flowchart",
    "--harness",
    "claude",
    "--model",
    "opus",
    "--effort",
    "high",
    "--design-profile",
    "v2ai",
  ]);

  assert.deepEqual(
    [options.harness, options.model, options.effort, options.designProfile],
    ["claude", "opus", "high", "v2ai"],
  );
  assert.throws(() => parseOptions(["--harness", "gemini"]), /Expected codex or claude after --harness/);
  assert.throws(() => parseOptions(["--effort", "huge"]), /Expected low or medium or high or xhigh or max/);
});

test("Codex routes escalation requests to automatic review", () => {
  const launch = codexLaunch({ home: "/run/codex-home", model: "gpt", effort: "high", agentArgs: ["--search"] });

  assert.deepEqual(launch.args, [
    "exec",
    "--approve-for-me",
    "--model",
    "gpt",
    "-c",
    "model_reasoning_effort=high",
    "--search",
    "-",
  ]);
  assert.deepEqual(codexLaunch({ home: "/run/codex-home", agentArgs: [] }).args, ["exec", "--approve-for-me", "-"]);
  assert.deepEqual(launch.env, { CODEX_HOME: "/run/codex-home" });
});

test("Claude Code runs under the user's own login, loading no settings file but the run's", () => {
  const launch = claudeLaunch({
    root: "/repo",
    settings: "/run/claude-settings.json",
    plugin: "/run/claude-plugin",
    sessionId: "s",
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
    "auto",
    "--permission-prompts",
    "none",
    "--model",
    "opus",
    "--effort",
    "max",
  ]);
  assert.equal("CLAUDE_CONFIG_DIR" in launch.env, false);
});

test("Claude keeps the sandbox on and may leave it only by review", () => {
  assert.equal(CLAUDE_SETTINGS.sandbox.enabled, true);
  assert.equal(CLAUDE_SETTINGS.sandbox.failIfUnavailable, true);
  assert.equal(CLAUDE_SETTINGS.sandbox.allowUnsandboxedCommands, true);
});

test("Claude stages skills as one plugin and writes the sandbox settings into the run", async (t) => {
  await mkdir(TMP, { recursive: true });

  const run = await mkdtemp(join(TMP, "claude-agent-"));
  const skill = join(run, "src", "demo-skill");

  t.after(() => rm(run, { recursive: true, force: true }));
  await mkdir(skill, { recursive: true });
  await writeFile(join(skill, "SKILL.md"), "# Demo\n");

  const prepared = await prepareClaude({
    root: run,
    run,
    sources: [skill],
    agentArgs: [],
    options: parseOptions([]),
  });

  assert.deepEqual(prepared.skills, [join(run, "claude-plugin", "skills", "demo-skill", "SKILL.md")]);
  assert.equal(
    JSON.parse(await readFile(join(run, "claude-plugin", ".claude-plugin", "plugin.json"), "utf8")).name,
    "repair-skills",
  );
  assert.deepEqual(JSON.parse(await readFile(join(run, "claude-settings.json"), "utf8")), CLAUDE_SETTINGS);

  // The session log's path is derived from the minted session id and the
  // working directory, every character but letters and digits made "-".
  const sessionId = prepared.launch.args[prepared.launch.args.indexOf("--session-id") + 1];

  assert.equal(prepared.sessions.harness, "claude");
  assert.ok(
    prepared.sessions.harness === "claude" &&
      prepared.sessions.log.endsWith(`/projects/${realpathSync(run).replace(/[^a-zA-Z0-9]/g, "-")}/${sessionId}.jsonl`),
  );
});
