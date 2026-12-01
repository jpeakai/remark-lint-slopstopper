# Documentation Conventions

How `remark-lint-slopstopper` organises its documentation.
Agents and humans: consult this before creating, moving or renaming any doc.
Lines marked *(defaulted)* come from the `standard` flavour rather than from what the repo already does, so the Maintainer can veto them.

## Dialect

- **Flavour:** standard, with the ADR surface on `okf-yaml`
- **Docs taxonomy:** `RULES.md` is the only root reference doc, and contributor and agent references live under `docs/`.
  Each subsystem under `src/` keeps a `README.md` architecture note, and topic files under `docs/` stay flat and kebab-case *(defaulted)*
- **Glossary:** `docs/GLOSSARY.md`, one H2 per Title Case term in alphabetical order under one relationship diagram, new terms added in the same change
- **ADR layout:** `okf-yaml`, with records authored in `adrs/NNNN-slug.yml` and markdown generated from them
- **Record ids:** prefixed `SLOP-`, enforced by the id pattern in `adrs/record.schema.json`
- **Generated paths:** `adrs/*.md` and `adrs/graph.*`
- **Regenerate:** `make fix`, and `make ci` asserts the tree is clean afterwards
- **Agent files:** `AGENTS.md` at root is canonical, and `CLAUDE.md` beside it holds only `@AGENTS.md`; no nested agent files
- **Ticketing:** GitHub Issues, per `docs/TICKETING.md`
- **Changelog:** `CHANGELOG.md` at root, Keep a Changelog with SemVer, and its section for a version is that release's notes
- **Proposals and RFCs:** not used *(defaulted)*

## Layout map

| Path | Charter | Audience | Changes when |
|---|---|---|---|
| `README.md` | Orientation, install, configuration and routing | Consumers | Purpose or entry points change |
| `docs/CONTRIBUTING.md` | How to add a policy, extend the document model and verify a change | Contributors | The dev workflow changes |
| `docs/CODING_STANDARDS.md` | How code is written, with pointers to the tool configs that enforce it | Contributors and Agents | A coding convention is adopted or retired |
| `AGENTS.md` | Agent invariants and pointers, no restated conventions | Agents | Commands or hard boundaries change |
| `CLAUDE.md` | Exactly `@AGENTS.md`, nothing else | Claude Code | Never |
| `docs/GLOSSARY.md` | Ubiquitous language, one canonical term per concept | Both | A domain term enters code or conversation |
| `docs/ARCHITECTURE.md` | Package boundaries, shared models, event and data flow | Contributors | A shared contract changes |
| `RULES.md` | Reference for every lint rule: what it detects, its options and defaults, what it fixes, its limits and a link to its worked example | Consumers | A rule, option or default changes |
| `docs/TICKETING.md` | How work is tracked in GitHub Issues | Contributors and Agents | The ticketing workflow changes |
| `src/**/README.md` | Architecture of the subsystem in that directory | Contributors | That subsystem's design changes |
| `examples/` | Runnable remark configs, shared budgets, translations, viewer profiles and repair guidance | Consumers | An entry point, option or shared example input changes |
| `examples/diagrams/` | Numbered diagram comparisons, one `{NN}-*` folder per original and revision | Consumers | A diagram comparison is added, renamed or repaired |
| `examples/scripts/` | Diagram repair runner and local skill selection | Contributors | The repair workflow changes |
| `scripts/` | Package verification that runs against the packed archive | Contributors | Release verification changes |
| `src/mermaid/fixtures/` | Aggregate regression inputs for whole-document analysis | Contributors | A tested contract changes |
| `adrs/*.yml` | Immutable accepted decisions, authored as data | Both | A binding decision is made |
| `adrs/record.schema.json`, `adrs/okf_render.py`, `adrs/templates/` | The bundle's schema, templates and generator | Contributors | The record shape or rendering changes |
| `adrs/*.md`, `adrs/graph.*` | Generated reading surface for those records | Both | Never edited, only regenerated |
| `docs/CONVENTIONS.md` | This dialect declaration | Both | A documentation convention changes |
| `docs/documentation-site.md` | How to build, preview and edit the documentation site | Contributors | The documentation workflow changes |
| `docs/cli.md` | Standalone CLI flags, inputs, output and exit codes | Consumers | The CLI contract changes |
| `docs-site/docs/` | Site landing page, task guides and API summaries | Consumers | A user workflow or public contract changes |
| `docs-site/docs/examples/` | The examples index and the prose example pages, grouped as `RULES.md` groups the prose policies, holding every worked before-and-after prose case | Consumers | A prose policy's detection or edit changes |
| `docs-site/mkdocs.yml`, `docs-site/hooks.py` | Site navigation and inclusion of canonical repository documents | Contributors | The reading surface changes |
| `docs-site/diagrams.js` | Browser rendering and the enlarged diagram viewer | Consumers | Diagram interaction changes |
| `CHANGELOG.md` | Release notes, one section per version | Consumers | A version is released |
| `LICENSE` | The MIT licence the package ships under | Consumers | The licence changes |
| `SECURITY.md` | Missing: how to report a vulnerability | Consumers | The reporting route changes |

## Naming

- Repository meta-files are UPPERCASE, whether at root or under `docs/`.
- The root keeps only the agent files and these meta-files, and the rest live in `docs/`:
  - `README.md`
  - `RULES.md`
  - `CHANGELOG.md`
  - `LICENSE`
- A subsystem's architecture note is the `README.md` of its directory.
- Topic files inside `docs/` are lowercase kebab-case.
- Records are `NNNN-slug.yml`, and a number is never reused.

## Pointers

- ADR directory: `adrs/`
- Docs site source: `docs-site/docs/`, with `README.md`, `RULES.md` and the subsystem READMEs included at build time by `docs-site/hooks.py`; `docs/` is never published
- Project vocabulary for the prose policies: `CONCEPTS.md` in the working directory, per `CONTRIBUTING.md`

## Required cross-links

- `AGENTS.md` points here, and at the ADR surface with a check-before-you-ask instruction.
- `AGENTS.md` points at `GLOSSARY.md` with both standing instructions.
- `README.md` points at `CONTRIBUTING.md`.
- `CONTRIBUTING.md` and `AGENTS.md` point at `CODING_STANDARDS.md`.
- `CONTRIBUTING.md` points at each architecture doc a change must update.

## Split and merge triggers

- A subsystem under `src/` earns its own `README.md` when its design no longer fits a section of `ARCHITECTURE.md`.
- `docs/` adopts Diátaxis folders when it passes roughly ten files.
