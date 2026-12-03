import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { calculateComplexity, configFromPreset } from "../complexity/metrics.ts";
import { extractGraph } from "../parsing/graph.ts";
import { extractStats } from "../parsing/statistics.ts";
import { type SplitPlan, splitOutcome } from "./index.ts";

const document = readFileSync(new URL("../fixtures/multiple-diagrams.md", import.meta.url), "utf8");
const [architecture, decisions] = [...document.matchAll(/^```mermaid\n([\s\S]*?)\n```/gm)].map((m) => m[1]);

// Independent expected values from the upstream summarisation page and its
// generated presets.md/decisions-presets.md snippets, rather than our planner.
interface Fixture {
  name: string;
  source: string;
  nodes: number;
  edges: number;
  groups: number;
  score: number;
  plans: [string, string, number, number, number][];
}

const expected: Fixture[] = [
  {
    name: "shop",
    source: architecture,
    nodes: 29,
    edges: 32,
    groups: 4,
    score: 62.7,
    plans: [
      ["low-density", "T5", 8, 12.5, 6],
      ["medium-density", "T5", 9, 14, 6],
      ["high-density", "T3", 21, 32.5, 4],
    ],
  },
  {
    name: "underwriting",
    source: decisions,
    nodes: 41,
    edges: 48,
    groups: 0,
    score: 65,
    plans: [
      ["low-density", "T5", 10, 15, 7],
      ["medium-density", "T2", 10, 14.5, 7],
      ["high-density", "T2", 16, 24, 5],
    ],
  },
];

for (const fixture of expected) {
  test(`${fixture.name} score matches the realistic upstream worked example`, async () => {
    const stats = await extractStats(fixture.source);

    assert.equal(stats.error, null);
    assert.deepEqual([stats.nodes, stats.edges, stats.subgraphs], [fixture.nodes, fixture.edges, fixture.groups]);
    assert.equal(calculateComplexity(stats, configFromPreset("high-density")).visual_complexity_score, fixture.score);
  });

  for (const [preset, tier, nodes, score, details] of fixture.plans) {
    test(`${fixture.name} ${preset} matches the documented contract-verified split`, async () => {
      const config = configFromPreset(preset);

      const outcome = await splitOutcome(fixture.source, config);

      assert.deepEqual(outcome.violations, []);
      assert.ok(outcome.plan, outcome.reason);

      const plan = outcome.plan;

      assert.deepEqual(
        [plan.tier, plan.overviewNodes, plan.overviewScore, plan.details.length],
        [tier, nodes, score, details],
      );
      assert.equal(plan.loss.newReachablePairs, 0);

      // Validate emitted source with the official parser independently of its
      // reported counts, including nested detail overviews when present.
      const check = async (current: SplitPlan): Promise<void> => {
        const overview = await extractStats(current.overviewSource);

        assert.equal(overview.error, null);
        assert.ok(overview.nodes <= config.node_target);
        assert.ok(calculateComplexity(overview, config).visual_complexity_score <= config.vcs_target);

        for (const detail of current.details) {
          const parsed = await extractStats(detail.source);

          assert.equal(parsed.error, null);

          if (detail.split) {
            await check(detail.split);
          } else {
            assert.ok(parsed.nodes <= config.node_target);
            assert.ok(calculateComplexity(parsed, config).visual_complexity_score <= config.vcs_target);
          }
        }
      };

      await check(plan);
    });
  }
}

// Two neighbourhoods of a storage model whose ids interleave in natural
// order, joined by one relationship. Each entity's 40 rows score 10, so three
// fit one row diagram at the high-density target of 40 and four do not.
const entity = (id: string): string =>
  `${id} {\n${Array.from({ length: 40 }, (_, i) => `  string ${id.toLowerCase()}_${i}`).join("\n")}\n}`;
const storageLines = [
  "CUSTOMER ||--o{ ADDRESS : has",
  "CUSTOMER ||--|| PROFILE : describes",
  "CUSTOMER ||--o{ ORDER : places",
  "ORDER ||--|{ LINE : contains",
  "ORDER ||--o{ PAYMENT : records",
  ...["ADDRESS", "CUSTOMER", "LINE", "ORDER", "PAYMENT", "PROFILE"].map(entity),
];
const storage = ["erDiagram", ...storageLines].join("\n");

test("storage row diagrams keep each neighbourhood with its relationships and name stubs", async () => {
  const outcome = await splitOutcome(storage, configFromPreset("high-density"));

  assert.deepEqual(outcome.violations, []);
  assert.ok(outcome.plan, outcome.reason);

  const rows = outcome.plan.rowDetails;

  assert.deepEqual(
    rows.map((r) => [r.members, r.stubs]),
    [
      [["ADDRESS", "CUSTOMER", "PROFILE"], ["ORDER"]],
      [["LINE", "ORDER", "PAYMENT"], ["CUSTOMER"]],
    ],
  );
  assert.equal(outcome.plan.loss.droppedRows, 0);

  // Each row diagram parses to its members with rows, its stubs bare, and
  // every relationship its members take part in, as the source writes it.
  const [customers, orders] = await Promise.all(rows.map((r) => extractGraph(r.source)));

  assert.deepEqual(customers?.nodes.map((n) => [n.id, n.rows?.length ?? 0]).sort(), [
    ["ADDRESS", 40],
    ["CUSTOMER", 40],
    ["ORDER", 0],
    ["PROFILE", 40],
  ]);
  assert.deepEqual(customers?.edges.map((e) => `${e.source} ${e.cardinality} ${e.target} : ${e.label}`).sort(), [
    "CUSTOMER ||--o{ ADDRESS : has",
    "CUSTOMER ||--o{ ORDER : places",
    "CUSTOMER ||--|| PROFILE : describes",
  ]);
  assert.deepEqual(orders?.edges.map((e) => `${e.source} ${e.cardinality} ${e.target} : ${e.label}`).sort(), [
    "CUSTOMER ||--o{ ORDER : places",
    "ORDER ||--o{ PAYMENT : records",
    "ORDER ||--|{ LINE : contains",
  ]);
});

test("storage row diagrams do not depend on statement order", async () => {
  const config = configFromPreset("high-density");
  const reversed = ["erDiagram", ...[...storageLines].reverse()].join("\n");

  const [first, second] = await Promise.all([splitOutcome(storage, config), splitOutcome(reversed, config)]);

  assert.ok(first.plan, first.reason);

  assert.deepEqual(
    first.plan?.rowDetails.map((r) => r.source),
    second.plan?.rowDetails.map((r) => r.source),
  );
});

test("an entity too large even alone keeps every row, in a row diagram of its own over the target", async () => {
  const huge = `HUGE {\n${Array.from({ length: 160 }, (_, i) => `  string huge_${i}`).join("\n")}\n}`;
  const source = ["erDiagram", ...storageLines, "ORDER ||--o{ HUGE : logs", huge].join("\n");

  const outcome = await splitOutcome(source, configFromPreset("high-density"));

  assert.deepEqual(outcome.violations, []);
  assert.ok(outcome.plan, outcome.reason);
  assert.equal(outcome.plan.loss.droppedRows, 0);

  const alone = outcome.plan.rowDetails.find((r) => r.members.includes("HUGE"));

  assert.deepEqual([alone?.members, alone?.stubs, alone?.overTarget], [["HUGE"], ["ORDER"], true]);
  assert.ok(outcome.plan.rowDetails.filter((r) => r !== alone).every((r) => !r.overTarget));
});
