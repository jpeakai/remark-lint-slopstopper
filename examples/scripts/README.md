# Run diagram repairs and verify renders

This folder is a workspace subproject with its own `package.json`, type check and lint config.
Its commands run from the repo root through the root scripts below, and `bun run check` at the root runs its `check`.
To check the harness alone, run `bun run --cwd examples/scripts check` from the root.

The runner resets the selected `diagram-fixed.md` files, then starts one agent with the [repair prompt](../fix-prompt.md) and the [skill prompt](../skill-prompt.md).
It requires Node 24 or newer, Bun and the CLI of the chosen Harness: Codex, or Claude Code.

Use the `mermaidjs-diagrams` folder from your installed **jpai-essentials** plugin from **jpeakai/skills**.
Pass its local path with `--skill` so the runner stages the skill and its resources:

```sh
bun run fix:examples --skill /path/to/jpai-essentials/skills/mermaidjs-diagrams
```

Repair one folder without resetting the others:

```sh
bun run fix:examples 03-flowchart--unreadable-label--text-against-node-fills \
  --skill /path/to/jpai-essentials/skills/mermaidjs-diagrams
```

Name several folders, before any option, to repair just those together.

Replace the placeholder with your installed skill directory, which must contain `SKILL.md`.
Without `--skill`, the prompt asks the agent to use the installed plugin skill.
Repeat `--skill` to stage additional local guidance.
Arguments the runner does not know, and every argument after `--`, are forwarded literally to the agent CLI.

## Choose the harness

`--harness codex` (the default) or `--harness claude` picks the agent CLI.
Every run uses Automatic Approval: the harness's sandbox stays on, and its automatic reviewer approves or refuses each command that needs to leave it.

| Harness | Launch |
|---|---|
| Codex | `codex exec --approve-for-me` |
| Claude Code | sandbox on, unsandboxed commands allowed, `auto` permission mode reviews them |

`--model NAME` and `--effort low|medium|high|xhigh|max` pick the model and reasoning effort, in each CLI's own flags.
`--design-profile NAME` tells the agent which design profile to color every diagram with, such as `v2ai`.
Each run's `report.json` records the harness, model, effort and design profile.

Each run gets a new directory under `tmp/codex-runs/` or `tmp/claude-runs/`, holding its report, renders, scratch and the harness's own files.
Use `--run-dir PATH` for a new, unused run directory.

Both harnesses run headless under your own login; personal configuration never reaches the agent:

- **Codex** gets a private `CODEX_HOME` in the run directory, seeded with the saved login and the staged skills.
  Use `--auth-file PATH` for another saved login, or set `CODEX_API_KEY`.
  Retained run directories hold that login; remove them when no longer needed.
- **Claude Code** runs `claude --print` with your own config folder and login, but loads no settings file (`--setting-sources ""`).
  The run's sandbox settings come from `claude-settings.json` through `--settings`, the staged skills from a one-run plugin through `--plugin-dir`, and the repository's `CLAUDE.md` through `--add-dir`.

Before resetting anything, the runner checks that visual verification can run.
It resolves a browser, launches it and renders a test diagram through the site renderer:

- `--browser PATH`, or else `CHROME_PATH`, names the browser explicitly; a missing or non-executable path is an error, never replaced by another browser
- without either, Playwright's Chromium must be installed; run `bunx playwright install chromium` once

The test render has 60 seconds to finish.
If the browser or the renderer fails, or runs past that, no fixed diagram is reset and no run directory is created.
A browser past that deadline is killed, never waited on.
SIGINT, SIGTERM or SIGHUP kills every open render browser at once, so an unresponsive browser never keeps a run alive.

The agent then receives the verified browser as `CHROME_PATH` and a `tmp/` folder inside its run directory as `TMPDIR`.
`CHROME_ARGS` adds space-separated Chromium flags to every render launch, such as `--single-process` inside a macOS sandbox.

After the agent finishes, the runner runs its post-checks, each to completion, so one failure never hides another:

- **family:** each comparison keeps its original diagram family
- **fresh:** no selected `diagram-fixed.md` is an earlier repair restored from the working tree or the last commit
- **lint:** strict lint, as `bun run validate:examples` runs it, reports zero Diagnostics
- **profile:** every fence carries the staged skill's `design_profile.ts mermaid-config` output in its frontmatter and takes its group colours from `group-styles`; any theme colour it adds comes from `palette` or `group-styles`, and it never sets `theme`
- **renders:** the selected comparisons render into `renders/` inside the run directory, as described below
- **scope:** every unselected example's `diagram-fixed.md` is unchanged

