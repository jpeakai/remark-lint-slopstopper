## Use the repair skill

Use **jpai-essentials:mermaidjs-diagrams**, the `mermaidjs-diagrams` skill in the **jpai-essentials** plugin from **jpeakai/skills**.
Read its `SKILL.md`, `resources/color_theming.md` and only the references relevant to the assigned diagram family.
When a local skill path is supplied, read that copy and its resources.

Apply the skill's palette guidance.
Follow the skill's fence contract exactly.
A post-check fails a fence whose frontmatter is not the `mermaid-config --diagram TYPE` output for its own diagram type, or whose colours are not from `group-styles`.
This package's lint replaces the lint gate the skill names.
