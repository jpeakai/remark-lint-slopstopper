---
type: Architecture Decision
title: A release deploy builds the site without repeating the browser checks
description: The Docs deploy after Publish builds strictly and deploys, while every other run keeps the browser checks
tags: [ci, documentation-site]
status: accepted
accepted_on: 2026-12-01
enforced_in:
  - .github/workflows/docs.yml, whose mode step sets checks=false only for a workflow_run event and gates every browser step on it
  - .github/workflows/docs.yml, which caches the Playwright browser build keyed on the installed Playwright version and installs only system packages on a cache hit
  - docs/documentation-site.md, which states which deploys run the browser checks
generated: { by: human:maintainer, at: 2026-12-01T00:00:00Z }
---

<!-- GENERATED from SLOP-0047 by okf_render.py. Do not edit; edit the .yml and regenerate. -->

## Relates to

- See also [SLOP-0040](0040-mkdocs-includes-canonical-reference-documents.md) (the strict MkDocs build that validates links stays in every run)

## Decision

### The lens

#### Given

a deploy after Publish builds a commit that already passed the same browser checks on its pull request and its push to main, and those checks take most of the run

#### We prefer

building strictly, uploading and deploying only, with a cached browser build for the runs that do check, over repeating every browser check on each release deploy

#### Because

the repeat checks guard nothing new, and a shorter deploy puts the released documentation live sooner

#### Unless

the deploy has no prior run guaranteeing its commit, as with workflow_dispatch, in which case it runs every check

## Consequences

### Pros

- A release deploy spends its time on the strict build, the upload and the deploy.
- Runs that check download Chromium once per Playwright upgrade rather than every run.

### Cons

- A release deploy uploads no diagram-renders artifact, so render evidence for a released commit comes from its push to main.
- A check that depends on runner state rather than the commit could pass on main and fail later without a release deploy noticing.
