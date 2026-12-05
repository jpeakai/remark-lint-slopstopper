import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, resolve } from "node:path";
import { after, before, test as nodeTest } from "node:test";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";
import Color from "colorjs.io";
import type { MermaidConfig } from "mermaid";
import { type Browser, chromium, type Page } from "playwright";
import { diagramFromText } from "../../../src/mermaid/compat/api.ts";
import { analyzeSurfaces } from "../../../src/mermaid/contrast/analysis.ts";
import { compositeOver, wcagRatio } from "../../../src/mermaid/contrast/colors.ts";
import {
  paintAt,
  type SankeyScene,
  type SceneLabel,
  sankeyScene,
} from "../../../src/mermaid/contrast/surfaces/sankey.ts";
import { GITHUB_CANVAS, resolveThemes, type Theme } from "../../../src/mermaid/contrast/theme.ts";
import { type HostColours, modeConfigs, type Viewer } from "../../../src/mermaid/contrast/viewer.ts";
import { getMermaidCore } from "../../../src/mermaid/parsing/engine.ts";
import { extractStats } from "../../../src/mermaid/parsing/statistics.ts";
import { viewerProfiles } from "../viewers.ts";

// Each Viewer Profile's modelled colours must equal what its host paints.
// mkdocs-material is measured on a page of the built documentation site, so
// Material's own bundle, palette and themeCSS restyle the diagram; its host
// anchors are read from that page, never copied. github is measured against
// the rules of GitHub's viewer stylesheet that reach a diagram. Both draw with
// the analysis engine's pinned Mermaid. A text colour is the computed fill or
// colour; the colour behind it is the pixel under the label with text hidden.

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const MERMAID = join(ROOT, "node_modules", "mermaid", "dist", "mermaid.min.js");
const SITE = join(ROOT, "tmp", "site");
const PREFIX = "/remark-lint-slopstopper/";
const GITHUB_CSS = join(ROOT, "examples", "scripts", "browser", "fixtures", "github-viewer.css");
const executablePath = process.env.CHROME_PATH;

// CI runs this file's tests across parallel jobs: RENDER_SHARD=k/n registers
// every nth test in declaration order, starting at the kth. Unset, it
// registers them all.
const SHARD = (process.env.RENDER_SHARD ?? "1/1").match(/^(\d+)\/(\d+)$/);

if (!SHARD || Number(SHARD[1]) < 1 || Number(SHARD[1]) > Number(SHARD[2])) {
  throw new Error(`RENDER_SHARD must be k/n with 1 <= k <= n, not ${process.env.RENDER_SHARD}`);
}

const [shard, shards] = [Number(SHARD[1]), Number(SHARD[2])];
let declared = 0;

function test(name: string, fn: () => Promise<void>): void {
  if (declared++ % shards === shard - 1) {
    nodeTest(name, fn);
  }
}

// A page of the built site that Material renders Mermaid on.
const MATERIAL_PAGE = "src/rules/";

// Material's palettes, by the viewer mode each one serves.
const SCHEMES: Record<Theme, string> = { light: "default", dark: "slate" };

const DIAGRAMS: Record<string, string> = {
  flowchart: `---
title: Order routing
---
flowchart LR
  subgraph shop[Shop]
    cart[Cart] -->|checkout| pay[Payment]
  end
  pay --> ship[Shipping]
  ship --> docs[Guide]
  click docs href "https://example.com/guide"`,
  classDiagram: `---
title: Order lines
---
classDiagram
  class Order {
    +id: string
    +total() number
  }
  class Line {
    +sku: string
  }
  Order "1" --> "many" Line : contains
  click Line href "https://example.com/line"`,
  stateDiagram: `---
title: Order states
---
stateDiagram-v2
  [*] --> Draft
  Draft --> Placed : submit
  state Placed {
    [*] --> Paid
    Paid --> Packed : pick
  }
  Placed --> [*]
  note right of Draft : editable`,
  erDiagram: `erDiagram
  ORDER ||--o{ LINE : contains
  ORDER {
    string id PK
    int total
  }
  LINE {
    string sku
    int quantity
  }`,
  swimlane: `swimlane-beta LR
  subgraph Buyer
    ask[Request return] -->|ship| pack[Pack parcel]
  end
  subgraph Warehouse
    check[Inspect parcel]
  end
  pack --> check`,
  sequence: `sequenceDiagram
  autonumber
  participant B as Buyer
  participant S as Shop
  B->>S: Place order
  rect rgb(240, 240, 255)
    S-->>B: Confirm
  end
  loop Every day
    S->>S: Reconcile
  end
  Note over B,S: Paid by card`,
  agentflow: `agentflow TB
  brief["Release brief"]@{ shape: input }
  flow writer["Drafting Agent"]
    draft["Draft the notes"]@{ shape: task }
    lookup["changelog_search"]@{ shape: tool }
    guide["Tone of voice"]@{ shape: refdoc }
    draft -->|asks| lookup
    draft -.- guide
  end
  ok["Accurate?"]@{ shape: decision }
  publish["Publish"]@{ shape: action }
  brief --> writer
  writer --> ok
  ok --x publish`,
  usecase: `usecase-beta
direction LR
actor Buyer("Buyer")
actor Clerk("Clerk")@{ type: hollow }
actor Guest("Guest")
systemBoundary shop["Shop"]
  Checkout("Checkout") <<Core>>
  Pay[Pay order]
  Coupon("Apply coupon")
end
Buyer -- "browses" --> Guest
Buyer --> Checkout
Checkout ..> : include Pay
Coupon ..> : extend Checkout
Clerk --> Pay
note for Pay "Card only"
json Order@{ "id": 7 }
Pay --> Order`,
};

// One diagram of each other family Material restyles, measured only on
// Material's page.
const RESTYLED: Record<string, string> = {
  pie: 'pie\n  title Orders\n  "Kept": 3\n  "Returned": 1',
  sankey:
    '---\nconfig:\n  themeCSS: ".link { mix-blend-mode: normal !important; stroke-opacity: 0.16; }"\n  sankey:\n    linkColor: source\n    nodeColors: { Placed: "#1d4ed8", Shipped: "#047857", Delivered: "#b91c1c" }\n---\nsankey-beta\n\nPlaced,Shipped,10\nShipped,Delivered,8',
  mindmap: "mindmap\n  root((Orders))\n    Picking\n      Shelves\n    Packing",
  gantt:
    "gantt\n  dateFormat YYYY-MM-DD\n  section Rollout\n  Pilot warehouse :a1, 2026-01-01, 20d\n  Launch party :after a1, 1d",
  gitGraph:
    '---\nconfig:\n  gitGraph:\n    showCommitLabel: false\n---\ngitGraph\n  commit id: "a"\n  branch feature\n  commit id: "b"\n  checkout main\n  merge feature',
  kanban: "kanban\n  todo[Todo]\n    task[Pack parcel]\n  done[Done]\n    ship[Ship order]",
  xychart: 'xychart-beta\n  title "Orders"\n  x-axis [jan, feb, mar]\n  y-axis "Count" 0 --> 10\n  bar [3, 5, 2]',
  quadrantChart:
    "quadrantChart\n  title Priorities\n  x-axis Low effort --> High effort\n  y-axis Low value --> High value\n  quadrant-1 Invest\n  quadrant-2 Quick wins\n  quadrant-3 Defer\n  quadrant-4 Simplify\n  Retry: [0.3, 0.6]",
  requirement:
    "requirementDiagram\n  requirement expiry {\n    id: R1\n    text: Reservations expire\n    risk: high\n    verifymethod: test\n  }\n  requirement audit {\n    id: R2\n    text: Refunds are audited\n    risk: low\n    verifymethod: test\n  }\n  element worker {\n    type: service\n  }\n  worker - satisfies -> expiry\n  expiry - contains -> audit",
  journey: "journey\n  title Returns\n  section Request\n    Find order: 5: Buyer\n    Ship parcel: 3: Buyer, Support",
  timeline: "timeline\n  title Migration\n  section 2026\n    Jan : Contract\n    Feb : Tracing",
  block:
    'block-beta\n  columns 3\n  a["Queue"] b["Worker"] c(("Done"))\n  block:grp["Store"]\n    d["Shelf"]\n  end\n  a -- "push" --> b\n  b --> c',
  architecture:
    "architecture-beta\n  group core(cloud)[Core]\n  service api(server)[API] in core\n  service db(database)[DB] in core\n  api:R -[calls]-> L:db",
  c4: 'C4Context\n  title Checkout\n  Person(u, "User", "Buys")\n  System(s, "System", "Sells")\n  System_Ext(x, "Bank")\n  Rel(u, s, "Uses", "HTTPS")\n  Rel(s, x, "Pays")',
  railroad: 'railroad-beta\nmain = sequence(terminal("x"), nonterminal("value"));',
  railroadEbnf: 'railroad-ebnf-beta\ncommand = "reserve", identifier, [ "until", timestamp ];',
  railroadAbnf: 'railroad-abnf-beta\nreference = "ORD-" 4DIGIT;\nDIGIT = "0" / "1";',
  railroadPeg: 'railroad-peg-beta\nroute <- "/orders/" identifier ("/refunds" / "/shipments")?;',
  eventmodeling:
    "eventmodeling\n  tf 01 ui Basket\n  tf 02 cmd PlaceOrder ->> 01\n  tf 03 evt OrderPlaced ->> 02\n  tf 04 rmo Summary ->> 03",
};

// One diagram of each family whose paint Material's themeCSS leaves untouched, so
// its surface adapter ignores the host, keyed by the analysis's family name.
const UNSTYLED: Record<string, string> = {
  radar: 'radar-beta\n  axis speed["Speed"], cost["Cost"], reach["Reach"]\n  curve now["Now"]{3,4,3}',
  treemap: 'treemap-beta\n"Fulfilment"\n  "Warehouse"\n    "Picking": 34\n  "Transport"\n    "Domestic": 30',
  treeView: "treeView-beta\ncheckout\n  api\n    orders.ts\n  workers",
  venn: 'venn-beta\nset Mobile: 70\nset Web: 65\nunion Mobile,Web: 25\ntext Mobile "app only"\ntext Web browser\ntext Mobile,Web both["Both kinds"]',
  packet: 'packet-beta\n  0-15: "Source"\n  16-31: "Destination"',
  info: "info",
  wardley:
    'wardley-beta\ntitle Tea\nanchor Business [0.95, 0.63]\ncomponent Cup [0.7, 0.3]\ncomponent Tea [0.5, 0.6]\nBusiness -> Cup\nCup -> Tea; brews\nnote "cheap" [0.3, 0.2]\nannotation 1,[0.4, 0.4] "Standardise"\nannotations [0.1, 0.9]',
  cynefin: 'cynefin-beta\ncomplex\n"Work"\nclear\n"Done"',
  ishikawa: "ishikawa-beta\nLate delivery\n  Carrier\n    Capacity\n  Warehouse",
};

// Diagrams that set their own themeCSS, which replaces Material's: the Sankey
// normal-blend Ribbon recipe and the C4 text outline.
const OWN_THEME_CSS: Record<string, string> = {
  sankey:
    '---\nconfig:\n  themeCSS: ".link { mix-blend-mode: normal !important; stroke-opacity: 0.16; }"\n  sankey:\n    linkColor: source\n    nodeColors: { Placed: "#1d4ed8", Shipped: "#047857", Delivered: "#b91c1c" }\n---\nsankey-beta\n\nPlaced,Shipped,10\nShipped,Delivered,8',
  c4: '---\nconfig:\n  themeCSS: "text { paint-order: stroke; stroke: #ffffff; stroke-width: 3px; stroke-linejoin: round; }"\n---\nC4Context\n  Person(u, "User")\n  System(s, "System")\n  Rel(u, s, "Uses")',
};

// Variants of a family's default look and theme.
const VARIANTS: Record<string, string> = {
  "flowchart default":
    "---\nconfig:\n  theme: default\n---\nflowchart LR\n  subgraph shop[Shop]\n    cart[Cart] -->|checkout| pay[Payment]\n  end\n  pay --> ship[Shipping]",
  "agentflow classic":
    '---\nconfig:\n  theme: default\n  look: classic\n---\nagentflow TB\n  flow writer["Drafting Agent"]\n    draft["Draft the notes"]@{ shape: task }\n    lookup["changelog_search"]@{ shape: tool }\n    draft -->|asks| lookup\n  end\n  ok["Accurate?"]@{ shape: decision }\n  writer --> ok',
  "timeline redux":
    "---\nconfig:\n  theme: redux\n  look: neo\n---\ntimeline\n  title Migration\n  section 2026\n    Jan : Contract : Pilot\n    Feb : Tracing\n  section 2027\n    Mar : Launch",
  "timeline redux-color":
    "---\nconfig:\n  theme: redux-color\n---\ntimeline\n  title Migration\n  section 2026\n    Jan : Contract : Pilot\n    Feb : Tracing\n  section 2027\n    Mar : Launch",
  "timeline redux-dark-color":
    "---\nconfig:\n  theme: redux-dark-color\n  look: neo\n---\ntimeline\n  title Migration\n  section 2026\n    Jan : Contract : Pilot\n    Feb : Tracing\n  section 2027\n    Mar : Launch",
  "timeline neo":
    "---\nconfig:\n  look: neo\n---\ntimeline\n  title Migration\n  section 2026\n    Jan : Contract : Pilot\n    Feb : Tracing\n  section 2027\n    Mar : Launch",
  "kanban neo":
    "---\nconfig:\n  look: neo\n  themeVariables:\n    cScale2: '#1e3a8acc'\n    background: '#fef3c7cc'\n---\nkanban\n  todo[Todo]\n    task[Pack parcel]\n  done[Done]\n    ship[Ship order]",
  "c4 neo":
    '---\nconfig:\n  look: neo\n---\nC4Context\n  title Checkout\n  Person(u, "User", "Buys")\n  System(s, "System", "Sells")\n  Rel(u, s, "Uses", "HTTPS")',
  "sequence default":
    "---\nconfig:\n  theme: default\n---\nsequenceDiagram\n  participant B as Buyer\n  participant S as Shop\n  B->>S: Place order\n  loop Every day\n    S->>S: Reconcile\n  end\n  Note over B,S: Paid by card",
  "sequence classic":
    "---\nconfig:\n  look: classic\n---\nsequenceDiagram\n  participant B as Buyer\n  participant S as Shop\n  B->>S: Place order\n  Note over B,S: Paid by card",
  "usecase classic":
    '---\nconfig:\n  look: classic\n---\nusecase-beta\nactor Buyer\nsystemBoundary shop["Shop"]\n  Pay[Pay order]\n  Track("Track parcel")\nend\nBuyer --> Pay\nPay ..> : include Track\nnote for Track "Daily"\njson Order@{ "id": 7 }\nTrack --> Order',
  "usecase rotate":
    '---\nconfig:\n  usecase:\n    colorScheme: rotate\n---\nusecase-beta\nactor Buyer\nactor Clerk\nsystemBoundary shop["Shop"]\n  Pay[Pay order]\n  Track("Track parcel")\nend\nBuyer --> Pay\nClerk --> Track',
  "venn styled":
    'venn-beta\ntitle Channels\nset Mobile["Mobile apps"]: 70\nset Web: 65\nset Store: 40\nunion Mobile,Web["Both"]: 25\nunion Web,Store: 15\ntext Mobile "app only"\ntext Mobile,Web shared["web and app"]\ntext Store kiosk\nstyle Mobile fill:#1d4ed8, color:#1e3a8a\nstyle Mobile,Web fill:#fde68a, color:#7c2d12\nstyle Store stroke:#7c2d12, stroke-width:3\nstyle shared color:#14532d',
  "venn nested":
    'venn-beta\nset A: 20\nset B: 20\nunion A,B["shared"]: 8\nset C: 60\nunion A,C: 20\nunion B,C: 20\nunion A,B,C: 8\ntext A,B "pair"\ntext C "outer"\nstyle C fill:#0f766e, fill-opacity:0.3',
};

