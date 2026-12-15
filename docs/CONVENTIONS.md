# Documentation Conventions

How `remark-lint-slopstopper` organises its documentation.
Agents and humans: consult this before creating, moving or renaming any doc.
Lines marked *(defaulted)* come from the `standard` flavour rather than from what the repo already does, so the Maintainer can veto them.

## Dialect

- **Flavour:** standard, with the ADR surface on file-per-decision
- **Docs taxonomy:** `RULES.md` is the only root reference doc, and contributor and agent references live under `docs/`.
  Each subsystem under `src/` keeps a `README.md` architecture note, and topic files under `docs/` stay flat and kebab-case *(defaulted)*
- **Glossary:** `docs/GLOSSARY.md`, one H2 per Title Case term in alphabetical order under one relationship diagram, new terms added in the same change
- **ADR layout:** file-per-decision, with each record authored as `docs/adrs/AREA/NNNN-slug.md`, AREA being `dev`, `prose`, `mermaid` or `api`, from `docs/adrs/TEMPLATE.md` and listed in `docs/adrs/README.md`; the retired okf-yaml bundle stays in git history under `adrs/`
- **Record ids:** prefixed `SLOP-`, written in each record's title as `SLOP-NNNN`
- **Relations:** one Relates to row per record, with every relation recorded on both records
- **Generated paths:** none
- **Decision gate:** none in the repo; `make ci` only asserts the tree is clean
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
| `examples/scripts/` | Diagram repair, render and acceptance harness: a workspace subproject with its own `package.json`, type check and lint | Contributors | The repair workflow changes |
| `scripts/` | Package verification that runs against the packed archive | Contributors | Release verification changes |
| `src/mermaid/fixtures/` | Aggregate regression inputs for whole-document analysis | Contributors | A tested contract changes |
| `docs/adrs/AREA/NNNN-slug.md` | Immutable accepted decisions, one per file | Both | A binding decision is made, or a later one relates to it |
| `docs/adrs/superseded/NNNN-slug.md` | Records a later decision superseded, kept for their reasoning | Both | A record is superseded |
| `docs/adrs/README.md` | Index of every record with its decision and status | Both | A record is added or its status changes |
| `docs/adrs/TEMPLATE.md` | The shape of a new record | Contributors | The record shape changes |
| `docs/CONVENTIONS.md` | This dialect declaration | Both | A documentation convention changes |
| `docs/documentation-site.md` | How to build, preview and edit the documentation site | Contributors | The documentation workflow changes |
| `docs/component-roles.md` | How the design profile, the skills, the lint and the post-checks rank, and how to trace a fault through them | Contributors and Agents | A component's role changes |
| `docs/cli.md` | Standalone CLI flags, inputs, output and exit codes | Consumers | The CLI contract changes |
| `docs/presenting-diagram-changes.md` | How to present a diagram change for review as a richdocs before and after page | Contributors and Agents | The review page changes |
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
- Records are `AREA/NNNN-slug.md`, numbered in one sequence across the areas, and a number is never reused.

## Pointers

- ADR directory: `docs/adrs/`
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
