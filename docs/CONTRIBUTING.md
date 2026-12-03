# Contributing documentation policies

Start with the [package architecture](ARCHITECTURE.md), then the [Rule Definition map](../src/rules/README.md), which shows the integration interface with a worked example of each policy kind.
The custom plugin is exported as `@jpeakai/remark-lint-slopstopper/remark`; the root `@jpeakai/remark-lint-slopstopper` export is an upstream recommended preset.
Adding a custom policy does not automatically enable it in the root preset.

## Add a prose rule

1. Add its identifier to `PolicyRuleId` in [`src/types.ts`](../src/types.ts).
2. Write its Rule Definition in `src/rules/prose/{short-name}.ts` with `defineProseRule`, and colocate its behaviour tests.
   Declare its scope, the options it reads and whether it fixes.
3. Add the definition to `PROSE_RULE_DEFINITIONS` in the [Rule Registry](../src/rules/index.ts).
   The [prose engine](../src/prose/analyze.ts) then applies its scope and supplies the shared context and every enabled policy's options.
4. Return `Diagnostic[]` with the full identifier, a useful message and absolute UTF-16 source ranges.
5. Document what the rule detects, its options, what it fixes and its limits in [RULES.md](../RULES.md), ending its section with a link to its worked example.
   Update [README](../README.md) for configuration or default changes.
6. Add a section for the rule to the matching page under [`docs-site/docs/examples/prose/`](../docs-site/docs/examples/prose/), headed like its RULES.md section.
   Open each case with an `<!-- example: {short-name} -->` marker, adding `lint-only` and JSON options where needed.
   [`examples.test.ts`](../src/rules/prose/examples.test.ts) fails until every prose policy has a case, and checks each case through the remark plugin.

Keep policy decisions in the rule; put reusable source projections and language models in `src/document/`.
Every enabled custom rule is an error.
The adapter derives short configuration and suppression names from the registry, so do not duplicate rule lists there.
Add options to `RuleOptions` when a typed shared option is needed; per-rule settings override shared defaults.

## Reuse the document model

Accept `DocumentContext` when called by an orchestrator.
For direct callers, `createDocument(source, {tree, cwd})` is exported as `@jpeakai/remark-lint-slopstopper/document`.
Pass the actual host tree when available; reparsing source alone would lose upstream tree edits.
The optional `cwd` controls project vocabulary and defaults to the process working directory.

Use these entry points for assertions:

| Need | Entry point |
| --- | --- |
| Paragraphs with structural context | `document.paragraphs`, including `ancestors` |
| Prose eligibility | `runningProse(paragraph)` excludes table ancestry |
| Every text node, including table and heading text | `document.textNodes` |
| Rendered paragraph or text content | `document.projection(node).text` |
| Source range for projected characters | `projection.offsets` and `projection.endOffsets` |
| Sentences, word counts and lexical signals | `await document.language(node).sentences` |
| A language view for a following plugin | `node.data.language` |
| Original bytes and line endings | `document.source`, `document.eol` |

For example, an asynchronous assertion can inspect a sentence without owning NLP setup:

```ts
import assert from "node:assert/strict";
import { createDocument } from "@jpeakai/remark-lint-slopstopper/document";

const document = createDocument("The parser validates requests.");
const paragraph = document.paragraphs[0];
assert.ok(paragraph);
const view = document.language(paragraph.node);
assert.equal(view.requested, false);
const [sentence] = await view.sentences;
assert.ok(sentence?.terms.has("validate"));
assert.equal(sentence.wordCount, 4);
```

`LanguageSentence.start` and `end` are relative to projected text, not directly to Markdown source.
Map a sentence start through `projection.offsets[sentence.start]` and its last character through `projection.endOffsets[sentence.end - 1]`.
Do not add the paragraph offset blindly: escapes, entities, links and inline formatting change the mapping.
Use the current rules as examples for empty ranges and unsupported layouts.
Inline code projects as `CODE`; do not treat it as natural-language content.

Language is lazy: reading text or serialising the tree does not trigger NLP.
All policies reading the same node share one sentence Promise within a context.
Request sentences only when the enabled rule needs them, and do not add a second NLP pass.

## Work with project concepts

The first sentence request reads `CONCEPTS.md` in `VFile.cwd` for the remark plugin.
Direct contexts use their supplied `cwd` or the process working directory.
There is no ancestor search or global vocabulary cache.
All node views share a lazy vocabulary snapshot per context; a fresh context can observe file changes.

Supported definitions are a level-two or deeper heading immediately followed by a paragraph.
For example:

```markdown
## Work Bundle

A durable group of related tasks.

## Dispatch Record

A recorded handoff between workers.
```

Define aliases as separate heading entries; tables and list-only definitions are not extracted.
Only term names are imported, not surrounding definitions or fenced examples.
Compromise's literal lookup tags matching phrases as nouns in each sentence document.
Do not call global `addWords`, pass a project lexicon into the constructor, or mutate shared NLP world state.
This is lexical guidance, not semantic understanding; budgets still count each visible word.
Missing concepts files are optional, while other read failures remain visible.

## Add a Mermaid policy

