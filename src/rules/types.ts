import type { DocumentContext, ParagraphContext } from "../document/context.ts";
import type { SurfaceAnalysis } from "../mermaid/contrast/analysis.ts";
import type { DiagramStats } from "../mermaid/parsing/statistics.ts";
import type { Diagnostic, PolicyRuleId, RuleOptions } from "../types.ts";

// The integration interface for a Custom Policy. Each file under
// src/rules/prose and src/rules/mermaid exports one Rule Definition built with
// defineProseRule or defineMermaidRule, and src/rules/index.ts lists them.

export type ProseRuleId = Extract<PolicyRuleId, `prose/${string}`>;
export type MermaidRuleId = Extract<PolicyRuleId, `mermaid/${string}`>;

// The option names a policy can declare, without RuleOptions' open index.
type KnownKeys<T> = keyof { [K in keyof T as string extends K ? never : K]: T[K] };

export interface ProseOptions extends RuleOptions {
  rules?: readonly PolicyRuleId[];

  // The options of every enabled prose policy, so a policy can defer to
  // another one. When absent, every prose policy is enabled with these options.
  policies?: Readonly<Partial<Record<PolicyRuleId, RuleOptions>>>;
}

type ProseOptionName = Exclude<KnownKeys<ProseOptions>, "rules">;
type RuleOptionName = KnownKeys<RuleOptions>;

interface ProseRuleBase {
  id: ProseRuleId;
  description: string;

  /** The shared options this policy reads. */
  options: readonly ProseOptionName[];

  /** Whether findings carry a verified edit; a fixer also appears in the fix order. */
  fixes: boolean;
}

/** Judged one running paragraph at a time; the engine skips every other paragraph. */
export interface ParagraphProseRule extends ProseRuleBase {
  scope: "paragraph";
  check(document: DocumentContext, paragraph: ParagraphContext, options: ProseOptions): Promise<Diagnostic[]>;
}

/** Judged over the whole document, for a policy that reads more than running paragraphs. */
export interface DocumentProseRule extends ProseRuleBase {
  scope: "document";
  check(document: DocumentContext, options: ProseOptions): Promise<Diagnostic[]>;
}

export type ProseRule = ParagraphProseRule | DocumentProseRule;

/** One parsed Mermaid fence, as every Mermaid policy reads it. */
export interface MermaidFence {
  /** The diagram source inside the fence. */
  source: string;
  stats: DiagramStats;

  /** The fence's Surface Analysis, built on first call and shared by every policy that reads it. */
  surfaces(): Promise<SurfaceAnalysis>;
}

/** Reports one finding for the policy being checked, at a line of the diagram (default 1). */
export type MermaidReport = (message: string, line?: number) => void;

export interface MermaidRule {
  id: MermaidRuleId;
  description: string;

  /** The shared options this policy reads. */
  options: readonly RuleOptionName[];

  /** What the policy reads: statistics policies run on each fence before those that need its Surface Analysis. */
  reads: "statistics" | "surfaces";
  check(fence: MermaidFence, options: RuleOptions, report: MermaidReport): void | Promise<void>;
}

// The helpers keep each definition's literal id and fixes, so the registry can
// check at compile time that every identifier has exactly one definition.
export const defineProseRule = <const Rule extends ProseRule>(rule: Rule): Rule => rule;
export const defineMermaidRule = <const Rule extends MermaidRule>(rule: Rule): Rule => rule;
