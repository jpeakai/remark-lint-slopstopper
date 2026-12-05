# Repair the diagram examples

Use **jpai-essentials:mermaidjs-diagrams**, the `mermaidjs-diagrams` skill in the **jpai-essentials** plugin from **jpeakai/skills**.
Read its `SKILL.md`, `resources/color_theming.md` and only the references relevant to the assigned diagram family.
When a local skill path is supplied, read that copy and its resources.

Assign each subagent one numbered folder under `examples/diagrams/` and exclusive write ownership of its `diagram-fixed.md`.
Keep scratch output under `tmp/{example-folder}/`.
Treat `diagram.md` as immutable diagram facts.
Repair each reset file from its original. Never restore an earlier repair from git history, an archive or another run; a post-check fails any file that matches one.
The runner resets the selected fixed files from their originals before starting.

Preserve labels, relationships, ordering and numeric values.
Keep every diagram's type: a repair never translates a diagram into another Mermaid family.
Split dense diagrams only when every fact remains recoverable from the resulting views.

Apply the skill's palette guidance and verify both light and dark viewers.
Follow the skill's fence contract exactly.
A post-check fails a fence whose frontmatter is not the `mermaid-config --diagram TYPE` output for its own diagram type, or whose colours are not from `group-styles`.

Lint with this package, `@jpeakai/remark-lint-slopstopper`, in place of the lint gate the skill names.
Build it once from the working tree, so repairs are checked against the current rules.
Then run every policy after each repair batch, prose included, as the strict lint post-check does:

```sh
bun run build
bun dist/cli.js "examples/diagrams/$example/diagram-fixed.md"
```

## Verify renders

Render verification is required, and the harness running you may restrict browsers.
Detect what this environment allows before launching anything, then take the first route that works:

1. **Launch headless Chromium directly**, as the skill's render script or `bun run render:examples` does.
2. **Relaunch Playwright's `chrome-headless-shell` with `--single-process`** when a macOS sandbox blocks the launch.
   Signs are `CODEX_SANDBOX=seatbelt`, a Chromium abort or `SIGTRAP` at startup, or a `mach-register` denial.
   Multi-process Chromium registers a Mach rendezvous service that such sandboxes deny; one process needs none.
   A full Chrome app still aborts, because it also needs launch services, so point `CHROME_PATH` at the headless shell.
   It lives under the Playwright cache, for example `~/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell`.
   With `bun run render:examples`, set `CHROME_ARGS=--single-process`; elsewhere, pass it in Playwright or Puppeteer launch `args`.
3. **Use the harness's own browser tool**, if it provides one.
4. **Request to run the render command outside the sandbox**, where the harness offers approval, with a one-line justification.
5. **Run every check that needs no browser** when no route renders: parse, complexity and contrast through this package.
   Report renders as unverified, listing each route tried and its error.

Try each route once; a failed launch can raise an operating system crash report.
Report which route verified the renders.

Do not weaken rules, discard facts or alter the originals to obtain a pass.
Report the exact command and any finding that remains unresolved.
After all repairs, verify the selected fixed files together and run `make site` to refresh the comparison pages.
