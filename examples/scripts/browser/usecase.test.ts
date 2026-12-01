import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { type Browser, chromium, type Page } from "playwright";
import { diagramFromText } from "../../../src/mermaid/compat/api.ts";
import type { UsecaseLayoutNode } from "../../../src/mermaid/compat/types.ts";
import { facesOf } from "../../../src/mermaid/contrast/surfaces/text-extent.ts";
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
// the model's clearance from that box. An SVG glyph is its ink, where the
// browser draws it from its start on the baseline as the font's own bounds
// say; an HTML glyph is its character's box.

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const MERMAID = join(ROOT, "node_modules", "mermaid", "dist", "mermaid.min.js");
const executablePath = process.env.CHROME_PATH;

// Short labels whose ink stays in their bodies at the redux themes' size,
// though a bound on any font would let them leave, among longer ones.
const BODIES = [
  'Short("Ok")',
  'Track("Track parcel")',
  "Order[Pay order]",
  'Query("Ship jelly")',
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
  theme: string;
}

const CASES: Record<string, Case> = {};

for (const html of [true, false]) {
  for (const look of ["neo", "classic"]) {
    for (const wrap of [120, 300]) {
      for (const theme of ["default", "redux"]) {
        CASES[`${html ? "HTML" : "SVG"} labels, ${look} look, ${theme} theme, wrapping at ${wrap}`] = {
          html,
          look,
          wrap,
          theme,
        };
      }
    }
  }
}

const sourceOf = ({ html, look, wrap, theme }: Case): string =>
  `---\nconfig:\n  htmlLabels: ${html}\n  look: ${look}\n  theme: ${theme}\n  usecase:\n    wrappingWidth: ${wrap}\n---\n${BODY}`;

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

interface Paint {
  bodies: Drawn[];
  boundaries: Box[];
  others: Box[];

  // The svg root's font, which an SVG label inherits.
  font: { family: string; size: number };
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

// Each use case's SVG glyphs as their ink, in the group's own coordinates:
// the font's bounds about where the browser starts each printed character on
// its baseline, in the font of the element holding it. Some platforms round a
// canvas's ink bounds out to whole pixels, so each is measured at ten times
// its size.
function inkGlyphs(): Promise<Record<string, Box[]>> {
  return page.evaluate(() => {
    const pen = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
    const groups = [...document.querySelectorAll<SVGGraphicsElement>("#s g.usecase-element")];

    const inkOf = (text: SVGTextElement, local: DOMMatrix) => {
      const m = local.multiply(text.getScreenCTM() as DOMMatrix);
      const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
      const characters: { character: string; font: string }[] = [];

      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const style = getComputedStyle(node.parentElement as Element);
        const font = `${style.fontStyle} ${style.fontWeight} ${Number.parseFloat(style.fontSize) * 10}px ${style.fontFamily}`;

        characters.push(...[...(node.textContent ?? "")].map((character) => ({ character, font })));
      }

      if (characters.length !== text.getNumberOfChars()) {
        throw new Error(`${text.textContent} has ${text.getNumberOfChars()} addressable characters`);
      }

      return characters.flatMap(({ character, font }, i) => {
        pen.font = font;

        const start = text.getStartPositionOfChar(i);
        const ink = pen.measureText(character);
        const a = new DOMPoint(start.x - ink.actualBoundingBoxLeft / 10, start.y - ink.actualBoundingBoxAscent / 10);
        const b = new DOMPoint(start.x + ink.actualBoundingBoxRight / 10, start.y + ink.actualBoundingBoxDescent / 10);
        const [p, q] = [a.matrixTransform(m), b.matrixTransform(m)];

        return character.trim() ? [{ left: p.x, right: q.x, top: p.y, bottom: q.y }] : [];
      });
    };

    return Object.fromEntries(
      groups.map((group) => {
        const local = (group.getScreenCTM() as DOMMatrix).inverse();

        return [
          group.getAttribute("data-usecase-id") ?? "",
          [...group.querySelectorAll<SVGTextElement>("text")].flatMap((text) => inkOf(text, local)),
        ];
      }),
    );
  });
}