1. Add the identifier to `PolicyRuleId` in [`src/types.ts`](../src/types.ts).
2. Implement the analysis in the appropriate Mermaid subsystem.
3. Write a thin Rule Definition in `src/rules/mermaid/{short-name}.ts` with `defineMermaidRule`, declaring whether it reads statistics or surfaces.
4. Add it to `MERMAID_RULE_DEFINITIONS` in the [Rule Registry](../src/rules/index.ts); the [Mermaid engine](../src/mermaid/analyze.ts) dispatches it per fence with a bound report.
5. Cover enabled and disabled behaviour, malformed syntax, multiple fences, source positions and style isolation.

Document the policy's identifier, options, thresholds and limits in [RULES.md](../RULES.md).
End its section with links to the [diagram comparisons](../examples/README.md) under `examples/diagrams/` that demonstrate it, adding a comparison when none does.

Keep official parser access within the serial Mermaid job.

Import Mermaid's internal types from [`compat/types.ts`](../src/mermaid/compat/types.ts) and read databases through [`compat/shapes.ts`](../src/mermaid/compat/shapes.ts), never from `mermaid/dist/` directly.
Do not extract diagram syntax with regular expressions when the canonical parser model supplies it.
For colour assertions, read the Surface Analysis from `analyzeSurfaces` in [`contrast/analysis.ts`](../src/mermaid/contrast/analysis.ts) and keep thresholds in the policy.
Report its `unsupported` entries rather than treating a partial analysis as a pass.
Consult the [Mermaid README](../src/mermaid/README.md) and [split planner README](../src/mermaid/splitting/README.md) for their local contracts.

## Add an automatic edit deliberately

A diagnostic carries a `fix` only after `document.safeEdit(edit, expectation)` accepts it.
Declare the exact change the edit makes:

| Expectation | Edit |
| --- | --- |
| `same-tree` | Whitespace only |
| `same-shape` | A glyph swap |
| `replace-paragraph` | A List Promotion |

Offer no edit when the input is ambiguous, and leave the finding for a human.
Declare `fixes: true` in the Rule Definition and add it to the fix sequence in the [Rule Registry](../src/rules/index.ts).
The adapter applies one policy's visible edits per round in that order, and the registry fails to typecheck while the two disagree.
Preserve the `validateBatch` check in the prose orchestrator, which verifies each policy's edits together.

Source ranges must not overlap.
Suppression must run before edit selection, then the adapter reparses and reports until stable.
Do not serialise unrelated Markdown or rewrite Mermaid fences through a generic Markdown serializer.
Verify targeted edits, unchanged surrounding bytes, recheck and idempotence.

## Verify the change

Run `bun run format` after editing TypeScript.
It applies Biome's required-brace fixer, ESLint's blank-line rules, then Biome formatting at a 120-character target.
The tools have separate responsibilities, described in [Coding standards](CODING_STANDARDS.md#readability).
`bun run lint` checks both without changing files.

For documentation-site changes, run `make site` and review `make site-serve` locally.
See [the site workflow](documentation-site.md) for the source map and preview address.

For CLI changes, run `bun run build` and `node dist/cli.js --help` as well as the package checks.
Verify the packed binary when changing dependencies, exports or the `bin` entry.
`bun run test:consumer` packs the package and installs the archive into a clean project without install scripts.
It then checks every export, the CLI and the type declarations from there.
It needs registry access to install dependencies, and CI runs it after the package check.

From the repository root:

```sh
bun run check
bun run test:node
```

The package check runs the gates listed in the [coding standards](CODING_STANDARDS.md): formatting, strict linting, strict TypeScript, both Knip modes and tests with per-file coverage.
Write tests to the [coding standards](CODING_STANDARDS.md).
For Mermaid changes, use the multi-diagram corpus and independently verify complete split outcomes where affected.
For documentation diagrams, run the published Mermaid parse, complexity and dual-theme contrast gate.

Update the [package architecture](ARCHITECTURE.md) for shared contract changes, the [Mermaid README](../src/mermaid/README.md) for subsystem changes, and the [splitting README](../src/mermaid/splitting/README.md) for planner changes.

## Record a decision

Write each binding decision as a new `docs/adrs/AREA/NNNN-slug.md` from [the record template](adrs/TEMPLATE.md), under the area it governs (`dev`, `prose`, `mermaid` or `api`) with the next free number, in the same change that makes it.
Add it to [the index](adrs/README.md), and add each relation to the Relates to row of both records.
A change of mind is a new record that supersedes the old one; only the old record's Status and Relates to rows change, and it moves to `docs/adrs/superseded/`.
Run `make adr-audit`, which fetches the adr skill's audit at a pinned commit and fails on any red finding.

## Release a version

Releases publish to npm from GitHub Actions through Trusted Publishing, so no npm token is stored anywhere.

1. Bump `version` in `package.json`.
2. Move the `Unreleased` entries in `CHANGELOG.md` under a `## x.y.z - date` heading.
3. Merge both to `main`.
4. Run `gh workflow run publish.yml --ref main`.

The workflow refuses a version that is already tagged or already on npm.
It drafts a GitHub release from the version's changelog section, publishes to npm, then publishes the release.
A successful release then deploys the documentation site.
