# Punctuation

These examples show the glyph swaps the punctuation policies offer, and the inputs they leave for a human.
Enable `fix: true` using the [fix guide](../../guides/fixes.md).
Each **Before** and **After** pair is checked by the package's tests through the remark plugin.

## Em-dash in prose

`punctuation-em-dash-in-prose` reports an em-dash in any prose text.
A pair of dashes around an aside becomes parentheses.

<!-- example: punctuation-em-dash-in-prose -->

=== "Before"

    ```markdown
    The engine — not the fixer — decides what is kept.
    ```

=== "After"

    ```markdown
    The engine (not the fixer) decides what is kept.
    ```

A lone dash becomes a colon.

<!-- example: punctuation-em-dash-in-prose -->

=== "Before"

    ```markdown
    One rule matters — never guess.
    ```

=== "After"

    ```markdown
    One rule matters: never guess.
    ```

<!-- example: punctuation-em-dash-in-prose lint-only -->

!!! note "Lint-only: numeric range"

    A numeric range wants an en-dash instead, so the policy reports this input without an edit:

    ```markdown
    Pages 10 — 12 cover it.
    ```

See [Em-dash in prose](../../RULES.md#em-dash-in-prose) for the other cases that stay lint-only.

## Interpunct in prose

`punctuation-interpunct-in-prose` reports a stray interpunct outside a run that a list policy claims.
A spaced interpunct becomes a comma.

<!-- example: punctuation-interpunct-in-prose -->

=== "Before"

    ```markdown
    Written in TypeScript · run on Bun.
    ```

=== "After"

    ```markdown
    Written in TypeScript, run on Bun.
    ```

See [Interpunct in prose](../../RULES.md#interpunct-in-prose) for what stays lint-only.
