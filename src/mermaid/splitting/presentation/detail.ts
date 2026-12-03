import type { ThresholdConfig } from "../../complexity/metrics.ts";
import type { DiagramGraph, GraphEdge } from "../../parsing/graph.ts";
import { buildWorkGraph, type WNode, type WorkGraph } from "../graph/model.ts";
import { byNatural, sorted } from "../graph/order.ts";
import { type LabelContext, labelStubs, type StubText } from "../labels/context.ts";
import {
  type Build,
  type Folded,
  type Group,
  keyOf,
  over,
  type RowDetail,
  type SplitDetail,
  type SplitDetailFn,
  type SplitGroup,
} from "../planning/state.ts";
import { type DetailView, detailShape, detailView } from "../projection/detail.ts";
import { meets, scoreOf } from "../projection/quotient.ts";
import { boxedShape, boxesOf, detailGraph, graphNode } from "./graphs.ts";
import { emitSource } from "./serialize.ts";

interface DetailBuilt {
  detail: SplitDetail;
  nested: Build | null;
}

interface Assembly {
  folded: Folded;
  config: ThresholdConfig;
  split: SplitDetailFn;
  labels: LabelContext;

  // The keys of the groups whose details are split again (exactSide).
  nested: ReadonlySet<string>;
}

// A detail's view and its stubs' texts, a whole-group stub that reads alike
// another named by the member its edges leave where it can be (namedStubs).
// A stub's sources are every member of its group with an edge into this one,
// including those whose edges it draws once for several.
const viewOf = (a: Assembly, group: Group): { view: DetailView; texts: Map<string, StubText> } => {
  const { work, part } = a.folded;
  const view = detailView(work, part, group, {
    nested: a.nested,
    config: a.config,
  });
  const endOf = new Map(view.stubs.map((s) => [s.id, s.endpoint]));
  const here = keyOf(group);
  const sourcesOf = (stub: string): string[] => {
    const end = endOf.get(stub);

    return sorted(
      new Set(
        work.edges.filter((e) => over(part, e.source) === end && over(part, e.target) === here).map((e) => e.source),
      ),
    );
  };

  return {
    view,
    texts: labelStubs(a.labels, view.stubs, sourcesOf),
  };
};

// A detail draws its members' rows when it still meets the target with them.
export const buildDetail = (a: Assembly, g: SplitGroup): DetailBuilt | string => {
  const { work, part } = a.folded;
  const group = part.groups[part.groupOf.get(g.members[0] ?? "") ?? -1] as Group;
  const { view, texts } = viewOf(a, group);
  const plain = detailShape(work, view);
  const boxes = meets(plain.nodes, scoreOf(plain, 0, a.config), a.config) ? boxesOf(a, view, texts) : [];
  const shape = boxedShape(work, view, boxes);
  const rowsHere = rowCount(work, view.members);
  const rows = rowsHere > 0 && meets(shape.nodes, scoreOf(shape, rowsHere, a.config), a.config);
  const score = scoreOf(shape, rows ? rowsHere : 0, a.config);
  const graph = detailGraph(work, view, { texts, rows, boxes });
  const stubs = Object.fromEntries([
    ...view.stubs.map((s) => [s.id, texts.get(s.id)?.endpoint ?? s.endpoint]),
    ...boxes.map((b) => [b.id, b.endpoint]),
  ]);
  const source = emitSource(work, {
    graph,
    stubs: new Set(Object.keys(stubs)),
  });
  const detail = {
    group: g.id,
    graph,
    stubs,
    rows,
    source,
    nodes: shape.nodes,
    score,
    split: null,
  };

  if (meets(shape.nodes, score, a.config)) {
    return { detail, nested: null };
  }

  const measured = {
    nodes: shape.nodes,
    edges: shape.edges,
    subgraphs: shape.subgraphs,
    depth: shape.depth,
  };
  const nested = a.split(
    buildWorkGraph(graph, {
      direction: work.direction,
      rows: 0,
      stubs: Object.keys(stubs),
      measured,
    }),
  );

  if (typeof nested === "string") {
    return `the detail of ${g.label} exceeds the target and does not split: ${nested}`;
  }

  return { detail: { ...detail, split: nested.plan }, nested };
};

export const rowCount = (work: WorkGraph, ids: readonly string[]): number =>
  ids.reduce((sum, id) => sum + (work.nodes.get(id)?.rows?.length ?? 0), 0);

// A Row Diagram draws its members with their rows and every relationship
// they take part in: each edge between two entities with an end among them,
// so a lollipop interface, which is no entity, draws none. An end outside the
// members is drawn as a Name Stub, the entity by its name alone, so the reader
// sees where the diagram links off.
interface RowShape {
  members: string[];
  stubs: string[];
  edges: GraphEdge[];
  nodes: number;
  score: number;
}

