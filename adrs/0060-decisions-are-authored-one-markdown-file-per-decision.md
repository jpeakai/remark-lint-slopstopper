# SLOP-0060: Decisions are authored as one markdown file per decision, checked by the adr skill's audit

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-02 |
| **Summary** | Records are authored in adrs/NNNN-slug.md, and the okf-yaml sources, generator and render gate are retired |
| **Tags** | tooling, records |
| **Relates to** | Supersedes [SLOP-0001](0001-vendor-the-generator-into-the-bundle.md) (the vendored okf-yaml generator, schema and templates are retired with the YAML sources they rendered) |
| **Enforced in** | adrs/NNNN-slug.md, adrs/README.md and adrs/TEMPLATE.md<br>the adr-audit target in the Makefile, which fetches the adr skill's audit at a pinned commit and fails on any red finding<br>the ci target, which runs the audit and fails when the tree is dirty |

## Decision

### The lens

#### Given

Each decision was a YAML record plus a markdown view rendered by a vendored copy of the okf-yaml generator, which needed its own schema, templates and a freshness gate.
No script, gate or derived view in this repo reads the records as data.
The adr skill recommends okf-yaml only when such a consumer exists, and its audit checks a file-per-decision surface without a generator.

#### We prefer

one markdown file per decision, `adrs/NNNN-slug.md`, authored directly with a metadata table, the Given, We prefer, Because and Unless lens and its consequences, with every relation recorded on both records, and the adr skill's audit run at a pinned commit as the gate, over YAML records rendered to markdown by a vendored generator.

#### Because

the markdown is what readers and agents read, so authoring it directly removes a render step, a class of generated files that must never be edited, and Python the repo does not maintain.
The audit still checks ids, structure, relations, supersession and edits to accepted records.

#### Unless

a script, gate or derived view comes to read the records as data, in which case typed YAML sources earn their generator again.

## Consequences

### Pros

- A decision is written and reviewed in the file a reader opens, with no regenerate step.
- The repo drops the vendored generator, its schema, its templates and the generated graph views.
- Relations sit on one metadata row that the audit does not count as the argument, so adding an inverse is never an edit to an accepted record.

### Cons

- The audit is fetched from the adr skill's repository, so `make ci` needs network access to GitHub and pypi.org.
- Relations are prose links rather than typed fields, so nothing renders them as a graph.