The profile check reads the staged `mermaidjs-diagrams` skill, so a run without `--skill` for it stops before the reset.

A missing, empty or invalid artifact fails the renders check, and the manifest stays there as evidence.
`--render matched` checks each theme on its own page colour only; the default `--render full` keeps the whole matrix.
The run writes `report.json` to its run directory with the selected examples, the agent's exit status, each check's result and every strict Diagnostic.

If the agent fails, the run keeps its exit status even when a post-check also fails.
If the agent does not finish, out of quota or cancelled, each selected `diagram-fixed.md` returns to what it was before the reset, after the post-checks.
Its attempt stays in `attempt/` in the run directory.

Run `make site` after repairs, or `make site-serve` to review them in the local site.

## Run an eval Shell

The eval runner repairs a Shell of Cells, one fresh agent session per Cell at effort `low`:

```sh
bun run eval:examples --shell S1 --skill /path/to/jpai-essentials/skills/mermaidjs-diagrams
```

`--shell` takes an id from S1 to S18, or a name `<scope>-<tier>-<flavour>-<host>-<harness>` where `*` stands for every value of a part.
The [catalogue](evals/catalogue.ts) lists every Shell, scope and Model Tier.
A Shell that reaches tier 4 runs only with `--allow-t4`.

`--cells 10,30` narrows a Shell to some of its Cells, each named by its example number or its whole Cell id.
A name that matches no Cell of the Shell stops it before any Cell runs.

So far the runner stages every Flavour on the `github` Host, and a Shell that needs another Host stops before any Cell runs.
`osakanights` and `v2ai` stage the skill with that design profile.
`raw` stages no skill and no profile, and its prompt leaves out the skill prompt.
A raw row has no profile check and no skill revision (SLOP-0060).

By default every Cell repairs its own copy of the checkout, under `tmp/examples/evals/cells/<cell_id>/<time>/workspace/`:

- the copy holds every tracked and unignored file, uncommitted edits included, and links the installed `node_modules`
- it is never a git worktree, but a repository of its own with one commit, so git inside it never reaches the checkout
- the checkout's own `diagram-fixed.md` files stay as they are
- Cells run in parallel, `--jobs N` at a time, 2 by default so one account is not flooded
- each Cell's directory keeps its `agent.log`, and its workspace keeps the repair, report and renders
- every Cell, in place or not, keeps the repair the agent left and its report in `evidence/` in its directory

`--inplace` repairs the checkout itself, one Cell at a time, so the repairs are ready for `make site-serve`.
It refuses a Shell in which two Cells share an example.

Every Cell appends one row of kind `run` to `tmp/examples/evals/history.jsonl`, passed or failed.
A row records the Cell id, the Shell, the time, and the repository and skill revisions.
It also records the parameters, the agent's exit, each post-check's result, `passed` and `wall_s`.
`passed` is true only when the agent exits zero and every post-check passes, and `wall_s` is the agent process's wall-clock time.

### Session metrics

Each Cell copies its agent's session log into `evidence/sessions/` and fills the row's `session` from it (SLOP-0061):

- **Claude Code:** the transcript at its derived path under the config folder, `projects/<working directory>/<session id>.jsonl`, and any subagent transcripts beside it
- **Codex:** every rollout under the run's private `CODEX_HOME`, one per thread

The row's `session` holds:

- `tokens` and `cost_usd` over the agent's threads, root and subagents, each call priced at its own model's rates from [`prices.toml`](evals/prices.toml)
- `turns`, one per model call, and `tool_calls` and `tool_calls_failed`
- `threads`, one entry per thread with its own figures and model
- `approvals`, the automatic reviewer's approved and refused counts, and each decision with its command and the thread it judged
- `reviewer_tokens`, the tokens of Codex's reviewer thread, whose model `prices.toml` declares unbilled

A Cell stops, with no row, when the session log cannot account for itself:

- its log is missing from its derived path
- a spawn has no transcript, or a transcript names no spawn
- a model has no price
- the reviewer gives a decision the parser does not know

Rows written before session metrics have no `session`.

A cancelled Cell's row has no checks, and no further Cell starts.
The command exits nonzero when any Cell fails, and exits as soon as the Shell is done.

A Shell watches for stalls in three places:

- **Heartbeat:** each minute it prints its progress and how long each running Cell has run, so a silent Shell has hung
- **Agent deadline:** an agent still running after 20 minutes is killed, and its row is marked `stalled` with no checks; the other Cells still run
- **Preflight deadline:** a test render past 60 seconds fails its Cell, which stops the Shell, since the browser is not working
- **Browser deadlines:** a browser launch past 30 seconds is killed
- **Render deadline:** each example has its own 30 seconds to render, and one that runs over fails alone
- **Errors at once:** a Cell that cannot run prints why as soon as it happens