// Each use case's HTML glyphs as their characters' boxes, in the group's own
// coordinates.
function htmlGlyphs(): Promise<Record<string, Box[]>> {
  return page.evaluate(() => {
    const groups = [...document.querySelectorAll<SVGGraphicsElement>("#s g.usecase-element")];

    const boxesOf = (element: Element, local: DOMMatrix) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const nodes: Node[] = [];

      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        nodes.push(node);
      }

      return nodes.flatMap((node) =>
        [...(node.textContent ?? "")].flatMap((character, i) => {
          const range = document.createRange();

          range.setStart(node, i);
          range.setEnd(node, i + 1);

          return [...range.getClientRects()]
            .filter(() => character.trim())
            .map((rect) => {
              const a = new DOMPoint(rect.left, rect.top).matrixTransform(local);
              const b = new DOMPoint(rect.right, rect.bottom).matrixTransform(local);

              return { left: a.x, right: b.x, top: a.y, bottom: b.y };
            });
        }),
      );
    };

    return Object.fromEntries(
      groups.map((group) => {
        const local = (group.getScreenCTM() as DOMMatrix).inverse();

        return [
          group.getAttribute("data-usecase-id") ?? "",
          [...group.querySelectorAll("foreignObject")].flatMap((object) => boxesOf(object, local)),
        ];
      }),
    );
  });
}

// Draws the diagram and reads each use case, its boundary and the other shapes.
async function drawn(source: string): Promise<Paint> {
  await render(source);

  const ink = await inkGlyphs();
  const html = await htmlGlyphs();
  const paint = await page.evaluate(() => {
    const host = document.getElementById("s") as HTMLElement;
    const toBox = (r: DOMRect) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    const bodies = [...host.querySelectorAll<SVGGraphicsElement>("g.usecase-element")].map((group) => {
      const shape = group.querySelector<SVGGraphicsElement>(":scope > ellipse, :scope > rect") as SVGGraphicsElement;
      const outer = shape.getBBox();
      const all = group.getBBox();
      const half = all.width / 2;

      return {
        id: group.getAttribute("data-usecase-id") ?? "",
        rx: outer.width / 2,
        ry: outer.height / 2,
        ellipse: shape.tagName === "ellipse",
        glyphs: [] as Box[],
        laid: { left: -half, right: half, top: all.y, bottom: all.y + all.height },
        screen: toBox(group.getBoundingClientRect()),
        origin: new DOMPoint(0, 0).matrixTransform(group.getScreenCTM() as DOMMatrix).x,
      };
    });
    const boxes = (selector: string) =>
      [...host.querySelectorAll(selector)].map((element) => toBox(element.getBoundingClientRect()));
    const root = getComputedStyle(host.querySelector("svg") as SVGSVGElement);

    return {
      bodies,
      boundaries: boxes("rect.boundary-body"),
      others: boxes("g.usecase-actor, g.usecase-note, g.usecase-json"),
      font: { family: root.fontFamily, size: Number.parseFloat(root.fontSize) },
    };
  });

  for (const body of paint.bodies) {
    body.glyphs = [...(ink[body.id] ?? []), ...(html[body.id] ?? [])];
  }

  return paint;
}

async function modelled(source: string, { html, look, wrap }: Case, font: Paint["font"]) {
  const mermaid = await getMermaidCore();
  const diagram = await diagramFromText(mermaid, source);
  const nodes = (diagram.db as unknown as { getData(): { nodes: UsecaseLayoutNode[] } }).getData().nodes;

  return new Map<string, BodyLabel>(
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
          rootSize: font.size,
          labelSize: 12,
          wrap,
          minWidth: 120,
          faces: facesOf(font.family),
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

// Labels a bound on any font says may leave their bodies, but whose ink stays
// inside in the faces the redux themes' font stack draws: Arial, at 14.
const SHORT = ["Track", "Order", "Query"];

// Every drawn glyph inside the model's bound, leaving its body and running
// past its box only as far as the model allows.
function bounded(body: Drawn, bound: BodyLabel | undefined, which: Case): void {
  assert.ok(bound, body.id);

  for (const glyph of body.glyphs) {
    assert.ok(inside(glyph, bound.glyphs), `${body.id}: glyph ${JSON.stringify(glyph)} leaves its bound`);
  }

  if (outside(body)) {
    assert.ok(leaves(bound), `${body.id} leaves its body, which the model allows`);
  }

  assert.ok(past(body) <= beyond(bound) + 0.5, `${body.id} runs ${past(body)} past its box`);

  // The short labels' bound keeps them in their bodies, as drawn.
  if (!which.html && which.theme === "redux" && SHORT.includes(body.id)) {
    assert.equal(outside(body), false, `${body.id} stays in its body`);
    assert.equal(leaves(bound), false, `${body.id} is bounded inside its body`);
  }
}

for (const [name, which] of Object.entries(CASES)) {
  test(`use case label geometry is bounded in Chromium: ${name}`, async () => {
    const source = sourceOf(which);
    const paint = await drawn(source);
    const model = await modelled(source, which, paint.font);

    assert.equal(paint.bodies.length, model.size, "every use case body is drawn");

    for (const body of paint.bodies) {
      bounded(body, model.get(body.id), which);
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
