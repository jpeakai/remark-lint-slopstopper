# AGENTS.md

Operating instructions for agents working in `remark-lint-slopstopper`.

Read [docs/CONVENTIONS.md](docs/CONVENTIONS.md) before creating, moving or renaming any document.
It is the declared dialect and it outranks any general convention.

## Commands

```sh
bun run check  # typecheck, lint, dead-code scan and tests
make ci        # assert the tree is clean
```

## Decisions

Accepted decisions live in [`docs/adrs/`](docs/adrs/), one markdown file per decision, starting at [`docs/adrs/README.md`](docs/adrs/README.md).
Check existing decisions before raising an open question, and self-answer from a record where one applies.
Record a new binding decision as a new `docs/adrs/AREA/NNNN-slug.md` from [`docs/adrs/TEMPLATE.md`](docs/adrs/TEMPLATE.md) in the same change that makes it.
List it in the index, record each relation on both records.
An accepted record is never rewritten; a later decision supersedes it, both records say so, and the superseded record moves to `docs/adrs/superseded/`.

## Language

[GLOSSARY.md](docs/GLOSSARY.md) is the canonical vocabulary for this repo.
Use its terms for every identifier, filename and piece of prose, never an ad-hoc synonym.
When a new domain term enters the code or the conversation, add it to the glossary in the same change.

## Never

- Never rewrite the argument of an accepted decision record.
  Only its Status and Relates to rows may change, when a later record supersedes or relates to it.

## More

- [CODING_STANDARDS.md](docs/CODING_STANDARDS.md) for how code is written.
- [CONTRIBUTING.md](docs/CONTRIBUTING.md) for how to add a policy.
- [ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the package is laid out.
- [component-roles.md](docs/component-roles.md) for how the design profile, the skills, the lint and the post-checks rank when they disagree.
  Read it before asking where a fault lies.
