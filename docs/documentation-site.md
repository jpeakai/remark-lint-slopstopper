# Preview the documentation site

The MkDocs Material site combines task guides with this repository's canonical reference documents.
You need Bun and uv installed.

## Build the site

From the repository root, run:

```sh
make site
```

The strict build writes to `tmp/site/`.
Broken page links and missing anchors fail the build.
Python dependencies are resolved from `uv.lock`.
The site draws every diagram with the package's pinned Mermaid 12.4.0, the engine the analysis models.
The build bundles it for the comparison gallery, and copies its `mermaid.min.js` in as the global Mermaid that Material draws with instead of loading Mermaid 11 from its CDN.

## Serve a local preview

Run:

```sh
make site-serve
```

Open <http://127.0.0.1:8010/remark-lint-slopstopper/>.
The server watches authored site pages and the canonical documents it includes.
Stop it with Control-C.
Changes to `examples/diagrams/` regenerate the gallery pages automatically.
After editing `docs-site/diagrams.js`, run `make site-assets`; the preview watches the resulting bundle.

## Review diagram examples

Open **Examples** for the diagram index and its individual comparison subpages.
Each page shows the original and revision, Markdown downloads, source disclosure and an enlarged viewer with zoom controls.
The page theme selects the light or dark Mermaid theme unless a diagram pins its own theme.
The gallery uses Mermaid's own SVG styling rather than Material's text-colour overrides.
Deliberately malformed originals display a rendering error while leaving their source available.

The numbered folders under `examples/diagrams/` are canonical gallery inputs.
The build generates pages in memory; edit `diagram.md` or `diagram-fixed.md`, not generated HTML.
Use **jpai-essentials:mermaidjs-diagrams** from **jpeakai/skills** for repair guidance.
See [the example guide](../examples/README.md) for the repair workflow and skill selection.

## Publish the site

The `Docs` workflow builds the site on every push and pull request, as a check.
The render verifier's browser tests run beside that build in nine parallel jobs, each of which builds the site strictly too: one runs every browser test file but the viewer's, and eight each run an eighth of the viewer comparisons, chosen by `RENDER_SHARD=k/8`.
It deploys to GitHub Pages only after the `Publish` workflow releases a version, so the live site always matches the latest release.
A deploy after a release builds the site in strict mode and skips the browser checks, because its commit already passed them on its pull request and on `main`.
To redeploy without a release, run `gh workflow run docs.yml --ref main`.
A manual deploy runs every browser check before it deploys.

## Choose the source to edit

| Content | Edit here |
| --- | --- |
| Landing page, guides, examples and API summaries | `docs-site/docs/` |
| Rule details | `RULES.md` |
| Mermaid subsystem contracts | The relevant `src/**/README.md` |
| Accepted decisions | A new `docs/adrs/AREA/NNNN-slug.md` from `docs/adrs/TEMPLATE.md` |
| Navigation and Markdown extensions | `docs-site/mkdocs.yml` |
| Theme colours and layout | `docs-site/docs/assets/site.css` |
| Logo, favicon and wordmark | `docs-site/docs/assets/logo.svg`, plus `logo-wordmark.svg` for dark and `logo-wordmark-light.svg` for light backgrounds |
| Diagram comparisons and source downloads | `examples/diagrams/*/diagram.md` and `diagram-fixed.md` |
| Example navigation groups | `FAMILIES` in `docs-site/hooks.py` |
| Diagram rendering and zoom controls | `docs-site/diagrams.js` |

The `docs-site/hooks.py` hook exposes canonical pages as build-time files.
`README.md` and `RULES.md` keep their paths, and each subsystem README publishes under `internals/`, as `ROOT_PAGES` lists.
Links to other published documents stay local.
Links to implementation files go to the repository browser.
The site never publishes `docs/`, including the decision records under `docs/adrs/`, so links to them open on GitHub.

The MkDocs configuration stays under `docs-site/` to keep site rendering settings scoped to the site.
