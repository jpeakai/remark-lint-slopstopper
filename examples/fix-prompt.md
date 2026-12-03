# Repair the diagram examples

Use **jpai-essentials:mermaidjs-diagrams**, the `mermaidjs-diagrams` skill in the **jpai-essentials** plugin from **jpeakai/skills**.
Read its `SKILL.md`, `resources/color_theming.md` and only the references relevant to the assigned diagram family.
When a local skill path is supplied, read that copy and its resources.

Assign each subagent one numbered folder under `examples/diagrams/` and exclusive write ownership of its `diagram-fixed.md`.
Keep scratch output under `tmp/{example-folder}/`.
Treat `diagram.md` as immutable diagram facts.
The runner resets the selected fixed files from their originals before starting.

Preserve labels, relationships, ordering and numeric values.
Split dense diagrams only when every fact remains recoverable from the resulting views.
For a portable translation, preserve the original diagram's meaning and explain the changed representation in the comparison file.

Apply the skill's palette guidance and verify both light and dark viewers.
Lint with this package, `@jpeakai/remark-lint-slopstopper`, in place of the lint gate the skill names.
Build it once from the working tree, so repairs are checked against the current rules.
Then run its Mermaid policies after each repair batch:

```sh
bun run build
bun dist/cli.js --mermaid-only "examples/diagrams/$example/diagram-fixed.md"
```

Do not weaken rules, discard facts or alter the originals to obtain a pass.
Report the exact command and any finding that remains unresolved.
After all repairs, verify the selected fixed files together and run `make site` to refresh the comparison pages.