// Diagrams whose text sits on a translucent fill, composited over what is behind it.
const TRANSLUCENT: Record<string, string> = {
  "erDiagram translucent":
    "---\nconfig:\n  themeVariables:\n    tertiaryColor: '#1e3a8acc'\n---\nerDiagram\n  ORDER ||--o{ LINE : contains",
  "flowchart translucent":
    "flowchart LR\n  subgraph shop[Shop]\n    cart[Cart] -->|checkout| pay[Payment]\n  end\n  style shop fill:#1e3a8acc",
  "kanban translucent":
    "---\nconfig:\n  themeVariables:\n    cScale2: '#1e3a8acc'\n    background: '#fef3c7cc'\n---\nkanban\n  todo[Todo]\n    task[Pack parcel]",
  "journey translucent":
    "---\nconfig:\n  themeVariables:\n    fillType0: '#1e3a8acc'\n---\njourney\n  section Request\n    Find order: 5: Buyer",
  "timeline translucent":
    "---\nconfig:\n  themeVariables:\n    cScale0: '#1e3a8acc'\n---\ntimeline\n  section 2026\n    Jan : Contract",
  "pie translucent": '---\nconfig:\n  themeVariables:\n    pie1: \'#1e3a8acc\'\n---\npie\n  "Kept": 3\n  "Returned": 1',
  "sequence translucent":
    "---\nconfig:\n  themeVariables:\n    actorBkg: '#7c2d1299'\n---\nsequenceDiagram\n  box rgba(30, 58, 138, 0.5) Shop\n  participant B as Buyer\n  participant S as Store\n  end\n  rect rgba(15, 118, 110, 0.4)\n    B->>S: Place order\n  end",
  "usecase translucent":
    'usecase-beta\nactor Buyer\nsystemBoundary shop["Shop"]\n  Pay[Pay order]\n  Track("Track parcel")\nend\nBuyer --> Pay\nPay --> Track\nstyle shop fill:#1e3a8acc\nstyle Pay fill:#7c2d1299,color:#ffffff\nstyle Track fill:#0f766e99',
  "usecase business translucent":
    'usecase-beta\nactor Clerk@{ business: true }\nsystemBoundary shop["Shop"]\n  Pay("Pay order")@{ business: true } <<Core>>\nend\nClerk --> Pay\nstyle shop fill:#1e3a8acc\nstyle Pay fill:#7c2d12cc',
  "gantt translucent":
    "---\nconfig:\n  themeVariables:\n    taskBkgColor: '#1e3a8acc'\n    sectionBkgColor: '#7c2d12cc'\n---\ngantt\n  dateFormat YYYY-MM-DD\n  section Rollout\n  Pilot warehouse :a1, 2026-01-01, 20d\n  Launch party :after a1, 1d",
  ...shapeFixtures(),
  ...entityStyleFixtures(),
  ...relationshipLabelFixtures(),
  ...htmlRelationshipLabelFixtures(),
  "venn translucent":
    'venn-beta\nset Mobile: 70\nset Web: 65\nunion Mobile,Web: 25\ntext Mobile "app only"\ntext Mobile,Web "both"\nstyle Mobile fill:#1e3a8a, fill-opacity:0.8, color:#ffffff\nstyle Mobile,Web fill:#7c2d12cc, color:#ffffff\nstyle both color:#fef3c7',
};

// Flowchart shapes under fills at 80% opacity, in both looks (SLOP-0048).
// Shapes drawn in several paths whose label sits on one layer share a fill;
// the double circle, which fills two, has its own. Captions off the fill and
// shapes that draw no label sit in a translucent container under a fill of
// their own, so a label measured on that fill matches no painted pixel.
function shapeFixtures(): Record<string, string> {
  const oneLayer = [
    ...["stadium", "doc", "delay", "lin-rect", "div-rect", "curv-trap", "tri", "win-pane", "notch-pent"],
    ...["flip-tri", "sl-rect", "docs", "st-rect", "bow-rect", "tag-doc", "tag-rect", "flag", "odd", "lin-doc"],
    ...["person", "browser", "console"],
  ];
  const offFill = [
    ...["brace", "brace-r", "braces", "state", "bpmn-start", "bpmn-intermediate", "bpmn-boundary", "bpmn-end"],
    ...["bpmn-gateway", "bpmn-data", "bpmn-data-store", "bpmn-annotation"],
    ...["hourglass", "bolt", "cross-circ", "f-circ", "fork", "sm-circ", "fr-circ", "anchor", "choice"],
  ];
  const fixtures: Record<string, string> = {};

  // Invisible links lay the shapes out in rows of five, so every label stays on screen.
  const rows = (shapes: [string, string][]) => {
    const lines = shapes.map(
      ([shape, fill], i) => `    n${i}["${shape}"]@{ shape: ${shape} }\n    class n${i} ${fill}`,
    );

    for (let at = 0; at < shapes.length; at += 5) {
      const ids = shapes.slice(at, at + 5).map((_, i) => `n${at + i}`);

      lines.push(`    ${ids.join(" ~~~ ")}`);
    }

    return lines.join("\n");
  };

  const fill =
    (name: string) =>
    (shape: string): [string, string] => [shape, name];
  const fills = "  classDef blue fill:#1e3a8acc\n  classDef rust fill:#7c2d12cc\n  classDef solid fill:#7c2d12";

  // Mermaid 12.4.0 throws drawing the state shape in a handDrawn flowchart,
  // so no reader sees one there. A handDrawn double circle hatches both its
  // circles alike, at one angle, so their lines rarely coincide under a
  // translucent pen; an opaque one is sampled on its inner pen.
  for (const look of ["classic", "neo", "handDrawn"]) {
    const head = `---\nconfig:\n  look: ${look}\n---\nflowchart LR\n`;
    const drawn = look === "handDrawn" ? offFill.filter((shape) => shape !== "state") : offFill;
    const offRows = rows([...drawn.map(fill("rust")), ["note", "blue"], ["composite", "blue"]]);

    fixtures[`flowchart multi-path translucent ${look}`] =
      `${head}${rows([...oneLayer.map(fill("blue")), ["dbl-circ", look === "handDrawn" ? "solid" : "rust"]])}\n${fills}`;
    fixtures[`flowchart off-fill translucent ${look}`] =
      `${head}  subgraph box[Box]\n${offRows}\n  end\n  style box fill:#0f766e99\n${fills}`;
  }

  return fixtures;
}

// Authored text colours, distinct from every Material anchor, on each family
// whose labels render through .nodeLabel, in both looks and with HTML and SVG
// labels (issue #62). Material's .nodeLabel p and .edgeLabel p rules repaint
// an HTML label over any authored colour; an SVG label keeps it, except an
// SVG container title, which takes only a class's colour. The swimlane's edge
// labels are Label Nodes (issue #69): one stays in its lane, one crossing lanes
// lands in the lane it leaves and one in the lane it enters, the first takes
// none of its link style's colour, and the line runs under the glyphs of each.
const AUTHORED: Record<string, string> = authoredFixtures();

function authoredFixtures(): Record<string, string> {
  const svg = "---\nconfig:\n  htmlLabels: false\n---\n";
  const deprecated = "---\nconfig:\n  flowchart:\n    htmlLabels: false\n---\n";
  const flowchart = (head: string) =>
    `${head}flowchart LR\n  a[Styled] -->|sent| b[Classed]\n  b -->|next| c[Inline]\n  c --> d["\`**Bold** text\`"]\n  d --> e[Linked]\n  subgraph g[Styled group]\n    f[Plain]\n  end\n  subgraph h[Classed group]\n    i[Inner]\n  end\n  e --> f\n  f --> i\n  style a color:#b91c1c\n  classDef blue color:#1d4ed8\n  classDef loud color:#7c2d12 !important\n  class b,h blue\n  class i loud\n  c:::blue\n  style d color:#b91c1c\n  style g color:#b91c1c\n  style e color:#b91c1c\n  click e href "https://example.com/e"\n  e --> j[Docs]\n  click j href "https://example.com/j"\n  linkStyle 0 color:#b91c1c\n  linkStyle 1 color:#7c2d12 !important,stroke:#1d4ed8 !important`;
  const classes = (head: string) =>
    `${head}classDiagram\n  class Order {\n    +id: string\n  }\n  class Line\n  class Note\n  Order --> Line\n  note for Line "per sku"\n  style Order color:#b91c1c\n  style Line color:#7c2d12 !important\n  classDef blue color:#1d4ed8\n  class Note:::blue`;
  const states = (head: string) =>
    `${head}stateDiagram-v2\n  [*] --> Draft\n  Draft --> Placed\n  Placed --> Paid\n  state Packing {\n    Pick\n  }\n  state Shipping {\n    Load\n  }\n  Paid --> Packing\n  Packing --> Shipping\n  style Draft color:#b91c1c\n  style Pick color:#7c2d12 !important\n  classDef blue color:#1d4ed8\n  class Placed blue\n  Paid:::blue\n  style Packing color:#b91c1c\n  class Shipping blue`;
  const entities = (head: string) =>
    `${head}erDiagram\n  ORDER ||--o{ LINE : contains\n  ORDER {\n    string id\n  }\n  style ORDER color:#b91c1c\n  classDef blue color:#1d4ed8\n  class LINE blue`;
  const lanes = (head: string) =>
    `${head}swimlane-beta LR\n  subgraph Buyer\n    ask[Request return] -->|ship| pack[Pack parcel]\n  end\n  subgraph Warehouse\n    check[Inspect parcel] --> stock[Restock]\n  end\n  pack -->|handover| check\n  ask -->|refund| stock\n  style ask color:#b91c1c\n  classDef blue color:#1d4ed8\n  class pack blue\n  style Buyer color:#b91c1c\n  class Warehouse blue\n  linkStyle 0 stroke:#1d4ed8,color:#b91c1c\n  linkStyle 2,3 color:#7c2d12 !important`;
  const agents = (head: string) =>
    `${head}agentflow TB\n  draft["Draft the notes"]@{ shape: task }\n  lookup["changelog_search"]@{ shape: tool }\n  draft -->|asks| lookup\n  style draft color:#b91c1c\n  classDef blue color:#1d4ed8\n  class lookup blue`;
  const usecases = (head: string) =>
    `${head}usecase-beta\nactor Buyer\nsystemBoundary shop["Shop"]\n  Pay[Pay order]\n  Track("Trackeveryparcelonitsway")\nend\nBuyer --> Pay\nPay --> Track\nstyle Buyer color:#b91c1c\nstyle shop color:#b91c1c\nstyle Pay color:#b91c1c\nstyle Track color:#1d4ed8`;
  const requirements = (head: string) =>
    `${head}requirementDiagram\n  requirement expiry {\n    id: R1\n    text: Reservations expire\n  }\n  element worker {\n    type: service\n  }\n  requirement audit {\n    id: R2\n    text: Refunds are audited\n  }\n  worker - satisfies -> expiry\n  expiry - contains -> audit\n  style expiry color:#b91c1c\n  classDef blue color:#1d4ed8, fill:#fde68a\n  class worker blue`;
  const looks = {
    neo: "",
    classic: "---\nconfig:\n  look: classic\n---\n",
    handDrawn: "---\nconfig:\n  look: handDrawn\n---\n",
  };
  const fixtures: Record<string, string> = {};

  for (const [family, draw] of Object.entries({
    flowchart,
    classDiagram: classes,
    stateDiagram: states,
    erDiagram: entities,
    swimlane: lanes,
    agentflow: agents,
    usecase: usecases,
    requirement: requirements,
  })) {
    for (const [look, head] of Object.entries(looks)) {
      fixtures[`${family} authored ${look}`] = draw(head);
    }

    fixtures[`${family} authored svg`] = draw(svg);
    fixtures[`${family} authored deprecated`] = draw(deprecated);
  }

  // Swimlane edge labels as SVG text under the classic look too (issue #69).
  fixtures["swimlane authored svg classic"] = lanes("---\nconfig:\n  htmlLabels: false\n  look: classic\n---\n");

  // A node outside every lane sits in the Default Lane Mermaid draws first,
  // and labels crossing lanes land in each of the three lanes.
  const loose = (head: string) =>
    `${head}swimlane-beta TB\n  subgraph Buyer\n    ask[Return]\n  end\n  subgraph Warehouse\n    check[Inspect]\n  end\n  desk[Desk] -->|log| ask\n  desk -->|escalate| check\n  ask -->|pack| check`;

  fixtures["swimlane default lane svg"] = loose(svg);
  fixtures["swimlane default lane neo"] = loose("");

  return fixtures;
}

