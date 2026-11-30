# Sentences

These examples show how the sentence and paragraph policies treat source text.
Sentence layout offers a verified edit; enable `fix: true` using the [fix guide](../../guides/fixes.md).
The two budgets supply guidance rather than automatic rewrites, so a sentence can pass layout checks and still need shorter wording.
Each **Before** and **After** pair is checked by the package's tests through the remark plugin.

## Sentence layout

`sentence-one-per-line` puts each sentence on its own source line.
A source newline keeps both sentences in the same rendered paragraph.

<!-- example: sentence-one-per-line -->

=== "Before"

    ```markdown
    The parser reads the file. The parser returns nodes.
    ```

=== "After"

    ```markdown
    The parser reads the file.
    The parser returns nodes.
    ```

The edit changes only whitespace, so every visible word stays where the reader expects it.

<!-- example: sentence-one-per-line -->

=== "Before"

    ```markdown
    The parser reads the file. The reporter prints a finding.
    ```

=== "After"

    ```markdown
    The parser reads the file.
    The reporter prints a finding.
    ```

See [Sentence layout](../../RULES.md#sentence-layout) for what stays lint-only.

## Sentence word budget

`sentence-word-budget-exceeded` reports the word count and suggests shorter sentences.
It never rewrites or removes words.

<!-- example: sentence-word-budget-exceeded lint-only {"maxWords": 8} -->

!!! note "Lint-only: revise manually"

    With `maxWords: 8`, the policy reports this sentence:

    ```markdown
    The parser reads the document and validates every recorded relationship.
    ```

    A manual revision keeps each assertion short:

    ```markdown
    The parser reads the document.
    It validates every recorded relationship.
    ```

See [Sentence word budget](../../RULES.md#sentence-word-budget) for how words are counted.

## Paragraph sentence budget

`paragraph-sentence-budget-exceeded` reports the sentence count and suggests paragraph breaks from lexical-cohesion cues.
It never moves text.

<!-- example: paragraph-sentence-budget-exceeded lint-only {"maxSentences": 2} -->

!!! note "Lint-only: revise manually"

    With `maxSentences: 2`, the policy reports this paragraph even though each sentence occupies its own line:

    ```markdown
    The parser reads the document.
    The parser produces nodes.
    The worker stores results.
    ```

    A manual revision separates the topics:

    ```markdown
    The parser reads the document.
    The parser produces nodes.

    The worker stores results.
    ```

See [Paragraph sentence budget](../../RULES.md#paragraph-sentence-budget) for the option and its default.
