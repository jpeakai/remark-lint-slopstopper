import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { type Browser, chromium, type Page } from "playwright";
import { diagramFromText } from "../../../src/mermaid/compat/api.ts";
import { drawnScene } from "../../../src/mermaid/contrast/surfaces/regions.ts";
import { anchors, type Box, type VennScene } from "../../../src/mermaid/contrast/surfaces/venn-geometry.ts";
import { getMermaidCore } from "../../../src/mermaid/parsing/engine.ts";

// The Venn model must place what Mermaid 12.4.0 draws: every circle, region
// label anchor and positioned text cell exactly, in drawing order, and a box
// around every label's glyphs that the drawn glyphs never leave.

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const MERMAID = join(ROOT, "node_modules", "mermaid", "dist", "mermaid.min.js");
const executablePath = process.env.CHROME_PATH;

const SOURCES: Record<string, string> = {
  "two sets with text":
    'venn-beta\nset Mobile: 70\nset Web: 65\nunion Mobile,Web: 25\ntext Mobile "app only"\ntext Web browser\ntext Mobile,Web both["Both kinds"]',
  "three sets, a title and labels":
    'venn-beta\ntitle Channels\nset Mobile["Mobile apps"]: 70\nset Web: 65\nset Store: 40\nunion Mobile,Web["Both"]: 25\nunion Web,Store: 15\ntext Mobile "app only"\ntext Mobile,Web shared["web and app"]\ntext Store kiosk',
  "a triple union and its unlabelled pairs":
    'venn-beta\nset A: 30\nset B: 30\nset C: 30\nunion A,B,C["core"]: 4\ntext A,B "pair text"\ntext A,B,C "middle"',
  "nested sets":
    'venn-beta\nset A: 20\nset B: 20\nunion A,B["shared"]: 8\nset C: 60\nunion A,C: 20\nunion B,C: 20\nunion A,B,C: 8\ntext A,B "pair"\ntext C "outer"',
  "a grid of texts, wrapping and an overflowing word":
    'venn-beta\nset Mobile: 70\nset Web: 65\nunion Mobile,Web: 25\ntext Mobile one\ntext Mobile two\ntext Mobile three\ntext Mobile "a much longer note that wraps over lines"\ntext Web "Mobileappandtabletcustomers"',
  "a long label that wraps":
    'venn-beta\nset Mobile["Customers who only ever use the mobile app"]: 70\nset Web: 65\nunion Mobile,Web: 25',
  "configured size and padding":
    '---\nconfig:\n  venn:\n    width: 600\n    height: 600\n    padding: 40\n---\nvenn-beta\nset Mobile: 70\nset Web: 65\nunion Mobile,Web: 25\ntext Mobile "app only"\ntext Mobile,Web "both"',
  "a set sized zero":
    'venn-beta\nset Mobile: 70\nset Web: 65\nset Gone: 0\nunion Mobile,Web: 25\ntext Mobile "app only"',
  "debug layout":
    "---\nconfig:\n  venn:\n    useDebugLayout: true\n---\nvenn-beta\nset Mobile: 70\nset Web: 65\nunion Mobile,Web: 25\ntext Mobile one\ntext Mobile two",
};

let browser: Browser;
let page: Page;

before(async () => {
  browser = await chromium.launch(executablePath ? { executablePath } : {});
  page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  await page.setContent("<!doctype html><body><div id=s style='width: 1400px'></div></body>");
  await page.addScriptTag({ path: MERMAID });
});

after(async () => {
  await browser?.close();
});

interface Drawn {
  groups: string[];
  circles: Record<string, { x: number; y: number; radius: number }>;
  labels: { sets: string; x: number; y: number; glyphs: Box }[];
  texts: { text: string; object: Box; glyphs: Box[] }[];
}

// Draws the diagram as Mermaid does on a plain page.
function render(source: string): Promise<void> {
  return page.evaluate(async (source) => {
    const runtime = (
      globalThis as unknown as {
        mermaid: { initialize(c: object): void; render(i: string, s: string): Promise<{ svg: string }> };
      }
    ).mermaid;

    runtime.initialize({ startOnLoad: false });

    const { svg } = await runtime.render(`v${Math.random().toString(36).slice(2)}`, source);

    (document.getElementById("s") as HTMLElement).innerHTML = svg;
  }, source);
}

// The drawn areas in order, and each circle from its path.
function areasOf(): Promise<Pick<Drawn, "groups" | "circles">> {
  return page.evaluate(() => {
    const groups = [...document.querySelectorAll("#s g.venn-area")];
    const circles = groups
      .filter((group) => group.classList.contains("venn-circle"))
      .map((group) => {
        const [x = 0, y = 0, r = 0] = (
          group
            .querySelector("path")
            ?.getAttribute("d")
            ?.match(/-?[\d.e+-]+/g) ?? []
        ).map(Number);

        return [group.getAttribute("data-venn-sets") ?? "", { x, y, radius: -r }];
      });

    return {
      groups: groups.map((group) => (group.getAttribute("data-venn-sets") ?? "").replaceAll("_", "|")),
      circles: Object.fromEntries(circles),
    };
  });
}

