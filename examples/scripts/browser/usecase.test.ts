import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { type Browser, chromium, type Page } from "playwright";
import { diagramFromText } from "../../../src/mermaid/compat/api.ts";
import type { UsecaseLayoutNode } from "../../../src/mermaid/compat/types.ts";
import {
  type BodyLabel,
  type Box,
  beyond,
  bodyLabel,
  clearance,
  leaves,
} from "../../../src/mermaid/contrast/surfaces/usecase-geometry.ts";
import { getMermaidCore } from "../../../src/mermaid/parsing/engine.ts";

// The use case model must bound what Mermaid 12.4.0 draws: every glyph of a
// use case's label inside the boxes the model gives it, the label leaving its
// body only when the model says it may, running past its laid-out box no
// further than the model allows, and every boundary and other shape at least
// the model's clearance from that box.

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const MERMAID = join(ROOT, "node_modules", "mermaid", "dist", "mermaid.min.js");
const executablePath = process.env.CHROME_PATH;

const BODIES = [
  'Short("Ok")',
  'Track("Track parcel")',
  'Many("Ship every order to every customer before the end of every single month")',
  'Word("Trackeveryparcelfromthewarehousetothedoor")',
  "Pay[Pay every outstanding order]",
  "Card[Payeveryoutstandingorderbeforetheendofthemonth]",
  'Ship("Ship order") <<Core>>',
  'Approve("Approve every refund request today")@{ business: true }',
  'Refund("Refund")@{ business: true } <<Corestereotypeverylongname>>',
  'Long("Approverefundsforeverycustomerregionworldwide")@{ business: true } <<Core>>',
].join("\n  ");

const BODY = `usecase-beta\nactor Buyer\nsystemBoundary shop["Shop"]\n  ${BODIES}\nend\nBuyer --> Track\nTrack --> Word`;

interface Case {
  html: boolean;
  look: string;
  wrap: number;
}

const CASES: Record<string, Case> = {};

for (const html of [true, false]) {
  for (const look of ["neo", "classic"]) {
    for (const wrap of [120, 300]) {
      CASES[`${html ? "HTML" : "SVG"} labels, ${look} look, wrapping at ${wrap}`] = { html, look, wrap };
    }
  }
}

const sourceOf = ({ html, look, wrap }: Case): string =>
  `---\nconfig:\n  htmlLabels: ${html}\n  look: ${look}\n  usecase:\n    wrappingWidth: ${wrap}\n---\n${BODY}`;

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
  id: string;

  // The body's half extents, without its outline, and every glyph, about its centre.
  rx: number;
  ry: number;
  ellipse: boolean;
  glyphs: Box[];

  // The node's laid-out box, as wide and tall as everything it draws, about
  // the body's centre; and the screen boxes of it and of its boundary.
  laid: Box;
  screen: Box;
  origin: number;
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

    const { svg } = await runtime.render(`u${Math.random().toString(36).slice(2)}`, source);

    (document.getElementById("s") as HTMLElement).innerHTML = svg;
  }, source);
}

// Draws the diagram and reads each use case, its boundary and the other shapes.
async function drawn(source: string): Promise<{ bodies: Drawn[]; boundaries: Box[]; others: Box[] }> {
  await render(source);

  return page.evaluate(() => {
    const host = document.getElementById("s") as HTMLElement;
    const toBox = (r: DOMRect) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });

    // Each printed character's box, in the group's own coordinates.
    const glyphsOf = (group: SVGGraphicsElement) => {
      const local = (group.getScreenCTM() as DOMMatrix).inverse();
      const walker = document.createTreeWalker(group, NodeFilter.SHOW_TEXT);
      const nodes: Node[] = [];

      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        nodes.push(node);
      }

      const characters = nodes.flatMap((node) =>
        [...(node.textContent ?? "")].flatMap((character, i) => {
          const range = document.createRange();

          range.setStart(node, i);
          range.setEnd(node, i + 1);

          return character.trim() ? [range] : [];
        }),
      );

      return characters.flatMap((range) =>
        [...range.getClientRects()].map((rect) => {
          const a = new DOMPoint(rect.left, rect.top).matrixTransform(local);
          const b = new DOMPoint(rect.right, rect.bottom).matrixTransform(local);

          return { left: a.x, right: b.x, top: a.y, bottom: b.y };
        }),
      );
    };

    const bodies = [...host.querySelectorAll<SVGGraphicsElement>("g.usecase-element")].map((group) => {
      const shape = group.querySelector<SVGGraphicsElement>(":scope > ellipse, :scope > rect") as SVGGraphicsElement;
      const outer = shape.getBBox();
      const glyphs = glyphsOf(group);
      const all = group.getBBox();
      const half = all.width / 2;

      return {
        id: group.getAttribute("data-usecase-id") ?? "",
        rx: outer.width / 2,
        ry: outer.height / 2,
        ellipse: shape.tagName === "ellipse",
        glyphs,
        laid: { left: -half, right: half, top: all.y, bottom: all.y + all.height },
        screen: toBox(group.getBoundingClientRect()),
        origin: new DOMPoint(0, 0).matrixTransform(group.getScreenCTM() as DOMMatrix).x,
      };
    });
    const boundaries = [...host.querySelectorAll("rect.boundary-body")].map((rect) =>
      toBox(rect.getBoundingClientRect()),
    );
    const others = [...host.querySelectorAll("g.usecase-actor, g.usecase-note, g.usecase-json")].map((group) =>
      toBox(group.getBoundingClientRect()),
    );

    return { bodies, boundaries, others };
  });
}