// Swimlane paths whose labels cross lanes (issue #75): automatic lane
// ordering, edges that end on a lane itself, and a subgraph nested in a lane,
// in each look, as HTML and as SVG text. Each lane is filled distinctly and
// every label shares one colour. A label between two nodes of one lane lands
// in that lane, so each lane a crossing label may land in holds one; a
// crossing label that lands anywhere else, or a lane the model names that no
// label reaches, fails the comparison.
const LANE_FILLS = ["#fde68a", "#bbf7d0", "#bfdbfe"];
const { exact: LANE_PATHS, bounded: LANE_PATHS_BOUNDED } = lanePathFixtures();

function laneSources(): Record<"ordered" | "ends" | "nesting" | "nested", string> {
  const lane = (name: string, body: string) => `  subgraph ${name}\n${body}\n  end\n`;
  const fills = (lanes: string[]) => lanes.map((name, at) => `  style ${name} fill:${LANE_FILLS[at]}\n`).join("");
  const coloured = (count: number) => `  linkStyle ${[...Array(count).keys()].join(",")} color:#7c2d12`;

  // Two edges join Buyer to Warehouse and one Desk to Warehouse, so automatic
  // lane ordering stacks Buyer, Warehouse, Desk, and no crossing label
  // reaches Desk.
  const ordered =
    "swimlane-beta TB\n" +
    lane("Buyer", "    ask[Return] -->|log| note[Note]") +
    lane("Desk", "    file[File]") +
    lane("Warehouse", "    check[Inspect] -->|count| stock[Restock]") +
    "  ask -->|ship| check\n  note -->|refund| stock\n  file --> check\n" +
    fills(["Buyer", "Desk", "Warehouse"]) +
    coloured(4);

  // Edges from a node to another lane and to its own, between two lanes, and
  // from a lane to a node. Such a label may sit on anything in the lanes
  // between its edge's ends, so every node there is filled as Desk is, and
  // every node and lane title is in the labels' colour.
  const ends =
    "swimlane-beta TB\n" +
    lane("Buyer", "    ask[Return] -->|log| note[Note]") +
    lane("Desk", "    file[File] -->|sort| tray[Tray]") +
    lane("Warehouse", "    check[Inspect] -->|count| stock[Restock]") +
    "  ask -->|escalate| Warehouse\n  ask -->|mine| Buyer\n  Buyer -->|hand| Warehouse\n  Warehouse -->|recall| note\n" +
    fills(["Buyer", "Desk", "Warehouse"]) +
    `  classDef item fill:${LANE_FILLS[1]},color:#7c2d12\n  class ask,note,file,tray,check,stock item\n` +
    "  classDef titled color:#7c2d12\n  class Buyer,Desk,Warehouse titled\n" +
    coloured(7);

  // A subgraph nested in a lane is a flowchart subgraph box, left unstyled.
  // The layout draws its title beneath the children at its top, so they are
  // left unfilled and unoutlined, and no label enters it from above, where
  // one would cover the title too. Filled, they hide or tint the title,
  // beneath whichever child lies at the top.
  const nesting =
    "swimlane-beta TB\n" +
    lane(
      "Buyer",
      "    ask[Return] -->|log| note[Note]\n    subgraph box[Parcel]\n      pack[Pack] -->|seal| tape[Tape]\n    end",
    ) +
    lane("Warehouse", "    check[Inspect] -->|count| stock[Restock]") +
    "  tape -->|wrap| note\n  pack -->|handover| check\n  check -->|resend| tape\n  stock -->|back| pack\n" +
    fills(["Buyer", "Warehouse"]) +
    coloured(7);
  const nested = `${nesting}\n  classDef clear fill:#ffffff00,stroke:#ffffff00\n  class pack,tape clear`;

  return { ordered, ends, nesting, nested };
}

function lanePathFixtures(): Record<"exact" | "bounded", Record<string, string>> {
  const { ordered, ends, nesting, nested } = laneSources();
  const exact: Record<string, string> = {};
  const bounded: Record<string, string> = {};
  const variants = ["classic", "neo", "handDrawn"].flatMap((look) => [true, false].map((html) => ({ look, html })));

  for (const { look, html } of variants) {
    const titles = html ? "" : "  flowchart:\n    htmlLabels: false\n";
    const head = (extra: string) => `---\nconfig:\n  look: ${look}\n  htmlLabels: ${html}\n${titles}${extra}---\n`;
    const tag = `${html ? "" : "svg "}${look}`;

    // A translucent HTML box over a hatched title strip or node is painted
    // by no other text, so where it lands is checked, not that it lands
    // on each.
    const ending = html && look === "handDrawn" ? bounded : exact;

    exact[`swimlane automatic lane order ${tag}`] = head("  swimlane:\n    automaticLaneOrdering: true\n") + ordered;
    ending[`swimlane lane ends ${tag}`] = head("") + ends;
    exact[`swimlane nested subgraph ${tag}`] = head("") + nested;
    bounded[`swimlane nested subgraph filled ${tag}`] = head("") + nesting;
  }

  return { exact, bounded };
}

// ER entities styled by a style statement and by a classDef, with fills at
// 80% opacity and a text colour, in each look: under the viewer's own theme
// (GitHub's default or dark, Material's ER default redux-color), and under
// default and redux set in front matter. Entities with attributes have odd
// and even rows; one has none, and one sets only its stroke and colour. SVG
// text, drawn with htmlLabels off, is measured on the entities and their
// relationship labels alike (issue #68).
function entityStyleFixtures(): Record<string, string> {
  const styled = [
    "  ORDER {\n    string id\n    int total\n    string note\n  }",
    "  LINE {\n    string sku\n    int qty\n  }",
    "  NOTE {\n    string text\n  }",
    "  style ORDER fill:#1e3a8acc,color:#ffffff",
    "  style NOTE stroke:#7c2d12,color:#7c2d12",
    "  classDef rust fill:#7c2d12cc,color:#fef3c7",
    "  class LINE,SHIP rust",
  ];
  const relations = ["  ORDER ||--o{ LINE : contains", "  LINE }o--|| SHIP : ships", "  ORDER ||--|| NOTE : has"];
  const body = ["erDiagram", ...relations, ...styled].join("\n");
  const fixtures: Record<string, string> = {};

  for (const look of ["classic", "neo", "handDrawn"]) {
    for (const theme of ["viewer", "default", "redux"]) {
      const themed = theme === "viewer" ? "" : `  theme: ${theme}\n`;

      fixtures[`erDiagram entity style ${theme} ${look}`] = `---\nconfig:\n  look: ${look}\n${themed}---\n${body}`;
      fixtures[`erDiagram entity style svg text ${theme} ${look}`] =
        `---\nconfig:\n  htmlLabels: false\n  look: ${look}\n${themed}---\n${body}`;
    }
  }

  return fixtures;
}

// ER relationship labels drawn as SVG text, with htmlLabels off, in both
// looks (issue #68): under the viewer's own theme and under default, redux
// and both colour themes set in front matter. Each is also drawn with an 80%
// edgeLabelBackground, which every other theme paints over the line, and an
// 80% erEdgeLabelBackground, which a colour theme overwrites with its own
// opaque box. Material clears the box, so its edge colour shows through.
function relationshipLabelFixtures(): Record<string, string> {
  const body = "erDiagram\n  ORDER ||--o{ LINE : contains\n  LINE }o--|| SHIP : ships";
  const translucent =
    "  themeVariables:\n    edgeLabelBackground: '#7c2d12cc'\n    erEdgeLabelBackground: '#1e3a8acc'\n";
  const fixtures: Record<string, string> = {};

  for (const look of ["classic", "neo"]) {
    for (const theme of ["viewer", "default", "redux", "redux-color", "redux-dark-color"]) {
      const themed = theme === "viewer" ? "" : `  theme: ${theme}\n`;
      const head = `---\nconfig:\n  htmlLabels: false\n  look: ${look}\n${themed}`;

      fixtures[`erDiagram svg relationship label ${theme} ${look}`] = `${head}---\n${body}`;
      fixtures[`erDiagram svg relationship label translucent ${theme} ${look}`] = `${head}${translucent}---\n${body}`;
    }
  }

  return fixtures;
}

// ER relationship labels drawn as HTML, in each look, under the viewer's own
// theme and every theme name set in front matter (issue #72). Mermaid picks
// the label's box by the theme's name alone, and its neo labelBkg rule never
// reaches the label's div, which carries no data-look. Each is also drawn
// with an empty borderColorArray in front matter, which Mermaid drops, as an
// array-valued theme variable is no config key, so a colour theme keeps its
// palette.
function htmlRelationshipLabelFixtures(): Record<string, string> {
  const body = "erDiagram\n  ORDER ||--o{ LINE : contains\n  LINE }o--|| SHIP : ships";
  const themes = ["viewer", "default", "base", "dark", "forest", "neutral", "redux", "redux-dark"];
  const fixtures: Record<string, string> = {};

  for (const look of ["classic", "neo", "handDrawn"]) {
    for (const theme of [...themes, "redux-color", "redux-dark-color"]) {
      const themed = theme === "viewer" ? "" : `  theme: ${theme}\n`;
      const head = `---\nconfig:\n  look: ${look}\n${themed}`;

      fixtures[`erDiagram html relationship label ${theme} ${look}`] = `${head}---\n${body}`;
      fixtures[`erDiagram html relationship label no palette ${theme} ${look}`] =
        `${head}  themeVariables:\n    borderColorArray: []\n---\n${body}`;
    }
  }

  return fixtures;
}

// A fixture source under a theme set in its front matter.
const themed = (source: string, theme: string) => source.replace("---\nconfig:\n", `---\nconfig:\n  theme: ${theme}\n`);

// Use case labels that run past their bodies (issues #70 and #77). An SVG
// label starts at its body's centre, so under a wrapping width wider than the
// body a long word crosses an ellipse's wide outline, or a rectangle's shadow,
// onto what is behind it, and past its laid-out box's clearance onto the page,
// across its boundary or its boundary's shadow. An HTML label of the same
// word, and a business label, stay in their bodies. A 4-unit SVG shadow strip
// holds a steady colour only a pixel or two wide, so a fixture that crosses
// one is magnified: drawn at four device pixels to a CSS pixel and read on
// every device pixel, with a backdrop steady over a whole CSS pixel as before.
const { exact: OVERFLOWING, bounded: OVERFLOWING_BOUNDED, magnified: MAGNIFIED } = overflowFixtures();

const scaleOf = (family: string) => (MAGNIFIED.has(family) ? 4 : 1);

function overflowFixtures(): {
  exact: Record<string, string>;
  bounded: Record<string, string>;
  magnified: Set<string>;
} {
  const long = "everyparcelfromthewarehousetothedoor";
  const outline = "\nstyle Track stroke:#7c2d12,stroke-width:8px";
  const shapes: Record<string, string> = {
    ellipse: `Track("Track${long}")`,
    rect: `Track[Track${long}]`,
    business: `Track("Track every parcel")@{ business: true } <<Core>>`,
  };
  const draw = (html: boolean, look: string, shape: string, within = look === "classic") => {
    const head = `---\nconfig:\n  htmlLabels: ${html}\n  look: ${look}\n  usecase:\n    wrappingWidth: 300\n---\n`;
    const inside = within ? `  ${shape}\nend` : `end\n${shape}`;
    const styled = shape === shapes.ellipse ? outline : "";

    return `${head}usecase-beta\nactor Buyer\nsystemBoundary shop["Shop"]\n  Pay[Pay]\n${inside}\nBuyer --> Pay\nPay --> Track${styled}`;
  };

  const exact: Record<string, string> = {};
  const magnified = new Set<string>();

  for (const look of ["neo", "classic"]) {
    for (const [name, shape] of Object.entries(shapes)) {
      exact[`usecase overflow ${name} html ${look}`] = draw(true, look, shape);
      exact[`usecase overflow ${name} svg ${look}`] = draw(false, look, shape);
    }
  }

  // Across a neo rectangle's own shadow and a neo boundary's.
  const ellipse = shapes.ellipse ?? "";
  const strips = stripFixtures(
    {
      "usecase overflow rect svg neo": draw(false, "neo", shapes.rect ?? ""),
      "usecase overflow ellipse svg neo across its boundary": draw(false, "neo", ellipse, true),
    },
    magnified,
  );

  // Top to bottom, where the layout ranks nothing wholly before the label,
  // beside every shape the diagram paints, which the model bounds: the note
  // and JSON table, painted after it, cover it.
  const busy = '\nnote for Pay "Daily"\njson Order@{ "id": 7 }\nTrack --> Order';

  const bounded = {
    "usecase overflow beside everything":
      draw(false, "classic", ellipse).replace("usecase-beta", "usecase-beta\ndirection TB") + busy,
  };

  return {
    exact: { ...exact, ...strips, ...besideFixtures(magnified), ...shortLabelFixtures() },
    bounded,
    magnified,
  };
}

// Each fixture crossing a shadow strip in the viewer's theme and under the
// redux themes, whose shadows are SVG on both viewers, all magnified.
function stripFixtures(sources: Record<string, string>, magnified: Set<string>): Record<string, string> {
  const fixtures = Object.fromEntries(
    Object.entries(sources).flatMap(([name, source]) => [
      [name, source],
      ...["redux", "redux-dark"].map((theme) => [`${name} ${theme}`, themed(source, theme)]),
    ]),
  );

  for (const name of Object.keys(fixtures)) {
    magnified.add(name);
  }

  return fixtures;
}

