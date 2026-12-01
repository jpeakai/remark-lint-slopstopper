import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";
import Color from "colorjs.io";
import { type Browser, chromium, type Page } from "playwright";
import { analyzeSurfaces } from "../../../src/mermaid/contrast/analysis.ts";
import { GITHUB_CANVAS, type Theme } from "../../../src/mermaid/contrast/theme.ts";
import {
  type HostColours,
  MATERIAL_FAMILIES,
  MATERIAL_UNSTYLED,
  type Viewer,
} from "../../../src/mermaid/contrast/viewer.ts";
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
};

// One diagram of each family Material leaves unstyled, and of families it
// restyles without a model, keyed by the analysis's family name.
const UNSTYLED: Record<string, string> = {
  radar: 'radar-beta\n  axis speed["Speed"], cost["Cost"], reach["Reach"]\n  curve now["Now"]{3,4,3}',
  treemap: 'treemap-beta\n"Fulfilment"\n  "Warehouse"\n    "Picking": 34\n  "Transport"\n    "Domestic": 30',
  treeView: "treeView-beta\ncheckout\n  api\n    orders.ts\n  workers",
  venn: "venn-beta\nset Mobile: 70\nset Web: 65\nunion Mobile,Web: 25",
  packet: 'packet-beta\n  0-15: "Source"\n  16-31: "Destination"',
};
const RESTYLED: Record<string, string> = {
  pie: 'pie\n  title Orders\n  "Kept": 3\n  "Returned": 1',
  mindmap: "mindmap\n  root((Orders))\n    Picking\n    Packing",
  gantt: "gantt\n  dateFormat YYYY-MM-DD\n  section Rollout\n  Pilot :a1, 2026-01-01, 7d",
};

// The connector elements of each family; arrowheads are read from their markers.
const CONNECTORS: Record<string, string> = {
  flowchart: "path.flowchart-link",
  classDiagram: "path.relation",
  stateDiagram: "path.transition",
  erDiagram: "path.relationshipLine",
  swimlane: "path.flowchart-link",
  sequence: "line.messageLine0, line.messageLine1, path.messageLine0, path.messageLine1, line.actor-line",
};

