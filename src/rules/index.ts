import type { PolicyRuleId } from "../types.ts";
import complexityVisualScoreAcceptableExceeded from "./mermaid/complexity-visual-score-acceptable-exceeded.ts";
import contrastConnectorsBelowMinimum from "./mermaid/contrast-connectors-below-minimum.ts";
import contrastTextBelowAa from "./mermaid/contrast-text-below-aa.ts";
import listCommaCodeRun from "./prose/list-comma-code-run.ts";
import listCommaLabelledRun from "./prose/list-comma-labelled-run.ts";
import listCommaPlainRun from "./prose/list-comma-plain-run.ts";
import listInlineEnumerationMarkers from "./prose/list-inline-enumeration-markers.ts";
import listInterpunctJoinedRun from "./prose/list-interpunct-joined-run.ts";
import listSemicolonDelimitedRun from "./prose/list-semicolon-delimited-run.ts";
import listStackedInterpunctRuns from "./prose/list-stacked-interpunct-runs.ts";
import paragraphSentenceBudgetExceeded from "./prose/paragraph-sentence-budget-exceeded.ts";
import punctuationEmDashInProse from "./prose/punctuation-em-dash-in-prose.ts";
import punctuationInterpunctInProse from "./prose/punctuation-interpunct-in-prose.ts";
import sentenceOnePerLine from "./prose/sentence-one-per-line.ts";
import sentenceWordBudgetExceeded from "./prose/sentence-word-budget-exceeded.ts";
import type { MermaidRule, ProseRule } from "./types.ts";

// The registry: every Rule Definition, in the order the engines run them and
// the adapter emits their findings. Each identifier list below derives from it.

export const PROSE_RULE_DEFINITIONS = [
  sentenceOnePerLine,
  sentenceWordBudgetExceeded,
  paragraphSentenceBudgetExceeded,
  listSemicolonDelimitedRun,
  listInterpunctJoinedRun,
  listInlineEnumerationMarkers,
  listCommaLabelledRun,
  listCommaCodeRun,
  listCommaPlainRun,
  listStackedInterpunctRuns,
  punctuationEmDashInProse,
  punctuationInterpunctInProse,
] as const satisfies readonly ProseRule[];

export const MERMAID_RULE_DEFINITIONS = [
  contrastTextBelowAa,
  contrastConnectorsBelowMinimum,
  complexityVisualScoreAcceptableExceeded,
] as const satisfies readonly MermaidRule[];

// The order automatic edits land in, one policy per round. A promotion needs
// the separators a glyph swap would erase, so list policies come before the
// punctuation swaps, and sentence layout settles the blocks last.
const FIX_SEQUENCE = [
  listStackedInterpunctRuns,
  listInlineEnumerationMarkers,
  listCommaLabelledRun,
  listCommaCodeRun,
  listCommaPlainRun,
  listInterpunctJoinedRun,
  listSemicolonDelimitedRun,
  punctuationInterpunctInProse,
  punctuationEmDashInProse,
  sentenceOnePerLine,
] as const;

type Defined = (typeof PROSE_RULE_DEFINITIONS)[number] | (typeof MERMAID_RULE_DEFINITIONS)[number];
type Fixer = Extract<(typeof PROSE_RULE_DEFINITIONS)[number], { fixes: true }>["id"];
type Sequenced = (typeof FIX_SEQUENCE)[number]["id"];

// Compile-time completeness. A list's type collapses to an error message
// unless every identifier has a definition, and unless the fix order holds
// exactly the policies that declare fixes.
type Checked<Missing extends string> = [Missing] extends [never]
  ? readonly PolicyRuleId[]
  : `Missing or extra: ${Missing}`;

export const PROSE_RULES: readonly PolicyRuleId[] = PROSE_RULE_DEFINITIONS.map((rule) => rule.id);
export const MERMAID_RULES: readonly PolicyRuleId[] = MERMAID_RULE_DEFINITIONS.map((rule) => rule.id);
export const RULES: Checked<Exclude<PolicyRuleId, Defined["id"]>> = [...PROSE_RULES, ...MERMAID_RULES];
export const FIX_ORDER: Checked<Exclude<Fixer, Sequenced> | Exclude<Sequenced, Fixer>> = FIX_SEQUENCE.map(
  (rule) => rule.id,
);
