# SLOP-0038: The MkDocs site includes canonical reference documents at build time

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-26 |
| **Summary** | Task guides live in docs-site, while a build hook exposes the existing reference documents without duplicate sources |
| **Tags** | documentation, tooling |
| **Relates to** | See also [SLOP-0043](0043-release-deploys-skip-repeat-browser-checks.md) (the strict MkDocs build that validates links stays in every run)<br>Extended by [SLOP-0062](0062-included-subsystem-documents-publish-under-internals.md) (the route each included document publishes at) |
| **Enforced in** | docs-site/mkdocs.yml, which defines the reading order and strict link validation<br>docs-site/hooks.py, which exposes canonical repository documents as build-time files<br>pyproject.toml and uv.lock, which resolve the documentation and decision-rendering dependencies<br>the site and site-serve targets in Makefile |

## Decision

### The lens

#### Given

consumers need a navigable local site, while the rule and architecture references already have canonical homes

#### We prefer

authored MkDocs guides under docs-site and build-time inclusion of canonical reference documents, with locked Python tooling

#### Because

readers get a curated path from first use to reference without maintaining competing copies of the same contracts

#### Unless

a document gains a different audience or purpose that warrants an independently authored page

## Consequences

### Pros

- A strict build rejects missing internal pages and anchors.
- The local preview watches both guides and canonical reference documents.
- Existing relative document links remain local, while implementation links reach the repository browser.
- The Python project supplies decision-rendering dependencies through its own dependency group.

### Cons

- Building the site needs uv and Python as well as the package's TypeScript tooling.
- The inclusion hook must be updated when a canonical reference document is added or moved.