const MATERIAL_ANCHORS: Record<keyof HostColours, string> = {
  canvas: "--md-default-bg-color",
  text: "--md-mermaid-label-fg-color",
  edge: "--md-mermaid-edge-color",
  nodeFill: "--md-mermaid-node-bg-color",
  accent: "--md-mermaid-node-fg-color",
  clusterFill: "--md-default-fg-color--lightest",
  accentText: "--md-accent-bg-color",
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
}`;

interface Painted {
  // Each label's text colour and where to sample the colour behind it.
  texts: { foreground: string; what: string; x: number; y: number }[];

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

const hex = (value: string) => new Color(value).to("srgb").toString({ format: "hex", collapse: false });
const channels = (value: string) => (new Color(value).to("srgb").coords as number[]).map((c) => Math.round(c * 255));

// One screenshot pixel, read from Chromium's uncompressed-row PNG.
function pngPixel(png: Buffer): string {
  const chunks: Buffer[] = [];
  let colourType = 0;

  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    const type = png.toString("ascii", at + 4, at + 8);
    const data = png.subarray(at + 8, at + 8 + length);

    if (type === "IHDR") {
      colourType = data.readUInt8(9);
    } else if (type === "IDAT") {
      chunks.push(data);
    }

    at += length + 12;
  }

  // A one-pixel row has no neighbours, so every PNG filter leaves it raw.
  const [, r = 0, g = 0, b = 0] = inflateSync(Buffer.concat(chunks));

  assert.ok([2, 6].includes(colourType), `unexpected PNG colour type ${colourType}`);

  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

// Each label's text colour and where to sample the colour behind it.
function labelsOf(page: Page, root: string): Promise<Painted["texts"]> {
  return page.evaluate((rootSelector) => {
    const host = document.querySelector(rootSelector) as HTMLElement;
    const scope = (host.shadowRoot ?? host) as ParentNode;
    const labelled = [...scope.querySelectorAll("svg *")].filter(
      (element) =>
        [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim()) &&
        element.getBoundingClientRect().width > 0 &&
        !element.closest("defs, style"),
    );

    return labelled.map((element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();

      return {
        foreground: element instanceof SVGElement ? style.fill : style.color,
        what: `${element.tagName}.${element.getAttribute("class") ?? ""} ${element.textContent?.trim().slice(0, 20)}`,
        x: Math.floor(box.left + box.width / 2),
        y: Math.floor(box.top + box.height / 2),
      };
    });
  }, root);
}

// Every connector's stroke and arrowhead fill; then text and connectors are
// hidden, so the pixel under a label is the colour behind it.
function connectorsOf(page: Page, root: string): Promise<string[]> {
  return page.evaluate((rootSelector) => {
    const host = document.querySelector(rootSelector) as HTMLElement;
    const scope = (host.shadowRoot ?? host) as ParentNode;
    const connector = (host.dataset.connectors ?? "") || "none";
    const elements = [...scope.querySelectorAll(connector)];
    const heads = elements
      .flatMap((element) => [element.getAttribute("marker-end"), element.getAttribute("marker-start")])
      .map((value) => (value ?? "").match(/#([^)]+)/)?.[1])
      .map((id) => (id ? scope.querySelector(`[id="${id}"] path, [id="${id}"] polygon`) : null))
      .filter((head) => head !== null && getComputedStyle(head).fill !== "none");
    const strokes = [
      ...elements.map((element) => getComputedStyle(element).stroke),
      ...heads.map((head) => getComputedStyle(head as Element).fill),
    ];
    const hide = document.createElement("style");

    hide.textContent =
      "text, tspan { fill: transparent !important; stroke: transparent !important; } foreignObject * { color: transparent !important; text-decoration: none !important; }" +
      `${connector} { stroke: transparent !important; }`;
    scope.prepend(hide);

    return strokes;
  }, root);
}

// Reads every label and connector of the diagram staged under the root.
async function paintOf(page: Page, root: string): Promise<{ pairs: string[]; strokes: string[] }> {
  const texts = await labelsOf(page, root);
  const strokes = await connectorsOf(page, root);
  const pairs: string[] = [];

  for (const text of texts) {
    const behind = pngPixel(await page.screenshot({ clip: { x: text.x, y: text.y, width: 1, height: 1 } }));

    pairs.push(`${hex(text.foreground)} on ${behind}`);

    if (process.env.VIEWER_DEBUG) {
      console.log(`${hex(text.foreground)} on ${behind} <- ${text.what}`);
    }
  }

  return { pairs: [...new Set(pairs)].sort(), strokes: [...new Set(strokes.map(hex))].sort() };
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

function sameSet(model: string[], browserSet: string[], same: (a: string, b: string) => boolean, label: string): void {
  const both = `${label}\n  model:   ${model.join(", ")}\n  browser: ${browserSet.join(", ")}`;

  assert.ok(
    model.every((colour) => browserSet.some((painted) => same(colour, painted))),
    both,
  );
  assert.ok(
    browserSet.every((painted) => model.some((colour) => same(colour, painted))),
    both,
  );
}

async function modelled(source: string, viewer: Viewer, theme: Theme) {
  const analysis = await analyzeSurfaces(source, await extractStats(source), viewer);

  assert.deepEqual(analysis.unsupported, [], "the diagram is fully modelled");

  const ofTheme = analysis.surfaces.filter((surface) => surface.theme === theme);
  const pairs = ofTheme
    .filter((surface) => surface.kind !== "connector")
    .map((surface) => `${hex(surface.foreground)} on ${hex(surface.background)}`);
  const strokes = ofTheme.filter((surface) => surface.kind === "connector").map((surface) => hex(surface.foreground));

  return { pairs: [...new Set(pairs)].sort(), strokes: [...new Set(strokes)].sort() };
}

// Material renders into a closed shadow root; opening it lets the test read
// the same nodes. The CDN Mermaid it requests is served from the pinned copy.
async function materialPage(palette?: string): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });

  await page.route("https://unpkg.com/**", (route) => route.fulfill({ path: MERMAID, contentType: "text/javascript" }));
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
async function materialPaint(page: Page, family: string, theme: Theme) {
  await page.evaluate(
    async ({ source, scheme, connectors }) => {
      document.body.dataset.mdColorScheme = scheme;
      document.getElementById("viewer-stage")?.remove();

      const host = document.createElement("div");
      const runtime = (globalThis as unknown as { mermaid: { render(i: string, s: string): Promise<{ svg: string }> } })
        .mermaid;
      const { svg } = await runtime.render(`v${Math.random().toString(36).slice(2)}`, source);

      host.id = "viewer-stage";
      host.className = "mermaid";
      host.dataset.connectors = connectors;
      host.style.cssText = "position: fixed; inset: 0 auto auto 0; z-index: 10; background: var(--md-default-bg-color)";
      (document.querySelector("article") as HTMLElement).append(host);
      host.attachShadow({ mode: "open" }).innerHTML = svg;
    },
    { source: DIAGRAMS[family] ?? "", scheme: SCHEMES[theme], connectors: CONNECTORS[family] ?? "" },
  );

  return paintOf(page, "#viewer-stage");
}

// Draws the diagram as GitHub's viewer does, with its theme choice and the
// stylesheet rules that reach the diagram.
async function githubPaint(page: Page, family: string, theme: Theme) {
  await page.evaluate(
    async ({ source, mode, connectors }) => {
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
      host.innerHTML = svg;
    },
    { source: DIAGRAMS[family] ?? "", mode: theme, connectors: CONNECTORS[family] ?? "" },
  );

  return paintOf(page, "#viewer-stage");
}

async function githubPage(): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });

  await page.setContent(
    '<!doctype html><html data-color-mode="light" data-light-theme="light" data-dark-theme="dark"><body><div id="viewer-stage" class="mermaid"></div></body></html>',
  );
  await page.addStyleTag({ path: GITHUB_CSS });
  await page.addScriptTag({ path: MERMAID });

  return page;
}

async function materialMatches(family: string, palette: string | undefined): Promise<void> {
  const page = await materialPage(palette);
  const host = await materialHost(page);
  const viewer: Viewer = {
    name: "mkdocs-material",
    canvas: { light: host.light.canvas, dark: host.dark.canvas },
    host,
  };

  for (const theme of ["light", "dark"] as const) {
    const model = await modelled(DIAGRAMS[family] ?? "", viewer, theme);
    const browserPaint = await materialPaint(page, family, theme);

    sameSet(model.pairs, browserPaint.pairs, closePair, `${family} ${theme} labels`);
    sameSet(model.strokes, browserPaint.strokes, close, `${family} ${theme} connectors`);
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

      return [...scope.querySelectorAll("svg *")]
        .filter((element) => !element.closest("style"))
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

  assert.deepEqual(Object.keys(UNSTYLED).sort(), [...MATERIAL_UNSTYLED].sort());

  for (const [family, source] of Object.entries(UNSTYLED)) {
    assert.deepEqual(await everyPaint(material, source, true), await everyPaint(plain, source, false), family);
  }

  for (const [family, source] of Object.entries(RESTYLED)) {
    assert.ok(!(MATERIAL_FAMILIES.has(family) || MATERIAL_UNSTYLED.has(family)));
    assert.notDeepEqual(await everyPaint(material, source, true), await everyPaint(plain, source, false), family);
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

for (const family of Object.keys(DIAGRAMS)) {
  for (const [palette, css] of [
    ["the site's palettes", undefined],
    ["distinct anchors", DISTINCT_PALETTE],
  ] as const) {
    test(`mkdocs-material ${family} paint matches the model with ${palette}`, async () => {
      await materialMatches(family, css);
    });
  }

  test(`github ${family} paint matches the model in both modes`, async () => {
    const page = await githubPage();

    for (const theme of ["light", "dark"] as const) {
      const model = await modelled(DIAGRAMS[family] ?? "", { name: "github", canvas: GITHUB_CANVAS }, theme);
      const browserPaint = await githubPaint(page, family, theme);

      sameSet(model.pairs, browserPaint.pairs, closePair, `${family} ${theme} labels`);
      sameSet(model.strokes, browserPaint.strokes, close, `${family} ${theme} connectors`);
    }

    await page.close();
  });
}