## Annotate a run

A run can pass every check and still show something worth recording, such as a sequence diagram split into too few fences.
An Annotation records that observation against the run, without editing its row:

```sh
bun run eval:annotate --run tmp/examples/evals/cells/<cell_id>/<time> \
  --tag under-split --note "112 messages split into only 2 fences"
```

`--run` takes the run's `dir`, absolute or from the repo root, and it must match a run row.
Repeat `--tag` for several tags, each in lowercase kebab-case.

The command copies the run's `agent.log`, repair and report into `tmp/examples/evals/annotations/<cell_id>/<time>/`.
It then appends a row of kind `annotation` with the run's `dir`, the tags, the note, that folder and each file's SHA-256.
The copy outlives the Cell directory, and a tag counted across runs shows whether an observation repeats.
Every history row names its kind, and a row without one stops any read of the history.

## Verify renders

A renderer can exit successfully and still write an empty or truncated image.
The render verifier draws every Mermaid fence in each Viewer Scenario and checks each file it writes:

- light and dark themes
- white, black and transparent backgrounds
- PNG and SVG formats

```sh
bun run render:examples
```

Pass one or more folder names to render only those examples.
The expected artifact count comes from the parsed Mermaid fences, so a missing artifact fails the run.
Each failure names its scenario as `example#fence/theme/background/format`.

Each run writes to a new `tmp/renders/<time>/comparison/` folder, with a `manifest.json` recording source hashes, scenarios, artifact paths, sizes and dimensions.
Use `--out DIR` for another new folder inside `tmp/`.

The scripts check their paths before they reset a comparison or launch a browser:

- a selected example must be a real folder inside `examples/diagrams/`, and its diagram files real files inside it
- output goes to a new folder inside the project's `tmp/`, reached without filesystem links
- every artifact, manifest and Acceptance Record is created exclusively, so an existing path cannot redirect or overwrite evidence

A run directory given with `--run-dir` must therefore also be inside `tmp/`.

Pass `--matched` for the fast matched-background matrix.
Comparisons must render.
Originals can fail on purpose, so `--originals` renders them into `tmp/renders/original/` and records their render errors instead of failing.

The verifier uses the site's pinned Mermaid and Playwright's Chromium.
Install that browser once with `bunx playwright install chromium`, or set `CHROME_PATH` to an installed Chrome or Chromium executable.
`bun run test:render` checks the verifier itself against real renders, and needs the same browser.
It also checks each Viewer Profile against a browser's paint of its host, which reads the built site, so run `make site` first.
The documentation site's CI build runs both and uploads the renders as the `diagram-renders` artifact.

`bun run test:render` runs the viewer comparisons as parallel `RENDER_SHARD` processes beside the other browser tests, and prints one summary with each process's log under `tmp/browser-tests/`.
Set `RENDER_JOBS` to change the shard count, which defaults to half the available cores.

## Validate current outputs

Strict Validation checks the repaired outputs as they stand, with no Finding Budget:

```sh
bun run validate:examples
```

Each selected example must keep its family and facts.
Each `diagram-fixed.md`, and all of them as one combined document, must report zero Diagnostics through the package's remark adapter with every policy at its default.
A lint control comment such as `<!-- lint disable -->` fails it, since it could silence a policy.
`bun run check` runs this gate over every example.
Pass folder names to validate only those, `--render` to also render the full matrix, and `--report FILE` for a JSON report inside `tmp/`.

## Accept comparisons

An aggregate pass can hide one comparison's regression, so each comparison is accepted on its own evidence:

```sh
make site
bun run accept:examples
```

For each selected example, the Acceptance Record in a new `tmp/acceptance/<time>/` folder records five checks:

- **family:** it keeps its original diagram family
- **facts:** a same-family comparison keeps every label, relationship, message order and number of its original
- **findings:** every package policy passes, except diagram findings within its Finding Budget
- **renders:** every artifact in the full matrix renders and validates
- **site:** the built site has its page, and both downloads match their sources

The record also lists the budgeted limitations it still shows.
Its `strict` field is true only when the comparison reports no Diagnostics at all.
A comparison accepted within its Finding Budget is reported as not strict; budgeted findings are never strict lint success.

The run also checks that a combined document of the selected comparisons reports exactly what each reports alone.
Pass folder names to accept only those examples, and `--site DIR` for a site built elsewhere.
The documentation site's CI build runs acceptance and uploads the records with the renders.

