import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import remarkSlopstopper, { type RemarkSlopstopperOptions } from "../../remark/plugin.ts";
import { PROSE_RULES, RULES } from "../index.ts";

// The prose example pages on the documentation site. Each case opens with a
// marker naming the policy it demonstrates, whether it is lint-only, and any
// options, for example: <!-- example: sentence-word-budget-exceeded lint-only {"maxWords": 8} -->
const PAGES = join(import.meta.dirname, "../../../docs-site/docs/examples/prose");
const MARKER = /^<!-- example: (?<policy>[a-z-]+)(?<lintOnly> lint-only)?(?: (?<options>\{.*\}))? -->$/;
const FENCE_OPEN = "    ```markdown";
const FENCE_CLOSE = "    ```";

type Rules = NonNullable<RemarkSlopstopperOptions["rules"]>;

interface Snippet {
  tab: string | null;
  source: string;
}

interface Case {
  name: string;
  policy: string;
  lintOnly: boolean;
  options: Record<string, unknown>;
  block: string[];
  snippets: Snippet[];
}

function snippets(block: string[]): Snippet[] {
  const found: Snippet[] = [];
  let tab: string | null = null;
  let body: string[] | null = null;

  for (const line of block) {
    if (body) {
      if (line === FENCE_CLOSE) {
        found.push({ tab, source: `${body.join("\n")}\n` });
        body = null;
      } else {
        body.push(line.slice(4));
      }
    } else if (line === FENCE_OPEN) {
      body = [];
    } else if (line.startsWith('=== "')) {
      tab = line.slice(5, -1);
    }
  }

  return found;
}

function cases(page: string): Case[] {
  const lines = readFileSync(join(PAGES, page), "utf8").split("\n");
  const found: Case[] = [];
  let heading = "";
  let current: Omit<Case, "snippets"> | null = null;
  const close = () => {
    if (current) {
      found.push({ ...current, snippets: snippets(current.block) });
    }

    current = null;
  };

  for (const line of lines) {
    const marker = MARKER.exec(line);

    if (marker?.groups) {
      close();
      current = {
        name: `${page}#${heading} ${marker.groups.policy} case ${found.length + 1}`,
        policy: marker.groups.policy,
        lintOnly: Boolean(marker.groups.lintOnly),
        options: marker.groups.options ? JSON.parse(marker.groups.options) : {},
        block: [],
      };
    } else if (line.startsWith("## ")) {
      close();
      heading = line.slice(3).toLowerCase().replaceAll(" ", "-");
    } else {
      current?.block.push(line);
    }
  }

  close();

  assert.equal(
    found.reduce((total, example) => total + example.snippets.length, 0),
    lines.filter((line) => line === FENCE_OPEN).length,
    `${page} has a Markdown snippet outside a marked example`,
  );

  return found;
}

// Only the named policy runs, so another policy's edit cannot reach the snippet.
function only(policy: string, options: Record<string, unknown>): Rules {
  const rules = Object.fromEntries(RULES.map((id) => [id.split("/")[1], false]));

  return { ...rules, [policy]: options } as Rules;
}

async function run(source: string, fix: boolean, rules: Rules) {
  return await unified().use(remarkParse).use(remarkStringify).use(remarkSlopstopper, { fix, rules }).process(source);
}

async function reported(source: string, example: Case): Promise<boolean> {
  const file = await run(source, false, only(example.policy, example.options));

  return file.messages.some((message) => message.ruleId === example.policy);
}

async function fixed(source: string, example: Case): Promise<string> {
  return String(await run(source, true, only(example.policy, example.options)));
}

const pages = readdirSync(PAGES)
  .filter((name) => name.endsWith(".md"))
  .sort();
const examples = pages.flatMap(cases);

test("every prose policy has a worked example on a prose example page", () => {
  const demonstrated = new Set(examples.map((example) => example.policy));

  assert.deepEqual(
    PROSE_RULES.map((id) => id.split("/")[1]).filter((name) => !demonstrated.has(name)),
    [],
  );
});

for (const example of examples) {
  test(example.name, async () => {
    const [first, second] = example.snippets;

    assert.ok(first, "an example needs a reported snippet");
    assert.ok(await reported(first.source, example), "the named policy reports the first snippet");

    if (example.lintOnly) {
      assert.ok(example.block.some((line) => line.startsWith('!!! note "Lint-only')));
      assert.ok(example.snippets.every((snippet) => snippet.tab === null));
      assert.ok(example.snippets.length <= 2);
      assert.equal(await fixed(first.source, example), first.source, "a lint-only case is offered no edit");

      if (second) {
        assert.equal(await reported(second.source, example), false, "the manual revision passes the policy");
      }

      return;
    }

    assert.deepEqual(
      example.snippets.map((snippet) => snippet.tab),
      ["Before", "After"],
    );
    assert.equal(await fixed(first.source, example), second?.source, "the automatic fix produces the After tab");
    assert.equal(await reported(second?.source ?? "", example), false, "the After tab passes the policy");
  });
}