// Labels that run onto the shapes beside them. Five lines wrapped at 900, the
// first two longest, cross the head of an actor ranked close beside them, far
// enough to reach it in a font narrower than the one the layout measures; one long line crosses a wide edge,
// a filled arrowhead, and a note or JSON table that Mermaid paints over it,
// opaque, translucent, or casting an SVG shadow, which a magnified fixture reads.
// The shadow is cast by an authored opaque fill, which Material's translucent
// node fill would otherwise replace. Edges to an actor or a JSON table carry no
// arrowhead, which the label does not reach. An actor's small filled head is
// magnified too, but a hollow one, whose overlapping strokes would hold a steady
// line colour no reader takes for a backdrop.
function besideFixtures(magnified: Set<string>): Record<string, string> {
  const word = "Trackeveryparcelfromthewarehousetothedoorofeverycustomerineverycity";
  const longest = `${word}andeverytownandvillageinthewholecountry`;
  const lines = `${longest} ${longest} ${word} ${word} ${word}`;
  const head = (look: string, wrap: number) =>
    `---\nconfig:\n  htmlLabels: false\n  look: ${look}\n  usecase:\n    wrappingWidth: ${wrap}\n---\nusecase-beta\n`;
  const actor = (look: string, declared: string) =>
    `${head(look, 900).replace("usecase:\n", "usecase:\n    rankSpacing: 10\n")}Track("${lines}")\nactor Clerk${declared}\nTrack -- Clerk`;
  const long = (look: string, rest: string) => `${head(look, 1200)}Track("${word}${word}")\n${rest}`;
  const json = 'json Order@{ "id": 7 }\nTrack -- Order';
  const fixtures: Record<string, string> = {
    "usecase overflow onto an actor classic": actor("classic", ""),
    "usecase overflow onto an actor neo": actor("neo", ""),
    "usecase overflow onto a business actor": actor("classic", "@{ business: true }"),
    "usecase overflow onto a hollow actor": actor("classic", "@{ type: hollow }"),
    "usecase overflow onto an actor handDrawn": actor("handDrawn", ""),
    "usecase overflow onto a wide edge": long(
      "classic",
      "Pay[Pay]\nTrack wide@--> Pay\nstyle wide stroke:#7c2d12,stroke-width:8px",
    ),
    "usecase overflow under a note": long("classic", 'note for Track "Daily"').replace(
      "usecase-beta",
      "usecase-beta\ndirection RL",
    ),
    "usecase overflow under a JSON table": long("classic", json),
    "usecase overflow under a translucent JSON table": long("classic", `${json}\nstyle Order fill:#1d4ed880`),
    "usecase overflow under a JSON table's shadow": themed(long("neo", `${json}\nstyle Order fill:#dbeafe`), "redux"),
  };

  for (const name of Object.keys(fixtures).filter((name) => /JSON|actor (classic|neo)|business/.test(name))) {
    magnified.add(name);
  }

  return fixtures;
}

// Short SVG labels that a bound on any font says leave their bodies, but whose
// ink stays inside in every face their theme's font stack may draw them in.
function shortLabelFixtures(): Record<string, string> {
  const body =
    'usecase-beta\nactor Buyer\nsystemBoundary shop["Shop"]\n  Pay[Pay order]\n  Track("Track parcel")\nend\nBuyer --> Pay\nPay --> Track';
  const cases = ["classic", "neo"].flatMap((look) =>
    ["viewer", "default", "redux", "redux-color", "redux-dark"].map((theme) => ({ look, theme })),
  );

  return Object.fromEntries(
    cases.map(({ look, theme }) => {
      const source = `---\nconfig:\n  htmlLabels: false\n  look: ${look}\n---\n${body}`;

      return [`usecase short labels svg ${theme} ${look}`, theme === "viewer" ? source : themed(source, theme)];
    }),
  );
}

// Use case edge labels (issues #76 and #77), as HTML and as SVG text, in every look
// and theme: one crossing from the page into a boundary, one inside it over
// its include line, and one over a wide connector whose authored colour the
// label never takes. The include line is drawn solid, since a widened dashed
// line leaves too few steady pixels under its label to read, and the use case
// labels are short enough to stay in their bodies.
const EDGE_LABELS: Record<string, string> = edgeLabelFixtures();

function edgeLabelFixtures(): Record<string, string> {
  const body =
    'usecase-beta\nactor Buyer\nsystemBoundary shop["Shop"]\n  Pay[Pay]\n  Track("Track")\nend\nBuyer -- "browses" --> Pay\nPay inc@..> : include Track\nTrack wide@-- "ships" --> Buyer\nstyle inc stroke-dasharray:0\nstyle wide stroke:#7c2d12,stroke-width:8px,color:#b91c1c';

  // The deprecated flowchart.htmlLabels setting, with no htmlLabels of its
  // own, draws the edge labels as SVG text and the use case labels as HTML.
  const forms: Record<string, string> = {
    html: "  htmlLabels: true\n",
    svg: "  htmlLabels: false\n",
    "flowchart svg": "  flowchart:\n    htmlLabels: false\n",
  };
  const cases = Object.entries(forms).flatMap(([form, setting]) =>
    ["classic", "neo", "handDrawn"].flatMap((look) =>
      ["viewer", "default", "redux", "redux-color"].map((theme) => ({ form, setting, look, theme })),
    ),
  );

  return Object.fromEntries(
    cases.map(({ form, setting, look, theme }) => [
      `usecase edge labels ${form} ${theme} ${look}`,
      `---\nconfig:\n${setting}  look: ${look}\n${theme === "viewer" ? "" : `  theme: ${theme}\n`}---\n${body}`,
    ]),
  );
}

const kindOf = (name: string) => name.split(" ")[0] ?? name;

// Out of scope (SLOP-0044): the analysis reports these families as
// unauditable on every viewer, so they are not compared with the browser.
// Material leaves wardley and cynefin unstyled, which its own test still checks.
const outOfScope = (kind: string) => ({
  github: `${kind} is out of scope`,
  "mkdocs-material": `${kind} is out of scope`,
});
const OUT_OF_SCOPE: Record<string, Partial<Record<Viewer["name"], string>>> = {
  gitGraph: outOfScope("gitGraph"),
  wardley: outOfScope("wardley"),
  mindmap: outOfScope("mindmap"),
  cynefin: outOfScope("cynefin"),
  block: outOfScope("block"),
  eventmodeling: outOfScope("eventmodeling"),
};
const inScope = (family: string, viewer: Viewer["name"]) => !OUT_OF_SCOPE[kindOf(family)]?.[viewer];

// A diagram drawn in another look: the look joins any front matter config.
function inLook(source: string, look: string): string {
  if (source.startsWith("---\nconfig:\n")) {
    return source.replace("---\nconfig:\n", `---\nconfig:\n  look: ${look}\n`);
  }

  if (source.startsWith("---\n")) {
    return source.replace("---\n", `---\nconfig:\n  look: ${look}\n`);
  }

  return `---\nconfig:\n  look: ${look}\n---\n${source}`;
}

// Every in-scope family fixture, and every translucent one that sets no look
// of its own, drawn in the handDrawn look (SLOP-0047), named after its
// fixture. A translucent entity shows the solid copy of itself that a
// handDrawn entity is drawn over. Text over three stacked translucent pens,
// as the Venn fixture's positioned text over its styled intersection is,
// rarely lies on all three pens' lines at once, so the handDrawn copy leaves
// that text out.
const HAND_DRAWN: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries({ ...DIAGRAMS, ...RESTYLED, ...UNSTYLED, ...TRANSLUCENT })
      .filter(([name, source]) => !(OUT_OF_SCOPE[kindOf(name)] || /^ {2}look:/m.test(source)))
      .map(([name, source]) => [
        `${name} handDrawn`,
        inLook(source.replace('\ntext Mobile,Web "both"', ""), "handDrawn"),
      ]),
  ),
  "erDiagram entity translucent handDrawn": inLook(
    "erDiagram\n  ORDER ||--o{ LINE : contains\n  ORDER {\n    string id\n  }\n  style ORDER fill:#1e3a8acc",
    "handDrawn",
  ),
};
const isHandDrawn = (name: string) => name.endsWith(" handDrawn");

// The families whose shapes the handDrawn look hatches with rough.js. Every
// other family ignores the look and draws no pen.
const HATCHED = new Set([
  "flowchart",
  "classDiagram",
  "stateDiagram",
  "erDiagram",
  "swimlane",
  "agentflow",
  "usecase",
  "kanban",
  "requirement",
  "c4",
  "venn",
  "ishikawa",
]);

// A handDrawn fixture draws pens exactly when its family hatches.
function penned(family: string, paint: { pens: number }): void {
  if (isHandDrawn(family)) {
    assert.equal(paint.pens > 0, HATCHED.has(kindOf(family)), `${family} draws pens: ${paint.pens}`);
  }
}

// Every family fixture, each measured on both hosts. A fixture's family is
// the first word of its name.
const SOURCES: Record<string, string> = {
  ...DIAGRAMS,
  ...RESTYLED,
  ...UNSTYLED,
  ...VARIANTS,
  ...TRANSLUCENT,
  ...AUTHORED,
  ...LANE_PATHS,
  ...HAND_DRAWN,
  ...OVERFLOWING,
  ...EDGE_LABELS,
};

// Diagrams whose text the model bounds rather than places, so it names every
// backdrop the text may reach: a word that overflows its cell across a wide
// outline into the next region, and a layout venn.js may start at random.
// Every pair the browser paints must be one the model names.
const BOUNDED: Record<string, string> = {
  "venn overflow":
    'venn-beta\nset Mobile: 70\nset Web: 65\nunion Mobile,Web: 25\ntext Mobile "Mobileappandtabletcustomersworldwideeverywhere"\nstyle Web stroke:#7c2d12, stroke-width:12',
  "venn random":
    "venn-beta\nset A: 10\nset B: 13\nset C: 16\nset D: 19\nset E: 22\nunion A,B: 3\nunion A,C: 4\nunion B,C: 2\nunion C,D: 5\nunion A,D: 2\nunion D,E: 3\nunion B,E: 1",
  ...OVERFLOWING_BOUNDED,
  ...LANE_PATHS_BOUNDED,
};
const DRAWN: Record<string, string> = { ...SOURCES, ...BOUNDED };

// The connector elements of each family; arrowheads are read from their markers.
const CONNECTORS: Record<string, string> = {
  flowchart: "path.flowchart-link",
  classDiagram: "path.relation",
  stateDiagram: "path.transition",
  erDiagram: "path.relationshipLine",
  swimlane: "path.flowchart-link",
  sequence: "line.messageLine0, line.messageLine1, path.messageLine0, path.messageLine1, line.actor-line",
  requirement: "path.relationshipLine",
  timeline: ".lineWrapper line",
  architecture: "path.edge, polygon.arrow",
  c4: "line[marker-end], path[marker-end]",
  railroad: "path.railroad-line",
  railroadEbnf: "path.railroad-line",
  railroadAbnf: "path.railroad-line",
  railroadPeg: "path.railroad-line",
  treeView: "line.treeView-node-line",
  ishikawa:
    "line.ishikawa-spine, line.ishikawa-branch, line.ishikawa-sub-branch, g.ishikawa-spine > path, g.ishikawa-branch > path, g.ishikawa-sub-branch > path",
  usecase: "path.relationship",
  agentflow: "path.flowchart-link",
};

// Families whose markers draw strokes as well as a filled head: requirement's
// containment marker is a circle crossed by two lines.
const MARKER_STROKES: Record<string, string> = { requirement: "circle, line" };

const MATERIAL_ANCHORS: Record<keyof HostColours, string> = {
  canvas: "--md-default-bg-color",
  text: "--md-mermaid-label-fg-color",
  edge: "--md-mermaid-edge-color",
  nodeFill: "--md-mermaid-node-bg-color",
  accent: "--md-mermaid-node-fg-color",
  clusterFill: "--md-default-fg-color--lightest",
  accentText: "--md-accent-bg-color",
  line: "--md-mermaid-sequence-actor-line-color",
  pageText: "--md-typeset-color",
};

// A palette that gives every anchor its own colour, so a model that read one
// anchor where Material reads another cannot pass by coincidence.
const DISTINCT_PALETTE = `body[data-md-color-scheme] {
  --md-default-bg-color: #fdf6e3;
  --md-mermaid-label-fg-color: #1d4f2a;
  --md-mermaid-edge-color: #8a3b12;
  --md-mermaid-node-bg-color: #0a7d7d26;
  --md-mermaid-node-fg-color: #5b2a86;
  --md-default-fg-color--lightest: #eadfce;
  --md-accent-bg-color: #fefae0;
  --md-mermaid-sequence-actor-line-color: #4a6fa5;
  --md-typeset-color: #3d2b1f;
}`;

interface Painted {
  // Each label and the points across it where its glyph and backdrop are sampled.
  texts: { what: string; points: [number, number][]; crossed: boolean; covers?: PenCover[] | undefined }[];

  // The stroke and arrowhead fill of every connector.
  strokes: string[];
}

let browser: Browser;
let server: Server;
let base: string;

async function serve(request: { url?: string }, response: import("node:http").ServerResponse): Promise<void> {
  try {
    const path = new URL(request.url ?? "/", "http://localhost").pathname;
    let file = resolve(SITE, `.${path.slice(PREFIX.length - 1)}`);

    if ((await stat(file)).isDirectory()) {
      file = join(file, "index.html");
    }

    const types: Record<string, string> = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html" };

    response.setHeader("Content-Type", types[extname(file)] ?? "text/plain");
    response.end(await readFile(file));
  } catch {
    response.writeHead(404).end();
  }
}

