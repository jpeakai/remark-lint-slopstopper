import { createDocument, type DocumentContext } from "../document/context.ts";
import { MERMAID_RULE_DEFINITIONS } from "../rules/index.ts";
import type { MermaidFence, MermaidRule } from "../rules/types.ts";
import type { Diagnostic, PolicyRuleId, RuleOptions } from "../types.ts";
import { analyzeSurfaces, type SurfaceAnalysis } from "./contrast/analysis.ts";
import { sankeyRenderFailure } from "./contrast/surfaces/sankey.ts";
import { resolveViewer } from "./contrast/viewer.ts";
import { type Fence, fences, sourceLocation } from "./markdown.ts";
import { extractStats } from "./parsing/statistics.ts";
import type { Report } from "./report.ts";

// Parse failure is reported by the engine, not a policy; the adapter reattributes
// it to each enabled Mermaid policy, which cannot be evaluated.
export const PARSE_RULE = "mermaid/parse-diagram-unparseable";

export interface MermaidOptions extends RuleOptions {
  rules?: readonly PolicyRuleId[];
}

let queue: Promise<unknown> = Promise.resolve();

// Mermaid owns mutable parser and theme singletons, so analysis is serialized.
export function analyzeMermaid(input: string | DocumentContext, options: MermaidOptions = {}): Promise<Diagnostic[]> {
  const job = queue.then(() => analyze(typeof input === "string" ? createDocument(input) : input, options));

  queue = job.catch(() => undefined);

  return job;
}

// The enabled policies, statistics readers first so a fence's cheap checks run
// before its Surface Analysis is built.
function enabledRules(options: MermaidOptions): MermaidRule[] {
  const enabled = MERMAID_RULE_DEFINITIONS.filter((rule) => !options.rules || options.rules.includes(rule.id));

  return [
    ...enabled.filter((rule) => rule.reads === "statistics"),
    ...enabled.filter((rule) => rule.reads === "surfaces"),
  ];
}

async function analyze(document: DocumentContext, options: MermaidOptions): Promise<Diagnostic[]> {
  const out: Diagnostic[] = [];
  const rules = enabledRules(options);

  if (!rules.length) {
    return out;
  }

  const { source } = document;

  for (const node of fences(document)) {
    const report: Report = (ruleId, message, line = 1) => {
      out.push({ ruleId, message, ...sourceLocation(source, node, line) });
    };

    await analyzeFence(node, rules, options, report);
  }

  return out;
}

// The Render Failure of a diagram that parses, or null when Mermaid draws it.
// Only a Sankey diagram parses and then fails to draw: its layout rejects a
// circular flow.
const renderFailure = (source: string, type: string): Promise<string | null> =>
  type === "sankey" ? sankeyRenderFailure(source) : Promise.resolve(null);

async function analyzeFence(node: Fence, rules: MermaidRule[], options: MermaidOptions, report: Report): Promise<void> {
  const stats = await extractStats(node.value);

  if (stats.error) {
    report(
      PARSE_RULE,
      `Mermaid cannot parse this diagram: ${stats.error}. Correct the Mermaid syntax before checking contrast or complexity.`,
      stats.error_line ?? 1,
    );

    return;
  }

  const unrenderable = await renderFailure(node.value, stats.diagram_type);

  if (unrenderable) {
    report(
      PARSE_RULE,
      `Mermaid cannot render this diagram: ${unrenderable}. Readers see an error instead of the diagram; correct it before checking contrast or complexity.`,
    );

    return;
  }

  // Both contrast policies read one Surface Analysis of the fence.
  let analysis: Promise<SurfaceAnalysis> | undefined;
  const fence: MermaidFence = {
    source: node.value,
    stats,
    surfaces: () => {
      analysis ??= analyzeSurfaces(node.value, stats, resolveViewer(options));

      return analysis;
    },
  };

  for (const rule of rules) {
    await rule.check(fence, options, (message, line) => report(rule.id, message, line));
  }
}
