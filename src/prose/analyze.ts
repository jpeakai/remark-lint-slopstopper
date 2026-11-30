import { createDocument, type DocumentContext, runningProse } from "../document/context.ts";
import { PROSE_RULE_DEFINITIONS } from "../rules/index.ts";
import type { ProseOptions, ProseRule } from "../rules/types.ts";
import type { Diagnostic } from "../types.ts";

// The engine applies a policy's scope, so a paragraph policy is judged one
// running paragraph at a time and a document policy once.
async function check(rule: ProseRule, document: DocumentContext, options: ProseOptions): Promise<Diagnostic[]> {
  if (rule.scope === "document") {
    return rule.check(document, options);
  }

  const diagnostics: Diagnostic[] = [];

  for (const paragraph of document.paragraphs.filter(runningProse)) {
    diagnostics.push(...(await rule.check(document, paragraph, options)));
  }

  return diagnostics;
}

/** Reuse node language views and preserve source offsets; edits are verified before a finding carries them. */
export async function analyzeProse(input: string | DocumentContext, options: ProseOptions = {}): Promise<Diagnostic[]> {
  const document = typeof input === "string" ? createDocument(input) : input;
  const enabled = PROSE_RULE_DEFINITIONS.filter(
    (rule) => options.rules === undefined || options.rules.includes(rule.id),
  );
  const diagnostics: Diagnostic[] = [];

  for (const rule of enabled) {
    diagnostics.push(...(await check(rule, document, options)));
  }

  document.validateBatch(diagnostics);

  return diagnostics.sort((a, b) => a.start - b.start || a.ruleId.localeCompare(b.ruleId));
}
