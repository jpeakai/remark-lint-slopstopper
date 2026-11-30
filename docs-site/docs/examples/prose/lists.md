# Lists

These examples show the List Promotion each list policy offers, and the inputs it leaves for a human.
Enable `fix: true` using the [fix guide](../../guides/fixes.md).
Each **Before** and **After** pair is checked by the package's tests through the remark plugin.

## Semicolon-delimited run

`list-semicolon-delimited-run` reports a sentence with two or more semicolons.
A colon supplies the lead-in for the promoted list.

<!-- example: list-semicolon-delimited-run -->

=== "Before"

    ```markdown
    A release needs: a signed tag; a changelog entry; and a green build.
    ```

=== "After"

    ```markdown
    A release needs:

    - a signed tag
    - a changelog entry
    - a green build
    ```

The joining conjunction is removed from the last item.

<!-- example: list-semicolon-delimited-run lint-only -->

!!! note "Lint-only: no lead-in"

    The policy reports this input without offering a List Promotion:

    ```markdown
    A release needs a signed tag; a changelog entry; a green build.
    ```

    There is no colon to separate a lead-in from the first item.
    Rewrite it manually before rechecking.

See [Semicolon-delimited run](../../RULES.md#semicolon-delimited-run) for the option and its limits.

## Interpunct-joined run

`list-interpunct-joined-run` reports items joined by interpuncts on one source line.
The items follow the label as a list.

<!-- example: list-interpunct-joined-run -->

=== "Before"

    ```markdown
    Stack: Bun · TypeScript · biome.
    ```

=== "After"

    ```markdown
    Stack:

    - Bun
    - TypeScript
    - biome
    ```

See [Interpunct-joined run](../../RULES.md#interpunct-joined-run) for the option and its limits.

## Inline enumeration markers

`list-inline-enumeration-markers` reports inline markers such as `(a)` and `(b)`.
A clean sequence becomes a numbered list.

<!-- example: list-inline-enumeration-markers -->

=== "Before"

    ```markdown
    The engine (a) parses the file, (b) runs each fixer and (c) verifies the result.
    ```

=== "After"

    ```markdown
    The engine:

    1. parses the file
    2. runs each fixer
    3. verifies the result
    ```

<!-- example: list-inline-enumeration-markers lint-only -->

!!! note "Lint-only: cross-references"

    Two markers joined only by a conjunction read as cross-references, so the policy reports this input without an edit:

    ```markdown
    See (a) above and (b) below.
    ```

See [Inline enumeration markers](../../RULES.md#inline-enumeration-markers) for the marker families and limits.

## Comma-joined labelled run

`list-comma-labelled-run` reports comma-joined segments that each open with a label.
The edit keeps each label at the start of its item.

<!-- example: list-comma-labelled-run -->

=== "Before"

    ```markdown
    Targets: `fix` regenerates the bundle, `ci` asserts a clean tree, and `docs-ci` gates the prose.
    ```

=== "After"

    ```markdown
    Targets:

    - `fix` regenerates the bundle
    - `ci` asserts a clean tree
    - `docs-ci` gates the prose
    ```

See [Comma-joined labelled run](../../RULES.md#comma-joined-labelled-run) for what counts as a label.

## Comma-joined code run

`list-comma-code-run` reports inline code spans joined by commas.
The edit needs the run to close its sentence after a lead-in.

<!-- example: list-comma-code-run -->

=== "Before"

    ```markdown
    The release touches `config.yaml`, `schema.json`, `Makefile` and `README.md`.
    ```

=== "After"

    ```markdown
    The release touches:

    - `config.yaml`
    - `schema.json`
    - `Makefile`
    - `README.md`
    ```

A colon lead-in works the same way.

<!-- example: list-comma-code-run -->

=== "Before"

    ```markdown
    Stages: `parse`, `analyse`, `report`.
    ```

=== "After"

    ```markdown
    Stages:

    - `parse`
    - `analyse`
    - `report`
    ```

The List Promotion preserves each inline code item and drops the sentence's final full stop.
See [Comma-joined code run](../../RULES.md#comma-joined-code-run) for the option and its limits.

## Comma-joined plain run

`list-comma-plain-run` reports a long run of short plain-word items that closes a sentence.
The edit needs a colon lead-in.

<!-- example: list-comma-plain-run -->

=== "Before"

    ```markdown
    Tags: alpha, beta, rc, next, canary.
    ```

=== "After"

    ```markdown
    Tags:

    - alpha
    - beta
    - rc
    - next
    - canary
    ```

<!-- example: list-comma-plain-run lint-only -->

!!! note "Lint-only: no lead-in"

    Without a colon there is no telling where the first item starts, so the policy reports this input without an edit:

    ```markdown
    It publishes alpha, beta, rc, next, nightly and canary.
    ```

See [Comma-joined plain run](../../RULES.md#comma-joined-plain-run) for what counts as an item.

## Stacked interpunct runs

`list-stacked-interpunct-runs` reports interpunct runs stacked on several lines of one paragraph.
When every line opens with a label, the edit builds one parent item per label.

<!-- example: list-stacked-interpunct-runs -->

=== "Before"

    ```markdown
    Runtime: Bun · Node
    Tooling: biome · tsc
    ```

=== "After"

    ```markdown
    - Runtime
      - Bun
      - Node
    - Tooling
      - biome
      - tsc
    ```

See [Stacked interpunct runs](../../RULES.md#stacked-interpunct-runs) for what stays lint-only.