before(async () => {
  assert.ok(existsSync(join(SITE, MATERIAL_PAGE, "index.html")), "build the documentation site first with make site");
  server = createServer(serve);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}${PREFIX}`;
  browser = await chromium.launch(executablePath ? { executablePath } : {});
});

after(async () => {
  await browser?.close();
  await new Promise((done) => server?.close(done));
});

// Parsed once per colour: the samples repeat a few dozen colours thousands of
// times, and parsing each with Color.js was most of a magnified case's time.
const memo = <T>(parse: (value: string) => T) => {
  const cache = new Map<string, T>();

  return (value: string): T => {
    let parsed = cache.get(value);

    if (parsed === undefined) {
      parsed = parse(value);
      cache.set(value, parsed);
    }

    return parsed;
  };
};

const hex = memo((value) => new Color(value).to("srgb").toString({ format: "hex", collapse: false }));
const channels = memo((value) => (new Color(value).to("srgb").coords as number[]).map((c) => Math.round(c * 255)));

// A decoded screenshot of the diagram stage, read row by row from Chromium's
// PNG and its per-row filters. Its pixels keep page coordinates: x0 and y0 are
// the device-pixel origin of the clip it was taken with.
interface Shot {
  width: number;
  height: number;
  pixels: Uint8Array;
  size: number;
  x0: number;
  y0: number;

  // The page in device pixels: nothing is painted past it.
  pageWidth: number;
  pageHeight: number;
}

// A page pixel past the page edge, which no screenshot holds.
const offPage = (shot: Shot, x: number, y: number): boolean =>
  x < 0 || y < 0 || x >= shot.pageWidth || y >= shot.pageHeight;

// A page pixel's byte offset in a shot. A sample outside the clip is a
// verifier bug, never a silent black pixel.
function pixelIndex(shot: Shot, x: number, y: number): number {
  const column = x - shot.x0;
  const row = y - shot.y0;

  if (column < 0 || row < 0 || column >= shot.width || row >= shot.height) {
    throw new Error(
      `pixel ${x},${y} lies outside the screenshot clip at ${shot.x0},${shot.y0} ${shot.width}x${shot.height}`,
    );
  }

  return (row * shot.width + column) * shot.size;
}

// The header fields and concatenated image data of a PNG.
function pngChunks(png: Buffer): { width: number; colourType: number; data: Buffer } {
  const chunks: Buffer[] = [];
  let width = 0;
  let colourType = 0;

  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    const type = png.toString("ascii", at + 4, at + 8);
    const data = png.subarray(at + 8, at + 8 + length);

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      colourType = data.readUInt8(9);
    }

    if (type === "IDAT") {
      chunks.push(data);
    }

    at += length + 12;
  }

  return { width, colourType, data: Buffer.concat(chunks) };
}

const paeth = (left: number, up: number, corner: number): number => {
  const p = left + up - corner;
  const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];

  return a <= b && a <= c ? left : b <= c ? up : corner;
};

// The byte a PNG row filter predicts from the left, upper and upper-left bytes.
const predict = (filter: number, left: number, up: number, corner: number): number =>
  [0, left, up, Math.floor((left + up) / 2), paeth(left, up, corner)][filter] ?? 0;

function decodePng(png: Buffer, x0 = 0, y0 = 0, page?: { width: number; height: number }): Shot {
  const { width, colourType, data } = pngChunks(png);

  assert.ok([2, 6].includes(colourType), `unexpected PNG colour type ${colourType}`);

  const size = colourType === 6 ? 4 : 3;
  const stride = width * size;
  const raw = inflateSync(data);
  const rows = raw.length / (stride + 1);
  const pixels = new Uint8Array(rows * stride);
  const byte = (at: number) => pixels[at] ?? 0;

  const unfilter = (row: number) => {
    const filter = raw[row * (stride + 1)] ?? 0;
    const start = row * stride;
    const above = (i: number) => (row ? byte(start - stride + i) : 0);

    for (let i = 0; i < stride; i++) {
      const left = i >= size ? byte(start + i - size) : 0;
      const corner = i >= size ? above(i - size) : 0;

      pixels[start + i] = ((raw[start + row + 1 + i] ?? 0) + predict(filter, left, above(i), corner)) & 255;
    }
  };

  for (let row = 0; row < rows; row++) {
    unfilter(row);
  }

  return {
    width,
    height: rows,
    pixels,
    size,
    x0,
    y0,
    pageWidth: page?.width ?? x0 + width,
    pageHeight: page?.height ?? y0 + rows,
  };
}

const pixelAt = (shot: Shot, x: number, y: number): string => {
  const at = pixelIndex(shot, x, y);

  return `#${[0, 1, 2].map((i) => (shot.pixels[at + i] ?? 0).toString(16).padStart(2, "0")).join("")}`;
};

// A pixel whose eight neighbours share its colour, so it is not an
// antialiased edge of a glyph, line or shape. On a magnified page the
// neighbourhood reaches as far in CSS pixels, a reach in device pixels times
// the scale.
const steady = (shot: Shot, x: number, y: number, reach = 1): string | undefined => {
  const { pixels } = shot;
  const centre = pixelIndex(shot, x, y);
  const same = (at: number) =>
    pixels[at] === pixels[centre] && pixels[at + 1] === pixels[centre + 1] && pixels[at + 2] === pixels[centre + 2];

  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      // A neighbourhood that leaves the page cannot show the pixel is steady.
      if (offPage(shot, x + dx, y + dy) || !same(pixelIndex(shot, x + dx, y + dy))) {
        return;
      }
    }
  }

  return pixelAt(shot, x, y);
};

// Room around the stage for text that overflows its diagram and for the
// widest neighbourhood a magnified sample reads.
const CLIP_MARGIN = 48;

// Screenshots only the diagram stage: a full magnified viewport is 16 times
// the pixels to capture, encode and decode, nearly all of them page margin.
async function shoot(page: Page): Promise<Shot> {
  const clip = await page.evaluate((margin) => {
    const stage = document.getElementById("viewer-stage");

    if (!stage) {
      return null;
    }

    const r = stage.getBoundingClientRect();
    const x = Math.max(0, Math.floor(r.left - margin));
    const y = Math.max(0, Math.floor(r.top - margin));

    return {
      x,
      y,
      width: Math.min(window.innerWidth, Math.ceil(r.right + margin)) - x,
      height: Math.min(window.innerHeight, Math.ceil(r.bottom + margin)) - y,
      scale: window.devicePixelRatio,
      pageWidth: window.innerWidth,
      pageHeight: window.innerHeight,
    };
  }, CLIP_MARGIN);

  if (!clip) {
    return decodePng(await page.screenshot());
  }

  const { scale, pageWidth, pageHeight, ...area } = clip;
  const png = await page.screenshot({ clip: area });

  return decodePng(png, Math.round(area.x * scale), Math.round(area.y * scale), {
    width: Math.round(pageWidth * scale),
    height: Math.round(pageHeight * scale),
  });
}

// A label's own box and the matrix from it to the screen; an HTML label's box
// is already on the screen.
interface LabelGeometry {
  what: string;
  edge: boolean;
  box: { x: number; y: number; width: number; height: number };
  matrix: [number, number, number, number, number, number] | null;
}

type Matrix = NonNullable<LabelGeometry["matrix"]>;

const apply = ([a, b, c, d, e, f]: Matrix, [x, y]: [number, number]): [number, number] => [
  a * x + c * y + e,
  b * x + d * y + f,
];

const invert = ([a, b, c, d, e, f]: Matrix): Matrix => {
  const det = a * d - b * c;

  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
};

// Every label is marked with its text colour for the glyph passes.
function labelGeometry(page: Page, root: string): Promise<LabelGeometry[]> {
  return page.evaluate((rootSelector) => {
    const host = document.querySelector(rootSelector) as HTMLElement;
    const scope = (host.shadowRoot ?? host) as ParentNode;
    const labelled = [...scope.querySelectorAll("svg *")].filter(
      (element) =>
        [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim()) &&
        element.getBoundingClientRect().width > 0 &&
        !element.closest("defs, style"),
    );

    // An HTML label is placed in its foreignObject's user space, where its
    // offsets are measured, so a label in a rotated group, such as a swimlane
    // lane title, is sampled along its text rather than across its screen box.
    const inObject = (element: Element) => {
      const object = element.closest("foreignObject") as SVGForeignObjectElement;
      const m = object.getScreenCTM() as DOMMatrix;
      let x = Number(object.getAttribute("x") ?? 0);
      let y = Number(object.getAttribute("y") ?? 0);

      for (let at = element as Element | null; at && at !== object; at = (at as HTMLElement).offsetParent) {
        x += (at as HTMLElement).offsetLeft;
        y += (at as HTMLElement).offsetTop;
      }

      const { offsetWidth: width, offsetHeight: height } = element as HTMLElement;
      const [left, right] = acrossRun(element, m, [x, x + width]);

      return { box: { x: left, y, width: right - left, height }, matrix: [m.a, m.b, m.c, m.d, m.e, m.f] as Matrix };
    };

    // Text that overflows its box, such as a Venn text's long word, is
    // sampled across its whole run; a rotated label keeps its own box.
    const acrossRun = (element: Element, m: DOMMatrix, [left, right]: number[]): number[] => {
      const range = document.createRange();

      range.selectNodeContents(element);

      const run = range.getBoundingClientRect();
      const [from = left, to = right] = [run.left, run.right].map(
        (side) => new DOMPoint(side, run.top).matrixTransform(m.inverse()).x,
      );

      return m.b || m.c ? [left, right] : [Math.min(left ?? 0, from), Math.max(right ?? 0, to)];
    };

    const inSvg = (element: SVGGraphicsElement) => {
      const m = element.getScreenCTM() as DOMMatrix;
      const { x, y, width, height } = element.getBBox();

      return { box: { x, y, width, height }, matrix: [m.a, m.b, m.c, m.d, m.e, m.f] as Matrix };
    };

    const onScreen = (element: Element) => {
      const { x, y, width, height } = element.getBoundingClientRect();

      return { box: { x, y, width, height }, matrix: null };
    };

    const placed = (element: Element) => {
      if (element instanceof SVGGraphicsElement) {
        return inSvg(element);
      }

      return element.closest("foreignObject") ? inObject(element) : onScreen(element);
    };

    const describe = (element: Element) =>
      `${element.tagName}.${element.getAttribute("class") ?? ""} ${element.textContent?.trim().slice(0, 20)}`;

    return labelled.map((element, index) => {
      element.setAttribute("data-viewer-label", String(index));
      element.setAttribute(
        "data-viewer-colour",
        getComputedStyle(element)[element instanceof SVGElement ? "fill" : "color"],
      );

      return { what: describe(element), edge: Boolean(element.closest(".edgeLabel")), ...placed(element) };
    });
  }, root);
}

// Each connector's stroke width and a point of it every pixel, on the screen.
function connectorPaths(page: Page, root: string): Promise<{ width: number; points: [number, number][] }[]> {
  return page.evaluate((rootSelector) => {
    const host = document.querySelector(rootSelector) as HTMLElement;
    const scope = (host.shadowRoot ?? host) as ParentNode;
    const paths = [...scope.querySelectorAll<SVGGeometryElement>((host.dataset.connectors ?? "") || "none")];

    return paths.map((path) => {
      const matrix = path.getScreenCTM() as DOMMatrix;
      const length = matrix ? Math.ceil(path.getTotalLength()) : 0;

      return {
        width: Number.parseFloat(getComputedStyle(path).strokeWidth),
        points: [...Array(length).keys()].map((at): [number, number] => {
          const point = path.getPointAtLength(at).matrixTransform(matrix);

          return [point.x, point.y];
        }),
      };
    });
  }, root);
}

// Points along a label's own baseline direction every pixel, on five rows
// through its middle, so a rotated label is sampled on its glyphs and a
// backdrop that changes under the label is seen.
// A label over handDrawn pens is sampled on nearly every row, since a
// pixel wholly under every pen that reaches it is sparse where pens overlap,
// and so is a magnified label, on every device pixel it covers.
function along({ box, matrix }: LabelGeometry, dense: boolean, scale = 1): [number, number][] {
  const count = Math.max(2, Math.floor(box.width * scale));
  const rows = dense
    ? [...Array(Math.max(5, Math.ceil(box.height * scale * 0.9))).keys()].map(
        (i, _, all) => 0.05 + (0.9 * i) / (all.length - 1),
      )
    : [0.3, 0.4, 0.5, 0.6, 0.7];

  return rows.flatMap((row) =>
    [...Array(count).keys()].map((i): [number, number] => {
      const local: [number, number] = [box.x + (box.width * (i + 0.5)) / count, box.y + box.height * row];
      const [x, y] = matrix ? apply(matrix, local) : local;

      return [Math.floor(x * scale), Math.floor(y * scale)];
    }),
  );
}

// An edge label's own edge line is never a backdrop (SLOP-0055); any other
// label counts only a line broad enough to be one, such as a gitGraph branch.
function crossed(label: LabelGeometry, paths: { width: number; points: [number, number][] }[]): boolean {
  const { box, matrix } = label;
  const back = matrix ? invert(matrix) : null;
  const inside = (point: [number, number]) => {
    const [x, y] = back ? apply(back, point) : point;

    return x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height;
  };

  return !label.edge && paths.some((path) => path.width >= 4 && path.points.some(inside));
}

async function labelsOf(page: Page, root: string, dense: boolean, scale: number): Promise<Painted["texts"]> {
  const labels = await labelGeometry(page, root);
  const paths = await connectorPaths(page, root);
  const viewport = page.viewportSize() ?? { width: 0, height: 0 };

  // A glyph bound past the page edge has no pixel to read: Chromium paints
  // nothing there, so it is no sample.
  const onPage = ([x, y]: [number, number]) =>
    x >= 0 && y >= 0 && x < viewport.width * scale && y < viewport.height * scale;

  return labels.map((label) => ({
    what: label.what,
    points: along(label, dense || scale > 1, scale).filter(onPage),
    crossed: crossed(label, paths),
  }));
}

