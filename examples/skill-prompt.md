## Use the repair skill

Use **jpai-essentials:mermaidjs-diagrams**, the `mermaidjs-diagrams` skill in the **jpai-essentials** plugin from **jpeakai/skills**.
Read its `SKILL.md`, `resources/color_theming.md` and only the references relevant to the assigned diagram family.
When a local skill path is supplied, read that copy and its resources.

Apply the skill's palette guidance.
Follow the skill's fence contract, with the one exception below.
A post-check fails a fence whose frontmatter lacks the `mermaid-config --diagram TYPE` output for its own diagram type, or whose group colours are not from `group-styles`.

**The exception:** when a fence built to that contract still fails a contrast policy, add theme colours from the design profile.
This overrides the contract's ban on `themeCSS` and other `themeVariables`.

- Colour the whole diagram, not only the part with the finding.
  No section, group, node or band keeps Mermaid's own colour.
- Give each section or group its own categorical colour, with text that reads directly on it.
  Outline only text drawn straight on the page.
- Keep every printed `mermaid-config` value unchanged, and never set `theme`.
- Take each added colour from `design_profile.ts palette`, in either mode, as hex, or from `group-styles`; a `themeCSS` outline takes the white the lint audits.
- Behind text the host colours, use a `group-styles` tint, which lets the canvas show through in either mode.
- Add colours through `themeVariables`, the diagram's own config block, `themeCSS`, or C4's `UpdateElementStyle` and `UpdateRelStyle`.

This package's lint replaces the lint gate the skill names.
