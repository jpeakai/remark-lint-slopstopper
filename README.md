<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs-site/docs/assets/logo-wordmark.svg">
    <img src="docs-site/docs/assets/logo-wordmark-light.svg" alt="Slopstopper" width="432">
  </picture>
</p>

<p align="center">
    <!-- CICD / Publishing Health -->
    <a href="https://github.com/jpeakai/remark-lint-slopstopper/actions/workflows/check.yml"><img src="https://github.com/jpeakai/remark-lint-slopstopper/actions/workflows/check.yml/badge.svg?branch=main" alt="CI"></a>
    <a href="https://jpeakai.github.io/remark-lint-slopstopper/"><img src="https://github.com/jpeakai/remark-lint-slopstopper/actions/workflows/docs.yml/badge.svg" alt="Docs"></a>
    <!-- Package -->
    <a href="https://www.npmjs.com/package/@jpeakai/remark-lint-slopstopper"><img src="https://img.shields.io/npm/v/@jpeakai/remark-lint-slopstopper.svg" alt="npm"></a>
    <a href="https://www.npmjs.com/package/@jpeakai/remark-lint-slopstopper"><img src="https://img.shields.io/npm/dm/@jpeakai/remark-lint-slopstopper.svg" alt="npm Downloads"></a>
    <a href="https://github.com/jpeakai/remark-lint-slopstopper/blob/main/package.json"><img src="https://img.shields.io/node/v/@jpeakai/remark-lint-slopstopper.svg" alt="Node"></a>
    <!-- License -->
    <a href="https://github.com/jpeakai/remark-lint-slopstopper/blob/main/LICENSE"><img src="https://img.shields.io/npm/l/@jpeakai/remark-lint-slopstopper.svg" alt="License"></a>
</p>

One stop anti-slop shop.
I hate walls of text.
All I am asking for is:

- _**Writing**_ that is _**Readable**_.
- _**Diagrams**_ without _**Clutter**_.

> _Is that too much to ask for?
> **Nope**._

<p align="center">
  <img src="docs-site/docs/assets/pipeline.svg" alt="How Slopstopper lints Markdown: remark parses it once into an mdast tree, Mermaid fences flow through Mermaid's own parsers to a Visual Complexity Score, Mermaid colours go through WCAG contrast checks, prose flows through compromise NLP to topic groups and budgets, and every lane ends in a lint finding that acts as a micro prompt for an agent such as Claude Code, Codex, Cursor or Kiro, which edits the Markdown to close the loop">
</p>

## Run the standalone CLI

The standalone CLI enables the recommended Markdown rules and all Custom Policies without a config.
These commands use the package added in [Install](#install):

```sh
npx remark-lint-slopstopper docs/
npx remark-lint-slopstopper --fix docs/
npx remark-lint-slopstopper --prose-only --max-words 20 --json README.md
```

Run it without installing through the scoped name:

```sh
bunx @jpeakai/remark-lint-slopstopper --help
npx @jpeakai/remark-lint-slopstopper --help
```

See [the CLI reference](docs/cli.md) for flags, configuration precedence, input discovery and exit codes.
The plugin entry points below remain available for an existing remark pipeline.

## Install

Add the package to the project you want to lint:

```sh
npm install --save-dev @jpeakai/remark-lint-slopstopper
bun add --dev @jpeakai/remark-lint-slopstopper
```

## Use the preset

The default export enables GitHub Flavored Markdown and the recommended remark-lint rules:

```js
import slopstopper from "@jpeakai/remark-lint-slopstopper";

export default { plugins: [slopstopper] };
```

## Enable custom policies

Import the remark plugin to enable the custom policies:

```js
import slopstopper from "@jpeakai/remark-lint-slopstopper/remark";

export default {
  plugins: [[slopstopper, {
    options: { maxWords: 25, maxSentences: 5 },
    rules: {
      "sentence-word-budget-exceeded": { maxWords: 20 },
      "list-comma-plain-run": { minItems: 4 }
    }
  }]]
};
```

Every enabled custom policy reports an error.
Sentence layout, list promotion and punctuation policies offer automatic edits with `{fix: true}`.
Each edit is verified by reparsing before it is applied.

The list run policies take a per-rule `minItems` threshold.
See [RULES.md](RULES.md) for policy behaviour, defaults and fixer limits.
The Mermaid policies measure diagrams as Mermaid 12.4 renders them; Mermaid 11 is not supported.

## Run through remark-cli

The package ships JavaScript builds, so `remark-cli` runs it on Node or Bun:

```sh
npx remark-cli --no-stdout --frail docs/
```

remark loads `.remarkrc.mjs` from the working directory.
Pass `--rc-path` to use another config, and `--output` to write fixes back to the files:

```sh
npx remark-cli --rc-path examples/remark-fix.config.mjs --output docs/
```

This optional route needs both this package and `remark-cli` installed in the linted project.
The standalone CLI already supplies its engine.
