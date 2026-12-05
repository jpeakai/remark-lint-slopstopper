# Rule definitions

This directory is the entry point for every Custom Policy.
Each policy has one file here, named by the short name in its identifier, which exports its Rule Definition.
Read a file to see what a policy reads and reports, then follow its `check` into the machinery it calls.

Start with the [package architecture](../../docs/ARCHITECTURE.md) for the document model, configuration and fix rounds.
Read [contributing](../../docs/CONTRIBUTING.md) for the full checklist before adding a policy.

## Layout

| Path | Holds |
| --- | --- |
| [`types.ts`](types.ts) | The integration interface and the two `define` helpers |
| [`index.ts`](index.ts) | The Rule Registry and the identifier lists derived from it |
| [`prose/`](prose/) | One prose Rule Definition per file, with its check |
| [`mermaid/`](mermaid/) | One thin Mermaid Rule Definition per file over the [Mermaid subsystem](../mermaid/README.md) |

## How a policy runs

How does a Rule Definition become a remark message?

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif",
    "htmlLabels": false
  }
---
flowchart LR
    REG[Rule Registry]:::data --> ADP[Remark adapter]:::ingress
    ADP --> ENG[Prose or Mermaid engine]:::compute
    REG --> ENG
    ENG --> DEF[Rule Definition check]:::compute
    DEF --> DIA[Diagnostics]:::data
    DIA --> ADP
    classDef ingress fill:#c3affd29,stroke:#c3affd,stroke-width:2px
    classDef compute fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
    classDef data fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
```

1. The [Rule Registry](index.ts) lists every definition in order.
   It derives the identifier lists that the adapter, the CLI and the fix order read.
2. The [remark adapter](../remark/plugin.ts) enables each policy by its short name and calls one engine per policy.
3. The [prose engine](../prose/analyze.ts) or the [Mermaid engine](../mermaid/analyze.ts) applies the definition's scope and calls its `check`.
4. The check returns or reports a `Diagnostic` with the full identifier, a message and a source range.
5. The adapter turns each Diagnostic into a fatal remark message, applies suppression comments, then applies verified edits in fix order.

## The interface

A prose policy declares a scope, and the engine applies it.
A paragraph policy is called once per running paragraph, and a document policy once per document.

```ts
interface ProseRuleBase {
  id: ProseRuleId;
  description: string;
  options: readonly ProseOptionName[];
  fixes: boolean;
}

interface ParagraphProseRule extends ProseRuleBase {
  scope: "paragraph";
  check(document: DocumentContext, paragraph: ParagraphContext, options: ProseOptions): Promise<Diagnostic[]>;
}

interface DocumentProseRule extends ProseRuleBase {
  scope: "document";
  check(document: DocumentContext, options: ProseOptions): Promise<Diagnostic[]>;
}

type ProseRule = ParagraphProseRule | DocumentProseRule;
```

A Mermaid policy is called once per parsed fence with a report bound to its own identifier.
Policies that read only statistics run before those that read the fence's Surface Analysis.
Mermaid policies never edit a diagram, so they declare no `fixes`.

```ts
interface MermaidFence {
  source: string;
  stats: DiagramStats;
  surfaces(): Promise<SurfaceAnalysis>;
}

interface MermaidRule {
  id: MermaidRuleId;
  description: string;
  options: readonly RuleOptionName[];
  reads: "statistics" | "surfaces";
  check(fence: MermaidFence, options: RuleOptions, report: MermaidReport): void | Promise<void>;
}
```

The `options` list names the shared options a policy reads, for readers and for [RULES.md](../../RULES.md).
Wrap each definition in `defineProseRule` or `defineMermaidRule` so the registry keeps its literal identifier.

## A minimal prose policy

This sketch reports the word "very" in each running paragraph.
It is an illustration, not a registered policy.

```ts
import { endOf, startOf } from "../../document/context.ts";
import { defineProseRule } from "../types.ts";

export default defineProseRule({
  id: "prose/wording-very-in-prose",
  description: "Reports the intensifier very",
  scope: "paragraph",
  options: [],
  fixes: false,
  check: async (document, { node }) => {
    const text = document.projection(node).text;

    return /\bvery\b/i.test(text)
      ? [{ ruleId: "prose/wording-very-in-prose", message: "Cut very.", start: startOf(node), end: endOf(node) }]
      : [];
  },
});
```

A real policy maps projected offsets back to the source through `document.projection(node).offsets`.
It also adds its identifier to `PolicyRuleId` and its definition to the registry.

## A minimal Mermaid policy

This sketch reports a diagram with more than 40 nodes, from the statistics alone.

```ts
import { defineMermaidRule } from "../types.ts";

export default defineMermaidRule({
  id: "mermaid/complexity-node-count-exceeded",
  description: "Reports a diagram with more than 40 nodes",
  options: [],
  reads: "statistics",
  check: (fence, _options, report) => {
    if (fence.stats.nodes > 40) {
      report(`Diagram has ${fence.stats.nodes} nodes; split it below 40.`);
    }
  },
});
```

A contrast policy instead sets `reads: "surfaces"` and awaits `fence.surfaces()`.
Keep the threshold in the policy, and keep parsing and theme work in [`src/mermaid/`](../mermaid/README.md).

## Registering a policy

1. Add the identifier to `PolicyRuleId` in [`src/types.ts`](../types.ts).
2. Add the definition to `PROSE_RULE_DEFINITIONS` or `MERMAID_RULE_DEFINITIONS` in [`index.ts`](index.ts).
3. For a prose policy with `fixes: true`, add it to the fix sequence in the same file.
4. Document it in [RULES.md](../../RULES.md), and give a prose policy its worked example section under [`docs-site/docs/examples/prose/`](../../docs-site/docs/examples/prose/).
   See [contributing](../../docs/CONTRIBUTING.md) for the marker each case needs.

The registry fails to typecheck while an identifier lacks a definition.
It also fails while the fix sequence and the fixing policies disagree.

## Where tests go

Test a policy through its public behaviour, never through mocks.

- Prose policies are tested beside their definitions, in [`prose/`](prose/), through the remark plugin on real Markdown.
- The worked prose examples on the documentation site are tested by [`examples.test.ts`](prose/examples.test.ts), which runs each marked case through the remark plugin.
- Mermaid policies are tested beside the machinery they call, under [`src/mermaid/`](../mermaid/README.md), through `analyzeMermaid`.
- Adapter behaviour, such as suppression, parse attribution and fix rounds, is tested in [`plugin.test.ts`](../remark/plugin.test.ts).