async function modelled(source: string, { html, look, wrap }: Case): Promise<Map<string, BodyLabel>> {
  const mermaid = await getMermaidCore();
  const diagram = await diagramFromText(mermaid, source);
  const nodes = (diagram.db as unknown as { getData(): { nodes: UsecaseLayoutNode[] } }).getData().nodes;

  return new Map(
    nodes
      .filter((node) => ["usecaseEllipse", "usecaseBusiness", "rect"].includes(node.shape))
      .map((node) => [
        node.id,
        bodyLabel({
          label: String(node.label ?? node.id),
          shape: node.shape,
          stereotype: node.stereotype,
          html,
          look,
          rootSize: 16,
          labelSize: 12,
          wrap,
          minWidth: 120,
        }),
      ]),
  );
}

const inside = (glyph: Box, boxes: Box[]) =>
  boxes.some(
    (box) =>
      glyph.left >= box.left - 0.5 &&
      glyph.right <= box.right + 0.5 &&
      glyph.top >= box.top - 0.5 &&
      glyph.bottom <= box.bottom + 0.5,
  );

// Whether a drawn glyph's corner lies outside the drawn body.
const outside = (body: Drawn) =>
  body.glyphs.some(({ left, right, top, bottom }) =>
    [left, right].some((x) =>
      [top, bottom].some((y) =>
        body.ellipse ? (x / body.rx) ** 2 + (y / body.ry) ** 2 > 1 : Math.abs(x) > body.rx || Math.abs(y) > body.ry,
      ),
    ),
  );

// How far the drawn glyphs run past the laid-out box, sideways.
const past = (body: Drawn) =>
  Math.max(0, ...body.glyphs.map((glyph) => Math.max(glyph.right - body.laid.right, body.laid.left - glyph.left)));

const gap = (a: Box, b: Box) => Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);

for (const [name, which] of Object.entries(CASES)) {
  test(`use case label geometry is bounded in Chromium: ${name}`, async () => {
    const source = sourceOf(which);
    const model = await modelled(source, which);
    const paint = await drawn(source);

    assert.equal(paint.bodies.length, model.size, "every use case body is drawn");

    for (const body of paint.bodies) {
      const bound = model.get(body.id);

      assert.ok(bound, body.id);

      for (const glyph of body.glyphs) {
        assert.ok(inside(glyph, bound.glyphs), `${body.id}: glyph ${JSON.stringify(glyph)} leaves its bound`);
      }

      if (outside(body)) {
        assert.ok(leaves(bound), `${body.id} leaves its body, which the model allows`);
      }

      assert.ok(past(body) <= beyond(bound) + 0.5, `${body.id} runs ${past(body)} past its box`);
    }

    // Every boundary sits at least the clearance past each laid-out box
    // inside it, and every other shape at least that far from it.
    const shop = paint.boundaries[0];

    assert.ok(shop, "the boundary is drawn");

    for (const body of paint.bodies) {
      const box = { ...body.screen, left: body.origin + body.laid.left, right: body.origin + body.laid.right };

      assert.ok(box.left - shop.left > clearance([]), `${body.id} is clear of the boundary's left edge`);
      assert.ok(
        shop.right - box.right > clearance([]),
        `${body.id} is clear of the boundary's right edge: ${shop.right - box.right}, box ${JSON.stringify(box)}, shop ${JSON.stringify(shop)}`,
      );

      for (const other of [
        ...paint.bodies.filter((item) => item !== body).map((item) => item.screen),
        ...paint.others,
      ]) {
        assert.ok(gap(box, other) > clearance([]), `${body.id} is clear of every other shape`);
      }
    }
  });
}