// Every connector's stroke and arrowhead fill; then text and connectors are
// hidden, so the pixel under a label is the colour behind it.
function connectorsOf(page: Page, root: string): Promise<string[]> {
  return page.evaluate((rootSelector) => {
    const host = document.querySelector(rootSelector) as HTMLElement;
    const scope = (host.shadowRoot ?? host) as ParentNode;
    const connector = (host.dataset.connectors ?? "") || "none";
    const elements = [...scope.querySelectorAll(connector)];
    const markers = elements
      .flatMap((element) => [element.getAttribute("marker-end"), element.getAttribute("marker-start")])
      .map((value) => (value ?? "").match(/#([^)]+)/)?.[1])
      .filter((id) => id !== undefined);
    const heads = markers
      .map((id) => scope.querySelector(`[id="${id}"] path, [id="${id}"] polygon`))
      .filter((head) => head !== null && getComputedStyle(head).fill !== "none");
    const marked = host.dataset.markerStrokes
      ? markers.flatMap((id) => [...scope.querySelectorAll(`[id="${id}"] :is(${host.dataset.markerStrokes})`)])
      : [];

    // A filled polygon, such as an architecture arrow, paints with its fill.
    const strokes = [
      ...elements.map((element) => getComputedStyle(element)[element.tagName === "polygon" ? "fill" : "stroke"]),
      ...heads.map((head) => getComputedStyle(head as Element).fill),
      ...marked.map((mark) => getComputedStyle(mark).stroke).filter((stroke) => stroke !== "none"),
    ];
    const hide = document.createElement("style");

    hide.id = "viewer-hide";
    hide.textContent =
      "text, tspan { fill: transparent !important; stroke: transparent !important; } foreignObject * { color: transparent !important; text-decoration: none !important; }" +
      `${connector} { stroke: transparent !important; }`;
    scope.prepend(hide);

    return strokes;
  }, root);
}

// The glyph pass paints every label as a thick stroke of its own colour, with
// no fill, so a pixel inside a glyph is the text colour as painted: over its
// backdrop, under anything drawn after it and through any filter. The wide
// pass draws the connectors broad enough to sample where they run under a
// label; the bare pass hides the text again.
function stage(page: Page, root: string, step: "ink" | "glyph" | "bare"): Promise<void> {
  return page.evaluate(
    ({ rootSelector, step }) => {
      const host = document.querySelector(rootSelector) as HTMLElement;
      const scope = (host.shadowRoot ?? host) as ParentNode;

      const propertiesOf = (element: HTMLElement): [string, string][] => {
        const colour = step === "bare" ? "transparent" : (element.getAttribute("data-viewer-colour") ?? "");
        const stroke = step === "glyph" ? colour : "transparent";

        // Wide enough to close every counter and gap of a glyph at its size.
        const width = `${Math.max(6, Number.parseFloat(getComputedStyle(element).fontSize) * 0.9)}px`;

        return element instanceof SVGElement
          ? [
              ["fill", colour],
              ["stroke", stroke],
              ["stroke-width", width],
              ["stroke-linejoin", "round"],
              ["clip-path", "none"],
            ]
          : [
              ["color", colour],
              ["-webkit-text-stroke", `${width} ${stroke}`],
            ];
      };

      for (const element of scope.querySelectorAll<HTMLElement>("[data-viewer-label]")) {
        for (const [property, value] of propertiesOf(element)) {
          element.style.setProperty(property, value, "important");
        }
      }
    },
    { rootSelector: root, step },
  );
}

// Draws the connectors broad enough to sample where they run under a label.
function widen(page: Page, root: string): Promise<void> {
  return page.evaluate((rootSelector) => {
    const host = document.querySelector(rootSelector) as HTMLElement;
    const scope = (host.shadowRoot ?? host) as ParentNode;
    const connector = (host.dataset.connectors ?? "") || "none";
    const hide = scope.querySelector("#viewer-hide") as HTMLStyleElement;

    hide.textContent = (hide.textContent ?? "").replace(
      `${connector} { stroke: transparent !important; }`,
      `${connector} { stroke-width: 12px !important; }`,
    );
  }, root);
}

// Each steady glyph pixel over its steady backdrop, read only where the text
// itself inks the page: where drawing it changes a pixel. Text covered by
// something drawn over it inks nothing, so a reader sees no text there. Inside
// a handDrawn pen's reach the backdrop is read only on a pen pixel, never in a
// hatch gap, and a pen line is too thin to be steady around it.
function pairsOf(
  texts: Painted["texts"],
  shots: { ink: Shot; bare: Shot; glyphs: Shot; behind: Shot },
  note = "",
  scale = 1,
): string[] {
  const { ink, bare, glyphs, behind } = shots;
  const pairs: string[] = [];

  const backdropAt = (x: number, y: number, cover: PenCover) => {
    if (cover === "free") {
      return steady(behind, x, y, scale);
    }

    return cover === "pen" ? pixelAt(behind, x, y) : undefined;
  };

  const pairAt = ([x, y]: [number, number], cover: PenCover) => {
    const glyph = steady(glyphs, x, y, 2);
    const backdrop = backdropAt(x, y, cover);
    const inked = !close(pixelAt(ink, x, y), pixelAt(bare, x, y));

    return inked && glyph && backdrop && !close(glyph, backdrop) ? `${glyph} on ${backdrop}` : undefined;
  };

  for (const text of texts) {
    const covers = text.points.map((_, index) => text.covers?.[index] ?? "free");
    const found = text.points.map((point, index) => pairAt(point, covers[index] ?? "free"));

    for (const [index, pair] of found.entries()) {
      if (pair === undefined) {
        continue;
      }

      pairs.push(pair);
      seen(pair, `${text.what}${note} at ${text.points[index]?.join(",")} (${covers[index]})`);

      if (process.env.VIEWER_DEBUG) {
        console.log(`${pair} <- ${text.what}${note}`);
      }
    }
  }

  return pairs;
}

// The handDrawn look fills a shape with rough.js scribbles: one path of hatch
// lines stroked in the pen's colour, emitted before the shape's outline in the
// same group. Rough.js paths carry no class, which tells them from Mermaid's
// own, and draw every line as a curve. The model measures text over the flat
// colour of each pen (SLOP-0047), composited over what lies behind its shape.
//
// The pen shots hide everything but the pens. The lines shot strokes each pen
// in an opaque mark colour of its own, so a pixel showing a pen's mark is
// wholly covered by that pen's lines. The reach shot widens each marked pen
// until its lines meet, so every pixel a pen covers or leaves as a gap shows
// the mark of the topmost pen there. A pixel no pen reaches is free, and its
// backdrop is read as usual. Otherwise the backdrop is read only on a pen
// pixel, where the lines shot shows the topmost pen's own mark: never in a
// hatch gap, and never on a pen seen through another's gap. A translucent pen
// shows what is beneath it, so then each pen is also shot alone, and a pen
// pixel must be wholly covered by every pen that reaches it, down to the
// first opaque one. A stylesheet rule
// can also fill a hatch path, painting slivers between its lines that the
// model leaves out and that show through a translucent pen; its fills shot
// marks them against the empty shot, and a pixel they touch is not read. In
// the painted shot a pen pixel is the pens as Chromium paints them, after
// every authored, theme and host rule. A pen pixel at the edge of anything
// else drawn over or under the pens is a blend of the two, so it is not read.
type PenCover = "free" | "pen" | "gap";

interface Pen {
  index: number;
  stroke: string;
  mark: string;
  translucent: boolean;
  filled: boolean;
}

type PenStep = { step: "lines" | "reach" | "fills" | "empty" | "unpenned" | "paint"; only?: number };

// Marks are dark, so a pen line that leaves any of a pixel uncovered shows the
// white the pen shots draw behind the pens, and lie off any line through two others, so a blend
// of two marks is never a third.
const penMark = (index: number) =>
  `#00${[index * 8, (index * 97) % 256].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;

const UNPAINTED = /^(none|transparent|rgba\(.*, 0\))$/;

// Finds the diagram's pens, marks each with its index, restores the inline
// style Mermaid wrote on it, and hides everything else when asked. Returns
// each pen's painted stroke, fill and opacity.
function resetPens(
  page: Page,
  root: string,
  hidden: boolean,
): Promise<{ stroke: string; fill: string; alpha: number }[]> {
  return page.evaluate(
    ({ rootSelector, hidden }) => {
      const host = document.querySelector(rootSelector) as HTMLElement;
      const scope = (host.shadowRoot ?? host) as ParentNode;
      const rough = "path[stroke-width]:not([class])";

      // A styled Venn intersection is cross-hatched with no outline after it.
      const pens = [...scope.querySelectorAll<SVGPathElement>(`svg g > ${rough}[fill="none"]`)].filter(
        (path) =>
          (path.nextElementSibling?.matches(rough) || path.matches(".venn-intersection > g > path")) &&
          !path.closest("defs, marker") &&
          (path.getAttribute("d") ?? "").includes("C"),
      );
      const hide = document.createElement("style");

      scope.querySelector("#viewer-pens")?.remove();
      hide.id = "viewer-pens";
      hide.textContent = hidden
        ? "svg { background: #ffffff !important; } svg * { visibility: hidden !important; }"
        : "";
      scope.prepend(hide);

      return pens.map((pen, index) => {
        pen.dataset.viewerPen = String(index);
        pen.dataset.viewerStyle ??= pen.getAttribute("style") ?? "";
        pen.setAttribute("style", pen.dataset.viewerStyle);

        const style = getComputedStyle(pen);

        return { stroke: style.stroke, fill: style.fill, alpha: Number(style.strokeOpacity) * Number(style.opacity) };
      });
    },
    { rootSelector: root, hidden },
  );
}

// Sets each pen's properties, by index, as important inline styles.
function stylePens(page: Page, root: string, styles: Record<string, string>[]): Promise<void> {
  return page.evaluate(
    ({ rootSelector, styles }) => {
      const host = document.querySelector(rootSelector) as HTMLElement;
      const scope = (host.shadowRoot ?? host) as ParentNode;

      for (const pen of scope.querySelectorAll<SVGPathElement>("[data-viewer-pen]")) {
        for (const [property, value] of Object.entries(styles[Number(pen.dataset.viewerPen)] ?? {})) {
          pen.style.setProperty(property, value, "important");
        }
      }
    },
    { rootSelector: root, styles },
  );
}

// What a pen is drawn with in a step: marked and alone in the lines, reach
// and fills shots, hidden in the empty and unpenned shots.
function penStyle(pen: Pen, { step, only }: PenStep): Record<string, string> {
  if (step === "paint" || step === "empty" || (only !== undefined && only !== pen.index)) {
    return {};
  }

  if (step === "unpenned") {
    return { visibility: "hidden" };
  }

  const marked = { "stroke-opacity": "1", opacity: "1", "stroke-dasharray": "none", visibility: "visible" };

  return {
    ...marked,
    ...{
      lines: { stroke: pen.mark, fill: "none" },
      reach: { stroke: pen.mark, fill: "none", "stroke-width": "12px" },
      fills: { stroke: "none", fill: pen.filled ? pen.mark : "none" },
    }[step],
  };
}

// Stages the diagram's pens for a step and returns every pen that paints; a
// pen whose stroke paints nothing is left alone.
async function stagePens(page: Page, root: string, step: PenStep): Promise<Pen[]> {
  const painted = await resetPens(page, root, !["paint", "unpenned"].includes(step.step));
  const pens = painted.map((pen, index) => ({
    index,
    stroke: pen.stroke,
    mark: penMark(index),
    translucent: pen.alpha < 1 || /^rgba\(.*, 0?\.\d+\)$/.test(pen.stroke),
    filled: pen.fill !== "none",
  }));
  const shown = pens.filter((pen) => !UNPAINTED.test(pen.stroke));

  await stylePens(
    page,
    root,
    pens.map((pen) => (shown.includes(pen) ? penStyle(pen, step) : {})),
  );

  return shown;
}

// How each sampled point of each label lies under the diagram's pens, staged
// with its text and connectors hidden, and the stroke of every pen; the pens
// are left as painted.
async function penCovers(
  page: Page,
  root: string,
  texts: Painted["texts"],
  behind: Shot,
): Promise<{ covers: PenCover[][]; pens: string[] }> {
  const shot = async (step: PenStep) => {
    await stagePens(page, root, step);

    return shoot(page);
  };

  const pens = await stagePens(page, root, { step: "paint" });

  assert.ok(pens.length <= 32, "every pen has a mark of its own");

  if (!pens.length) {
    return { covers: texts.map((text) => text.points.map(() => "free")), pens: [] };
  }

  const lines = await shot({ step: "lines" });
  const reach = await shot({ step: "reach" });
  const empty = await shot({ step: "empty" });
  const unpenned = await shot({ step: "unpenned" });
  const alone: { pen: Pen; lines: Shot; reach: Shot; fills: Shot | undefined }[] = [];

  if (pens.some((pen) => pen.translucent)) {
    for (const pen of pens) {
      const only = pen.index;

      alone.push({
        pen,
        lines: await shot({ step: "lines", only }),
        reach: await shot({ step: "reach", only }),
        fills: pen.translucent && pen.filled ? await shot({ step: "fills", only }) : undefined,
      });
    }
  }

  await stagePens(page, root, { step: "paint" });

  const marks = new Set(pens.map((pen) => pen.mark));

  // Every pen that reaches the pixel, from the topmost down to the first
  // opaque one, which hides the rest, wholly covers it.
  const seenThrough = (x: number, y: number) => {
    const reaching = alone.filter(({ pen, reach: around }) => pixelAt(around, x, y) === pen.mark).reverse();
    const shown = reaching.findIndex(({ pen }) => !pen.translucent);

    return reaching
      .slice(0, shown < 0 ? undefined : shown + 1)
      .every(
        ({ pen, lines: own, fills }) =>
          pixelAt(own, x, y) === pen.mark && (!fills || pixelAt(fills, x, y) === pixelAt(empty, x, y)),
      );
  };

  const under = (x: number, y: number, top: string) => pixelAt(lines, x, y) === top && seenThrough(x, y);

  // Chromium can leave a faint seam inside a pen line where its strokes
  // overlap, so a pen pixel must also be painted as its eight neighbours
  // under the same pens are, and have at least one.
  const even = (x: number, y: number, top: string) => {
    const near = [-1, 0, 1]
      .flatMap((dy) => [-1, 0, 1].map((dx) => [x + dx, y + dy]))
      .filter(([nx, ny]) => nx !== x || ny !== y)
      .filter(([nx = 0, ny = 0]) => pixelAt(reach, nx, ny) === top && under(nx, ny, top));

    return near.length > 0 && near.every(([nx = 0, ny = 0]) => pixelAt(behind, nx, ny) === pixelAt(behind, x, y));
  };

  const cover = ([x, y]: [number, number]): PenCover => {
    const top = pixelAt(reach, x, y);

    if (!marks.has(top)) {
      return "free";
    }

    // Away from the edge of anything else drawn with the pens, such as an
    // edge label's box.
    const whole = under(x, y, top) && steady(unpenned, x, y) !== undefined && even(x, y, top);

    return whole ? "pen" : "gap";
  };

  return { covers: texts.map((text) => text.points.map(cover)), pens: pens.map((pen) => pen.stroke) };
}

// Records how each label's sampled points lie under the pens, and returns
// each pen's stroke.
async function coverPens(page: Page, root: string, texts: Painted["texts"], behind: Shot): Promise<string[]> {
  const { covers, pens } = await penCovers(page, root, texts, behind);

  for (const [index, text] of texts.entries()) {
    text.covers = covers[index];
  }

  return pens;
}

// Where each painted pair was first read in the latest paint, so a failure
// names the pixel behind an unmodelled pair.
const SEEN = new Map<string, string>();

const seen = (pair: string, where: string): void => {
  if (!SEEN.has(pair)) {
    SEEN.set(pair, where);
  }
};

// Reads every label and connector of the diagram staged under the root.
async function paintOf(page: Page, root: string, handDrawn: boolean, scale: number): Promise<Paint> {
  SEEN.clear();

  const texts = await labelsOf(page, root, handDrawn, scale);
  const strokes = await connectorsOf(page, root);

  // A class's !important text rule outranks the hiding stylesheet, so each
  // label is also hidden inline.
  await stage(page, root, "bare");

  const bare = await shoot(page);
  const painted = handDrawn ? await coverPens(page, root, texts, bare) : [];

  if (process.env.VIEWER_DEBUG) {
    console.log(painted.map((pen) => `PEN ${pen}`).join("\n"));
  }

  await stage(page, root, "ink");

  const ink = await shoot(page);

  await stage(page, root, "glyph");

  const pairs = pairsOf(texts, { ink, bare, glyphs: await shoot(page), behind: bare }, "", scale);
  const crossed = texts.filter((text) => text.crossed);

  if (crossed.length) {
    await widen(page, root);

    const glyphs = await shoot(page);

    await stage(page, root, "bare");

    const behind = await shoot(page);

    // The widened connectors are drawn with the pens now, so the pens' cover
    // is read again with them.
    if (handDrawn) {
      await coverPens(page, root, crossed, behind);
    }

    pairs.push(...pairsOf(crossed, { ink, bare, glyphs, behind }, " over a connector", scale));
  }

  return { pairs: [...new Set(pairs)].sort(), strokes: [...new Set(strokes.map(hex))].sort(), pens: painted.length };
}

interface Paint {
  pairs: string[];
  strokes: string[];

  // The handDrawn pens drawn, counted only for a handDrawn fixture.
  pens: number;
}

// Browsers quantise colours to 8-bit channels, and Chromium on Linux rounds
// translucent fills composited over the page up to two units from macOS, so
// colours match within two units.
const close = (a: string, b: string) =>
  channels(a).every((value, index) => Math.abs(value - (channels(b)[index] ?? 0)) <= 2);
const closePair = (a: string, b: string) => {
  const [af = "", , ab = ""] = a.split(" ");
  const [bf = "", , bb = ""] = b.split(" ");

  return close(af, bf) && close(ab, bb);
};

// Every colour the model names is painted, and every painted colour is one
// the model names.
function sameSet(model: string[], browserSet: string[], same: (a: string, b: string) => boolean, label: string): void {
  const unnamed = browserSet.filter((painted) => !model.some((colour) => same(colour, painted)));
  const where = unnamed.map((painted) => `\n  ${painted} first seen in ${SEEN.get(painted) ?? "a connector"}`).join("");
  const both = `${label}\n  model:   ${model.join(", ")}\n  browser: ${browserSet.join(", ")}${where}`;

  assert.ok(
    model.every((colour) => browserSet.some((painted) => same(colour, painted))),
    both,
  );
  assert.ok(
    browserSet.every((painted) => model.some((colour) => same(colour, painted))),
    both,
  );
}

// Every painted colour is one the model names, though the model may name more.
function named(model: string[], browserSet: string[], same: (a: string, b: string) => boolean, label: string): void {
  assert.ok(
    browserSet.every((painted) => model.some((colour) => same(colour, painted))),
    `${label}\n  model:   ${model.join(", ")}\n  browser: ${browserSet.join(", ")}`,
  );
}

async function modelled(source: string, viewer: Viewer, theme: Theme) {
  const stats = await extractStats(source);
  const analysis = await analyzeSurfaces(source, stats, viewer);

  // The only gap allowed is a family whose connectors are not modelled, such
  // as gitGraph, which every viewer shares; text is always fully modelled,
  // and Material adds no gap of its own.
  const shared = (await analyzeSurfaces(source, stats, { name: "github", canvas: GITHUB_CANVAS })).unsupported;

  assert.ok(
    shared.every((gap) => gap.scope === "connector"),
    "the diagram's text is fully modelled",
  );
  assert.deepEqual(analysis.unsupported, shared, "the viewer adds no unmodelled styling");

  const ofTheme = analysis.surfaces.filter((surface) => surface.theme === theme);

  // The browser's glyph pixel is the text colour composited over its backdrop.
  const pairOf = (surface: (typeof ofTheme)[number]) =>
    `${hex(compositeOver(surface.foreground, surface.background))} on ${hex(surface.background)}`;
  const labels = ofTheme.filter((surface) => surface.kind !== "connector");

  // Text painted in its own backdrop's colour inks no pixel the browser can
  // sample, so the model's 1:1 pair has nothing to match.
  const pairs = new Set(
    labels.map(pairOf).filter((pair) => {
      const [glyph = "", , backdrop = ""] = pair.split(" ");

      return !close(glyph, backdrop);
    }),
  );
  const strokes = ofTheme.filter((surface) => surface.kind === "connector").map((surface) => hex(surface.foreground));

  return {
    pairs: [...pairs].sort(),
    strokes: [...new Set(strokes)].sort(),
  };
}

// Material renders into a closed shadow root; opening it lets the test read
// the same nodes. The site supplies the pinned Mermaid itself, so a request
// for Material's CDN Mermaid is refused rather than served.
async function materialPage(palette?: string, scale = 1): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: scale });

  await page.route("https://unpkg.com/**", (route) => route.abort());
  await page.addInitScript(() => {
    const attach = Element.prototype.attachShadow;

    Element.prototype.attachShadow = function open(init: ShadowRootInit) {
      return attach.call(this, { ...init, mode: "open" });
    };
  });
  await page.goto(`${base}${MATERIAL_PAGE}`);
  await page.waitForFunction(() => document.querySelector("div.mermaid")?.shadowRoot?.querySelector("svg"));

  if (palette) {
    await page.addStyleTag({ content: palette });
  }

  return page;
}

// The host anchors, read from the page's computed custom properties.
async function materialHost(page: Page): Promise<Record<Theme, HostColours>> {
  const read = async (theme: Theme): Promise<HostColours> => {
    const values = await page.evaluate(
      ({ scheme, names }) => {
        document.body.dataset.mdColorScheme = scheme;

        const style = getComputedStyle(document.querySelector("article") as HTMLElement);

        return Object.fromEntries(names.map(([key, name]) => [key, style.getPropertyValue(name).trim()]));
      },
      { scheme: SCHEMES[theme], names: Object.entries(MATERIAL_ANCHORS) },
    );

    return values as unknown as HostColours;
  };

  return { light: await read("light"), dark: await read("dark") };
}

// Draws the diagram as Material does: Material's initialised Mermaid renders
// it into a shadow root inside the article, under the palette for the mode.
async function materialDraw(page: Page, family: string, theme: Theme, source = DRAWN[family] ?? ""): Promise<void> {
  await page.evaluate(
    async ({ source, scheme, connectors, markerStrokes, family }) => {
      document.body.dataset.mdColorScheme = scheme;
      document.getElementById("viewer-stage")?.remove();

      const host = document.createElement("div");
      const runtime = (globalThis as unknown as { mermaid: { render(i: string, s: string): Promise<{ svg: string }> } })
        .mermaid;
      const { svg } = await runtime.render(`v${Math.random().toString(36).slice(2)}`, source);

      host.id = "viewer-stage";
      host.className = "mermaid";
      host.dataset.connectors = connectors;
      host.dataset.family = family;
      host.dataset.markerStrokes = markerStrokes;
      host.style.cssText =
        "position: fixed; inset: 0 auto auto 0; z-index: 10; width: 1400px; background: var(--md-default-bg-color)";
      (document.querySelector("article") as HTMLElement).append(host);
      host.attachShadow({ mode: "open" }).innerHTML = svg;
    },
    {
      source,
      scheme: SCHEMES[theme],
      connectors: CONNECTORS[kindOf(family)] ?? "",
      markerStrokes: MARKER_STROKES[kindOf(family)] ?? "",
      family,
    },
  );
}

async function materialPaint(page: Page, family: string, theme: Theme) {
  await materialDraw(page, family, theme);

  return paintOf(page, "#viewer-stage", isHandDrawn(family), scaleOf(family));
}

// Draws the diagram as GitHub's viewer does, with its theme choice and the
// stylesheet rules that reach the diagram.
async function githubDraw(page: Page, family: string, theme: Theme, source = DRAWN[family] ?? ""): Promise<void> {
  await page.evaluate(
    async ({ source, mode, connectors, markerStrokes, family }) => {
      document.documentElement.dataset.colorMode = mode;

      const runtime = (
        globalThis as unknown as {
          mermaid: { initialize(c: object): void; render(i: string, s: string): Promise<{ svg: string }> };
        }
      ).mermaid;

      runtime.initialize({
        startOnLoad: false,
        securityLevel: "antiscript",
        flowchart: { diagramPadding: 48 },
        sequence: { diagramMarginY: 40 },
        theme: mode === "dark" ? "dark" : "default",
      });

      const { svg } = await runtime.render(`v${Math.random().toString(36).slice(2)}`, source);
      const host = document.getElementById("viewer-stage") as HTMLElement;

      host.dataset.connectors = connectors;
      host.dataset.family = family;
      host.dataset.markerStrokes = markerStrokes;
      host.innerHTML = svg;
    },
    {
      source,
      mode: theme,
      connectors: CONNECTORS[kindOf(family)] ?? "",
      markerStrokes: MARKER_STROKES[kindOf(family)] ?? "",
      family,
    },
  );
}

async function githubPaint(page: Page, family: string, theme: Theme) {
  await githubDraw(page, family, theme);

  return paintOf(page, "#viewer-stage", isHandDrawn(family), scaleOf(family));
}

async function githubPage(scale = 1): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: scale });

  await page.setContent(
    '<!doctype html><html data-color-mode="light" data-light-theme="light" data-dark-theme="dark"><body><div id="viewer-stage" class="mermaid"></div></body></html>',
  );
  await page.addStyleTag({ path: GITHUB_CSS });
  await page.addScriptTag({ path: MERMAID });

  return page;
}

async function materialMatches(family: string, palette: string | undefined, compare = sameSet): Promise<void> {
  const page = await materialPage(palette, scaleOf(family));
  const host = await materialHost(page);
  const viewer: Viewer = {
    name: "mkdocs-material",
    canvas: { light: host.light.canvas, dark: host.dark.canvas },
    host,
  };

  for (const theme of ["light", "dark"] as const) {
    const model = await modelled(DRAWN[family] ?? "", viewer, theme);
    const browserPaint = await materialPaint(page, family, theme);

    penned(family, browserPaint);

    compare(model.pairs, browserPaint.pairs, closePair, `${family} ${theme} labels`);
    compare(model.strokes, browserPaint.strokes, close, `${family} ${theme} connectors`);
  }

  await page.close();
}

// Every painted fill and stroke, and the colour of every HTML text run, in
// document order.
async function everyPaint(page: Page, source: string, material: boolean): Promise<string[]> {
  return page.evaluate(
    async ({ source, material }) => {
      document.body.dataset.mdColorScheme = "default";
      document.getElementById("viewer-stage")?.remove();

      const host = document.createElement("div");
      const runtime = (globalThis as unknown as { mermaid: { render(i: string, s: string): Promise<{ svg: string }> } })
        .mermaid;
      const { svg } = await runtime.render(`u${Math.random().toString(36).slice(2)}`, source);
      const scope = material ? host.attachShadow({ mode: "open" }) : host;

      host.id = "viewer-stage";
      host.className = "mermaid";
      (document.querySelector("article") ?? document.body).append(host);
      scope.innerHTML = svg;

      // Containers and definitions paint nothing themselves; their children are compared.
      const UNPAINTED = /^(g|defs|marker|symbol|switch|foreignObject|title|desc|clipPath|mask|filter|fe\w+)$/;

      return [...scope.querySelectorAll("svg *")]
        .filter((element) => !(element.closest("style") || UNPAINTED.test(element.tagName)))
        .map((element) => {
          const style = getComputedStyle(element);
          const text = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim());

          return element instanceof SVGElement
            ? `${element.tagName} fill ${style.fill} stroke ${style.stroke} opacity ${style.opacity}`
            : `${element.tagName} color ${text ? style.color : "-"} background ${style.backgroundColor}`;
        });
    },
    { source, material },
  );
}

async function plainPage(): Promise<Page> {
  const page = await browser.newPage();

  await page.setContent("<!doctype html><body></body>");
  await page.addScriptTag({ path: MERMAID });
  await page.evaluate(() =>
    (globalThis as unknown as { mermaid: { initialize(c: object): void } }).mermaid.initialize({
      startOnLoad: false,
      sequence: { actorFontSize: "16px", messageFontSize: "16px", noteFontSize: "16px" },
    }),
  );

  return page;
}

test("Material leaves the unstyled families in Mermaid's default theme", async () => {
  const material = await materialPage(DISTINCT_PALETTE);
  const plain = await plainPage();

  for (const [family, source] of Object.entries(UNSTYLED)) {
    assert.deepEqual(await everyPaint(material, source, true), await everyPaint(plain, source, false), family);
  }

  await material.close();
  await plain.close();
});

test("a diagram's own themeCSS replaces Material's, so its paint keeps Mermaid's default theme", async () => {
  const material = await materialPage(DISTINCT_PALETTE);
  const plain = await plainPage();

  for (const [family, source] of Object.entries(OWN_THEME_CSS)) {
    assert.deepEqual(await everyPaint(material, source, true), await everyPaint(plain, source, false), family);
  }

  await material.close();
  await plain.close();
});

// The anchors a comparison records are the built site's computed colours.
test("mkdocs-material comparisons record the site's computed anchors", async () => {
  const page = await materialPage();
  const host = await materialHost(page);
  const recorded = Object.entries(await viewerProfiles(ROOT)).filter(
    ([, options]) => options.viewer === "mkdocs-material",
  );
  const normal = (colours: Readonly<Record<string, string>>) =>
    Object.fromEntries(Object.entries(colours).map(([key, value]) => [key, hex(value)]));

  assert.ok(recorded.length > 0);

  for (const [name, options] of recorded) {
    for (const theme of ["light", "dark"] as const) {
      assert.deepEqual(normal(options.host?.[theme] ?? {}), normal({ ...host[theme] }), `${name} ${theme}`);
    }
  }

  await page.close();
});

test("out-of-scope diagrams are reported as unauditable on every viewer they reach", async () => {
  const page = await materialPage();
  const host = await materialHost(page);
  const viewers: Viewer[] = [
    { name: "github", canvas: GITHUB_CANVAS },
    { name: "mkdocs-material", canvas: { light: host.light.canvas, dark: host.dark.canvas }, host },
  ];

  await page.close();

  for (const [family, reasons] of Object.entries(OUT_OF_SCOPE)) {
    const source = SOURCES[family] ?? "";
    const stats = await extractStats(source);

    for (const viewer of viewers) {
      const reason = reasons[viewer.name];
      const analysis = await analyzeSurfaces(source, stats, viewer);

      if (reason) {
        assert.deepEqual(
          analysis.unsupported.map((gap) => gap.reason),
          [reason],
          `${family} on ${viewer.name}`,
        );
      }
    }
  }
});

for (const family of Object.keys(SOURCES).filter((name) => inScope(name, "mkdocs-material"))) {
  for (const [palette, css] of [
    ["the site's palettes", undefined],
    ["distinct anchors", DISTINCT_PALETTE],
  ] as const) {
    test(`mkdocs-material ${family} paint matches the model with ${palette}`, async () => {
      await materialMatches(family, css);
    });
  }
}

async function githubMatches(family: string, compare = sameSet): Promise<void> {
  const page = await githubPage(scaleOf(family));

  for (const theme of ["light", "dark"] as const) {
    const model = await modelled(DRAWN[family] ?? "", { name: "github", canvas: GITHUB_CANVAS }, theme);
    const browserPaint = await githubPaint(page, family, theme);

    penned(family, browserPaint);

    compare(model.pairs, browserPaint.pairs, closePair, `${family} ${theme} labels`);
    compare(model.strokes, browserPaint.strokes, close, `${family} ${theme} connectors`);
  }

  await page.close();
}

for (const family of Object.keys(SOURCES).filter((name) => inScope(name, "github"))) {
  test(`github ${family} paint matches the model in both modes`, async () => {
    await githubMatches(family);
  });
}

for (const family of Object.keys(BOUNDED)) {
  test(`mkdocs-material ${family} paint is named by the model`, async () => {
    await materialMatches(family, undefined, named);
    await materialMatches(family, DISTINCT_PALETTE, named);
  });
  test(`github ${family} paint is named by the model in both modes`, async () => {
    await githubMatches(family, named);
  });
}

// Sankey labels lie under Ribbons that multiply-blend or blend normally, run
// a gradient along their length and cross one another, so the paint behind a
// label changes from pixel to pixel. Each glyph pixel a label inks is compared
// with the model's paint at that point: the glyph and the backdrop it is read
// against, both within two units a channel. A gradient is dithered, so a
// pixel counts as settled when its neighbours all lie within that tolerance.
const RECIPE_CSS = '  themeCSS: ".link { mix-blend-mode: normal !important; stroke-opacity: 0.16; }"\n';
const sankeyConfigured = (config: string, flows: string) => `---\nconfig:\n${config}---\nsankey-beta\n\n${flows}`;
const ORDER_FLOWS =
  "Placed,Paid,60\nPlaced,Declined,12\nPaid,Shipped,50\nPaid,Refunded,10\nDeclined,Retried,8\nRetried,Shipped,8";

const SANKEY: Record<string, string> = {
  "sankey native": `sankey-beta\n\n${ORDER_FLOWS}`,
  "sankey outlined": sankeyConfigured("  sankey:\n    labelStyle: outlined\n    linkColor: source\n", ORDER_FLOWS),
  "sankey recipe": sankeyConfigured(
    `${RECIPE_CSS}  sankey:\n    nodeColors: { Placed: "#1d4ed8cc", Shipped: "#047857" }\n`,
    ORDER_FLOWS,
  ),
  "sankey literal": sankeyConfigured(
    '  sankey:\n    showValues: false\n    linkColor: "#7c3aed99"\n    nodeColors: { Paid: "#b91c1c80" }\n',
    ORDER_FLOWS,
  ),
  "sankey target": sankeyConfigured(
    "  sankey:\n    linkColor: target\n    nodeAlignment: left\n",
    "Placed,Paid,30\nPlaced,Kept,1\nPlaced,Lost,1\nPlaced,Late,1\nPlaced,Held,1\nPlaced,Gone,1\nPaid,Shipped,0",
  ),
  "sankey unknown gradient stop": sankeyConfigured('  sankey:\n    nodeColors: { Paid: "nonsense" }\n', ORDER_FLOWS),
  "sankey unknown stroke": sankeyConfigured(
    '  sankey:\n    linkColor: source\n    nodeColors: { Placed: "nonsense", Refunded: "#0e7490" }\n',
    ORDER_FLOWS,
  ),
  "sankey over nodes": "sankey-beta\n\nRegionalwarehousedispatchandconsolidationcentre,Hub,10\nHub,Door,10",
};

// The model's scene for one mode, built as the analysis builds it.
async function sankeyModel(source: string, viewer: Viewer, theme: Theme): Promise<SankeyScene> {
  const mermaid = await getMermaidCore();
  const config = (await mermaid.parse(source)).config as MermaidConfig;
  const diagram = await diagramFromText(mermaid, source);
  const { themes, modes, defaults } = resolveThemes(mermaid, config, "sankey", modeConfigs(viewer));

  return sankeyScene({
    kind: "sankey",
    db: diagram.db,
    vars: themes[theme],
    defaults,
    config,
    source: diagram.text,
    page: viewer.canvas[theme],
    appearance: modes[theme],
    host: viewer.name === "mkdocs-material" && !config.themeCSS ? viewer.host[theme] : undefined,
  });
}

// A pixel whose neighbours all lie within the tolerance of it.
// Bytes are compared directly, as close does with parsed colours, since this
// runs for every pixel a Sankey label inks.
const nearBytes = (a: Shot, b: Shot, [x, y]: [number, number], [u, v]: [number, number]) => {
  const at = pixelIndex(a, x, y);
  const to = pixelIndex(b, u, v);

  return [0, 1, 2].every((i) => Math.abs((a.pixels[at + i] ?? 0) - (b.pixels[to + i] ?? 0)) <= 2);
};

const settled = (shot: Shot, x: number, y: number, reach: number): string | undefined => {
  const offsets = [...Array(reach * 2 + 1).keys()].map((i) => i - reach);
  const steadyHere = offsets.every((dx) =>
    offsets.every((dy) => !offPage(shot, x + dx, y + dy) && nearBytes(shot, shot, [x + dx, y + dy], [x, y])),
  );

  return steadyHere ? pixelAt(shot, x, y) : undefined;
};

// The diagram's matrix from user space to the screen, and each outlined
// label's outline colour.
function sankeyStage(page: Page, root: string): Promise<Matrix> {
  return page.evaluate((rootSelector) => {
    const host = document.querySelector(rootSelector) as HTMLElement;
    const scope = (host.shadowRoot ?? host) as ParentNode;
    const m = (scope.querySelector("svg") as SVGSVGElement).getScreenCTM() as DOMMatrix;

    for (const outline of scope.querySelectorAll(".sankey-label-bg")) {
      outline.setAttribute("data-viewer-outline", getComputedStyle(outline).stroke);
    }

    return [m.a, m.b, m.c, m.d, m.e, m.f] as Matrix;
  }, root);
}

// An outlined label's backdrop is its outline: each outline text is painted
// as a thick stroke of the outline colour, with the label text hidden.
function outlineBackdrop(page: Page, root: string): Promise<void> {
  return page.evaluate((rootSelector) => {
    const host = document.querySelector(rootSelector) as HTMLElement;
    const scope = (host.shadowRoot ?? host) as ParentNode;

    for (const outline of scope.querySelectorAll<SVGTextElement>("[data-viewer-outline]")) {
      const colour = outline.getAttribute("data-viewer-outline") ?? "";
      const width = `${Number.parseFloat(getComputedStyle(outline).fontSize) * 0.9}px`;

      for (const [property, value] of [
        ["fill", colour],
        ["stroke", colour],
        ["stroke-width", width],
      ]) {
        outline.style.setProperty(property as string, value as string, "important");
      }
    }
  }, root);
}

interface SankeyShots {
  ink: Shot;
  bare: Shot;
  glyphs: Shot;
  behind: Shot;
}

async function sankeyShots(page: Page, root: string): Promise<SankeyShots> {
  await connectorsOf(page, root);

  const bare = await shoot(page);

  await stage(page, root, "ink");

  const ink = await shoot(page);

  await stage(page, root, "glyph");

  const glyphs = await shoot(page);

  await stage(page, root, "bare");
  await outlineBackdrop(page, root);

  return { ink, bare, glyphs, behind: await shoot(page) };
}

interface SankeyComparison {
  compared: number;
  ribbons: number;
  mismatches: string[];

  // The model's pair at each compared pixel, by label, each equal to the browser's.
  painted: Map<string, string[]>;
}

// The glyph and backdrop the browser paints at a pixel the label inks, when both are settled.
function sankeyPixel(shots: SankeyShots, x: number, y: number): string | undefined {
  const glyph = settled(shots.glyphs, x, y, 2);
  const backdrop = settled(shots.behind, x, y, 1);
  const inked = !nearBytes(shots.ink, shots.bare, [x, y], [x, y]);

  return inked && glyph && backdrop ? `${glyph} on ${backdrop}` : undefined;
}

// The model's label for a drawn one, whose description keeps the first twenty
// characters of its text.
function sankeyLabel(scene: SankeyScene, label: LabelGeometry): SceneLabel {
  const prefix = label.what.split(/\s+/)[1] ?? "";
  const modelled = scene.labels.find((item) => item.id.startsWith(prefix));

  assert.ok(modelled, `${label.what} is a modelled label`);

  return modelled;
}

// Every settled glyph pixel a label inks, against the model at its centre.
function compareSankey(
  scene: SankeyScene,
  labels: LabelGeometry[],
  matrix: Matrix,
  shots: SankeyShots,
): SankeyComparison {
  const back = invert(matrix);
  const result: SankeyComparison = { compared: 0, ribbons: 0, mismatches: [], painted: new Map() };

  for (const label of labels.filter((item) => !item.what.includes("sankey-label-bg"))) {
    const modelled = sankeyLabel(scene, label);
    const { id } = modelled;

    for (const [x, y] of along(label, false)) {
      const pair = sankeyPixel(shots, x, y);

      if (!pair) {
        continue;
      }

      const [ux, uy] = apply(back, [x + 0.5, y + 0.5]);
      const model = paintAt(scene, modelled, ux, uy);

      result.compared++;
      result.ribbons = Math.max(result.ribbons, model.under.length);
      result.painted.set(id, [...(result.painted.get(id) ?? []), `${model.glyph} on ${model.backdrop}`]);

      if (!closePair(`${model.glyph} on ${model.backdrop}`, pair)) {
        result.mismatches.push(`${id} at ${x},${y}: model ${model.glyph} on ${model.backdrop}, browser ${pair}`);
      }
    }
  }

  return result;
}

async function sankeyMatches(page: Page, family: string, viewer: Viewer, theme: Theme): Promise<void> {
  const source = SANKEY[family] ?? "";
  const scene = await sankeyModel(source, viewer, theme);
  const labels = await labelGeometry(page, "#viewer-stage");
  const matrix = await sankeyStage(page, "#viewer-stage");
  const comparison = compareSankey(scene, labels, matrix, await sankeyShots(page, "#viewer-stage"));
  const what = `${family} on ${viewer.name} ${theme}`;

  assert.deepEqual(comparison.mismatches.slice(0, 20), [], what);
  assert.ok(comparison.compared >= 100, `${what} compares ${comparison.compared} glyph pixels`);
  assert.ok(comparison.ribbons >= 1, `${what} reads a label under a Ribbon`);
  await sankeyReported(source, viewer, theme, comparison.painted);
}

// The analysis reports each label's worst pair over a box around it, so no
// pair at a pixel the label inks, which equals the browser's paint, reads worse.
async function sankeyReported(source: string, viewer: Viewer, theme: Theme, painted: Map<string, string[]>) {
  const analysis = await analyzeSurfaces(source, await extractStats(source), viewer);

  assert.deepEqual(analysis.unsupported, [], "every Sankey case is modelled");

  for (const [id, pairs] of painted) {
    const surface = analysis.surfaces.find((item) => item.theme === theme && item.name.split(" ")[0] === id);
    const ratio = (pair: string) => wcagRatio(pair.split(" ")[0] ?? "", pair.split(" ")[2] ?? "");

    assert.ok(surface, id);
    assert.ok(
      wcagRatio(surface.foreground, surface.background) <= Math.min(...pairs.map(ratio)),
      `${id} ${theme}: reported ${surface.foreground} on ${surface.background}, painted ${pairs.reduce((worst, pair) => (ratio(pair) < ratio(worst) ? pair : worst))}`,
    );
  }
}

for (const family of Object.keys(SANKEY)) {
  test(`github ${family} paint matches the model at every glyph pixel in both modes`, async () => {
    const page = await githubPage();

    for (const theme of ["light", "dark"] as const) {
      await githubDraw(page, "sankey", theme, SANKEY[family]);
      await sankeyMatches(page, family, { name: "github", canvas: GITHUB_CANVAS }, theme);
    }

    await page.close();
  });

  for (const [palette, css] of [
    ["the site's palettes", undefined],
    ["distinct anchors", DISTINCT_PALETTE],
  ] as const) {
    test(`mkdocs-material ${family} paint matches the model at every glyph pixel with ${palette}`, async () => {
      const page = await materialPage(css);
      const host = await materialHost(page);
      const viewer: Viewer = {
        name: "mkdocs-material",
        canvas: { light: host.light.canvas, dark: host.dark.canvas },
        host,
      };

      for (const theme of ["light", "dark"] as const) {
        await materialDraw(page, "sankey", theme, SANKEY[family]);
        await sankeyMatches(page, family, viewer, theme);
      }

      await page.close();
    });
  }
}