const relationsOf = (work: WorkGraph, members: ReadonlySet<string>): GraphEdge[] =>
  work.edges.filter(
    (e) => work.nodes.has(e.source) && work.nodes.has(e.target) && (members.has(e.source) || members.has(e.target)),
  );

const rowShape = (work: WorkGraph, config: ThresholdConfig, members: string[]): RowShape => {
  const own = new Set(members);
  const edges = relationsOf(work, own);
  const stubs = [...new Set(edges.flatMap((e) => [e.source, e.target]).filter((id) => !own.has(id)))].sort(byNatural);
  const nodes = members.length + stubs.length;
  const shape = { nodes, edges: edges.length, subgraphs: 0, depth: 0 };

  return { members, stubs, edges, nodes, score: scoreOf(shape, rowCount(work, members), config) };
};

const fits = (work: WorkGraph, config: ThresholdConfig, members: string[]): boolean => {
  const s = rowShape(work, config, members);

  return meets(s.nodes, s.score, config);
};

// How many relationships join an entity to the members.
const tiesOf = (work: WorkGraph, id: string, members: ReadonlySet<string>): number =>
  work.edges.filter((e) => (e.source === id && members.has(e.target)) || (e.target === id && members.has(e.source)))
    .length;

const isolated = (work: WorkGraph, ids: string[]): boolean => relationsOf(work, new Set(ids)).length === 0;

// The next entity a Row Diagram takes: the unplaced one with the most
// relationships to its members that still fits, then the one leaving the
// fewest nodes drawn, then in natural order, so a diagram grows along
// relationships only and closes a neighbourhood before opening another.
// Entities with no relationship at all share a diagram with each other alone.
const nextMember = (work: WorkGraph, config: ThresholdConfig, members: string[], left: string[]): string | null => {
  const own = new Set(members);
  const loose = isolated(work, members);
  const [best] = left
    .map((id) => ({ id, ties: tiesOf(work, id, own), shape: rowShape(work, config, [...members, id]) }))
    .filter((c) => (c.ties > 0 || (loose && isolated(work, [c.id]))) && meets(c.shape.nodes, c.shape.score, config))
    .sort((a, b) => b.ties - a.ties || a.shape.nodes - b.shape.nodes || byNatural(a.id, b.id));

  return best?.id ?? null;
};

// The most related unplaced entity, ties in natural order, seeds each diagram.
const bySeed =
  (work: WorkGraph) =>
  (a: string, b: string): number =>
    (work.degree.get(b) ?? 0) - (work.degree.get(a) ?? 0) || byNatural(a, b);

// Group kept nodes' rows by relationship neighbourhood. A split plan never
// drops detail: a node whose rows and relationships cannot fit even alone
// gets a Row Diagram of its own, marked over the target.
const rowGroupsOf = (work: WorkGraph, kept: string[], config: ThresholdConfig): RowShape[] => {
  let left = [...kept].sort(bySeed(work));
  const out: RowShape[] = [];

  for (let seed = left.shift(); seed !== undefined; seed = left.shift()) {
    if (!fits(work, config, [seed])) {
      out.push(rowShape(work, config, [seed]));
      continue;
    }

    const members = [seed];

    for (let next = nextMember(work, config, members, left); next !== null; ) {
      const taken = next;

      members.push(taken);
      left = left.filter((id) => id !== taken);
      next = nextMember(work, config, members, left);
    }

    out.push(rowShape(work, config, members.sort(byNatural)));
  }

  return out;
};

// Every node with rows that no detail draws with its rows: ungrouped nodes,
// and the members of a detail too dense to carry its rows.
export const rowDetailsOf = (
  work: WorkGraph,
  details: readonly SplitDetail[],
  config: ThresholdConfig,
): RowDetail[] => {
  const covered = new Set(details.filter((d) => d.rows).flatMap((d) => d.graph.nodes.map((n) => n.id)));
  const kept = work.ids.filter((id) => !covered.has(id) && work.nodes.get(id)?.rows?.length);

  return rowGroupsOf(work, kept, config).map(({ members, stubs, edges, nodes, score }) => {
    const graph: DiagramGraph = {
      diagram_type: work.type,
      nodes: [
        ...members.map((id) => graphNode(work.nodes.get(id) as WNode, null, true)),
        ...stubs.map((id) => graphNode(work.nodes.get(id) as WNode, null, false)),
      ],
      edges,
      subgraphs: [],
    };
    const source = emitSource(work, { graph, stubs: new Set(stubs) });

    return { members, stubs, graph, source, nodes, score, overTarget: !meets(nodes, score, config) };
  });
};
