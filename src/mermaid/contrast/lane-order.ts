import type { LayoutData } from "../compat/types.ts";

// The order Mermaid 12.4.0's swimlane layout stacks its lanes in, from
// swimlanes/laneOrdering.ts. Lanes stack as declared, the reverse of their
// layout data, unless automatic lane ordering rearranges them to bring the
// lanes each cross-lane edge joins closer together.

interface LaneWeight {
  a: string;
  b: string;
  weight: number;
}

interface Arrangement {
  order: string[];
  cost: number;
  sourceDistance: number;
}

const RESTARTS = 8;

// The lanes in declared order: every top-level container, the Default Lane
// included.
function declaredLanes(data: LayoutData): string[] {
  return data.nodes
    .filter((node) => node.isGroup && !node.parentId)
    .map((node) => node.id)
    .reverse();
}

function topLaneOf(data: LayoutData, lanes: Set<string>, id: string | undefined): string | undefined {
  const byId = new Map(data.nodes.map((node) => [node.id, node]));
  const chain: string[] = [];

  for (let at = byId.get(id ?? "")?.parentId; at && !chain.includes(at); at = byId.get(at)?.parentId) {
    chain.push(at);
  }

  return chain.find((ancestor) => lanes.has(ancestor));
}

// Each pair of lanes, in declared order, weighted by the edges between a node
// in one and a node in the other. An edge that ends on a lane itself sits in
// no lane, so it weighs nothing.
function laneWeights(data: LayoutData, declared: string[]): LaneWeight[] {
  const index = new Map(declared.map((id, at) => [id, at]));
  const lanes = new Set(declared);
  const weights = new Map<string, LaneWeight>();
  const pairs = data.edges
    .map((edge) => [edge.start, edge.end].map((id) => topLaneOf(data, lanes, id)))
    .filter((pair): pair is [string, string] => Boolean(pair[0] && pair[1]) && pair[0] !== pair[1]);

  for (const [from, to] of pairs) {
    const [a, b] = (index.get(from) ?? 0) <= (index.get(to) ?? 0) ? [from, to] : [to, from];
    const counted = weights.get(`${a}\0${b}`) ?? { a, b, weight: 0 };

    counted.weight++;
    weights.set(`${a}\0${b}`, counted);
  }

  return [...weights.values()];
}

function cost(order: string[], weights: LaneWeight[]): number {
  return weights.reduce((sum, { a, b, weight }) => sum + weight * Math.abs(order.indexOf(a) - order.indexOf(b)), 0);
}

function distance(order: string[], declared: string[]): number {
  return order.reduce((sum, id, at) => sum + Math.abs(at - declared.indexOf(id)), 0);
}

// Swap neighbouring lanes while a swap lowers the cost, for at most as many
// sweeps as there are lanes.
function greedySwitch(start: string[], weights: LaneWeight[], declared: string[]): Arrangement {
  const order = [...start];
  let best = cost(order, weights);
  let changed = true;

  for (let sweeps = 0; changed && sweeps < Math.max(1, order.length); sweeps++) {
    changed = false;

    for (let at = 0; at + 1 < order.length; at++) {
      swap(order, at);

      const next = cost(order, weights);

      if (next < best) {
        best = next;
        changed = true;
      } else {
        swap(order, at);
      }
    }
  }

  return { order, cost: best, sourceDistance: distance(order, declared) };
}

function swap(order: string[], at: number): void {
  [order[at], order[at + 1]] = [order[at + 1] as string, order[at] as string];
}

// FNV-1a, which seeds each restart.
function hash(input: string): number {
  let value = 2166136261;

  for (let at = 0; at < input.length; at++) {
    value ^= input.charCodeAt(at);
    value = Math.imul(value, 16777619);
  }

  return value >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state += 1831565813;

    let t = state;

    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(order: string[], seed: number): string[] {
  const shuffled = [...order];
  const random = mulberry32(seed);

  for (let at = shuffled.length - 1; at > 0; at--) {
    const other = Math.floor(random() * (at + 1));

    [shuffled[at], shuffled[other]] = [shuffled[other] as string, shuffled[at] as string];
  }

  return shuffled;
}

function seed(declared: string[], weights: LaneWeight[], restart: number): number {
  const signature = [...weights]
    .sort((x, y) => (x.a === y.a ? x.b.localeCompare(y.b) : x.a.localeCompare(y.a)))
    .map(({ a, b, weight }) => `${a}:${b}:${weight}`)
    .join("|");

  return hash(`${declared.join("|")}#${signature}#${restart}`);
}

function better(candidate: Arrangement, best: Arrangement): boolean {
  return candidate.cost === best.cost ? candidate.sourceDistance < best.sourceDistance : candidate.cost < best.cost;
}

export function laneOrder(data: LayoutData, automatic: boolean): string[] {
  const declared = declaredLanes(data);
  const weights = automatic && declared.length > 1 ? laneWeights(data, declared) : [];

  if (!weights.length) {
    return declared;
  }

  let best = greedySwitch(declared, weights, declared);

  for (let restart = 0; restart < RESTARTS; restart++) {
    const candidate = greedySwitch(shuffle(declared, seed(declared, weights, restart)), weights, declared);

    if (better(candidate, best)) {
      best = candidate;
    }
  }

  return best.order;
}
