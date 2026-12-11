# SLOP-0062: Included subsystem documents publish at reader-facing routes under internals

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-10 |
| **Summary** | The site publishes each included subsystem README at a named route under internals/, and its old repository-path route redirects there |
| **Tags** | documentation, tooling |
| **Relates to** | Extends [SLOP-0038](0038-mkdocs-includes-canonical-reference-documents.md) (names the route each included document publishes at) |
| **Enforced in** | docs-site/hooks.py, whose ROOT_PAGES maps each repository document to its site page<br>docs-site/mkdocs.yml, whose Internals section lists those pages |

## Decision

### The lens

#### Given

the site includes subsystem READMEs at build time, and their repository paths such as src/mermaid/splitting/ became their site routes

#### We prefer

a route named for the reader's task under internals/, such as internals/split-planning/, over a route that mirrors the source tree

#### Because

a reader browses the site by topic, and a source path leaks the code layout into every link and breadcrumb

#### Unless

a page's audience is code navigation itself, where the source path is the topic

## Consequences

### Pros

- Internals pages sit together in the site's URL space.
- Moving a README in the source tree no longer changes a published URL.
- Links already shared at the old routes keep working through redirects.

### Cons

- The hook must resolve each included page's relative links against its repository path, not its site route.