// Every label and positioned text with its glyphs' extent, in the
// coordinates of the group holding the areas.
function textsOf(): Promise<Pick<Drawn, "labels" | "texts">> {
  return page.evaluate(() => {
    const areas = document.querySelector("#s g.venn-area")?.parentElement as unknown as SVGGraphicsElement;
    const toAreas = (areas.getScreenCTM() as DOMMatrix).inverse();
    const boxOf = (r: { left: number; right: number; top: number; bottom: number }) => {
      const a = new DOMPoint(r.left, r.top).matrixTransform(toAreas);
      const b = new DOMPoint(r.right, r.bottom).matrixTransform(toAreas);

      return { left: a.x, right: b.x, top: a.y, bottom: b.y };
    };

    const rangeOf = (element: Element) => {
      const range = document.createRange();

      range.selectNodeContents(element);

      return range;
    };

    const labels = [...document.querySelectorAll("#s g.venn-area > text")]
      .filter((text) => text.textContent?.trim())
      .map((text) => ({
        sets: (text.parentElement?.getAttribute("data-venn-sets") ?? "").replaceAll("_", "|"),
        x: Number(text.getAttribute("x")),
        y: Number(text.getAttribute("y")),
        glyphs: boxOf(rangeOf(text).getBoundingClientRect()),
      }));
    const texts = [...document.querySelectorAll("#s .venn-text-node")].map((span) => {
      const object = span.closest("foreignObject") as SVGForeignObjectElement;
      const [x = 0, y = 0, width = 0, height = 0] = ["x", "y", "width", "height"].map((name) =>
        Number(object.getAttribute(name)),
      );

      return {
        text: span.textContent ?? "",
        object: { left: x, right: x + width, top: y, bottom: y + height },
        glyphs: [...rangeOf(span).getClientRects()].map(boxOf),
      };
    });

    return { labels, texts };
  });
}

async function drawn(source: string): Promise<Drawn> {
  await render(source);

  return { ...(await areasOf()), ...(await textsOf()) };
}

async function modelled(source: string): Promise<VennScene> {
  const mermaid = await getMermaidCore();
  const { config } = (await mermaid.parse(source)) as { config: object };
  const diagram = await diagramFromText(mermaid, source);

  return drawnScene(diagram.db, config);
}

const near = (a: number, b: number, what: string) =>
  assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} drawn, ${b} modelled`);
const within = (inner: Box, outer: Box, what: string) =>
  assert.ok(
    inner.left >= outer.left - 0.5 &&
      inner.right <= outer.right + 0.5 &&
      inner.top >= outer.top - 0.5 &&
      inner.bottom <= outer.bottom + 0.5,
    `${what}: glyphs ${JSON.stringify(inner)} leave ${JSON.stringify(outer)}`,
  );

for (const [name, source] of Object.entries(SOURCES)) {
  test(`Venn geometry matches Chromium: ${name}`, async () => {
    const scene = await modelled(source);
    const paint = await drawn(source);

    assert.equal(scene.random, false, "the layout is reproducible");
    assert.deepEqual(
      scene.groups.map((area) => area.sets.join("|")),
      paint.groups,
      "areas in drawing order",
    );

    for (const [set, circle] of Object.entries(paint.circles)) {
      const model = scene.circles.get(set);

      assert.ok(model, `circle ${set}`);
      near(circle.x, model.x, `${set} x`);
      near(circle.y, model.y, `${set} y`);
      near(circle.radius, model.radius, `${set} radius`);
    }

    assert.deepEqual(
      scene.labels.map((label) => label.area.sets.join("|")),
      paint.labels.map((label) => label.sets),
      "region labels",
    );
    paint.labels.forEach((label, i) => {
      const model = scene.labels[i];

      assert.ok(model && anchors(model.at.x).includes(label.x), `${label.sets} x ${label.x}`);
      assert.ok(anchors(model.at.y).includes(label.y), `${label.sets} y ${label.y}`);
      within(label.glyphs, model.box, `label ${label.sets}`);
    });

    assert.equal(scene.texts.length, paint.texts.length, "positioned texts");
    paint.texts.forEach((text, i) => {
      const model = scene.texts[i];

      assert.equal(model?.text, text.text);
      near(text.object.left, model.object.left, `${text.text} left`);
      near(text.object.top, model.object.top, `${text.text} top`);
      near(text.object.right, model.object.right, `${text.text} right`);
      near(text.object.bottom, model.object.bottom, `${text.text} bottom`);

      for (const glyphs of text.glyphs) {
        within(glyphs, model.box, `text ${text.text}`);
      }
    });
  });
}

// Four sets whose greedy start leaves room for venn.js's random start to win.
test("a Venn layout venn.js may start at random is reported as not reproducible", async () => {
  const sets = ["A", "B", "C", "D", "E"];
  const body = [
    ...sets.map((set, i) => `set ${set}: ${10 + i * 3}`),
    "union A,B: 3",
    "union A,C: 4",
    "union B,C: 2",
    "union C,D: 5",
    "union A,D: 2",
    "union D,E: 3",
    "union B,E: 1",
  ].join("\n");

  assert.equal((await modelled(`venn-beta\n${body}`)).random, true);
});
