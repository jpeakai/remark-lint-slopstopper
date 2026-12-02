# SLOP-0001: The bundle carries its own copy of the okf-yaml generator, schema and templates

| Field | Value |
|---|---|
| **Status** | Superseded by [SLOP-0060](0060-decisions-are-authored-one-markdown-file-per-decision.md), accepted 2026-10-24, last changed 2026-12-02 |
| **Summary** | The adr skill's renderer is vendored into adrs/ and run by uv, so the bundle renders from a clone alone |
| **Tags** | tooling, okf-yaml |
| **Relates to** | Superseded by [SLOP-0060](0060-decisions-are-authored-one-markdown-file-per-decision.md) (the vendored okf-yaml generator, schema and templates are retired with the YAML sources they rendered) |
| **Enforced in** | adrs/okf_render.py, adrs/templates/ and adrs/record.schema.json<br>the fix target in the Makefile, which renders the bundle against the vendored schema<br>the ci target, which fails when a regenerate leaves the tree dirty |

## Decision

### The lens

#### Given

the reference generator is a single Python file whose only dependencies uv can supply without a project

#### We prefer

vendoring the skill's generator unchanged into adrs/ and running it with uv run --no-project, over depending on a shared package or porting it to TypeScript

#### Because

a clone of this repo then renders and gates its decisions with nothing outside it, while the copy stays provably the convention's

#### Unless

the repo gains its own Python project, at which point the generator's dependencies move into it

## Consequences

### Pros

- The bundle renders from this repo alone, with no package fetched from another repo.
- The only local divergence is the id pattern in the schema, so an upstream fix arrives by copying.

### Cons

- The repo carries Python it does not maintain, in a style that is not its own.
- The vendored copy drifts from the skill silently, because nothing checks the skill for changes.
- Rendering needs uv and access to pypi.org on first run.
