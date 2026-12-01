import assert from "node:assert/strict";
import { test } from "node:test";
import { facesOf } from "./text-extent.ts";
import { beyond, bodyLabel, clearance, type LabelSpec, leaves, placedBefore } from "./usecase-geometry.ts";

// Widths below are worked by hand from text-extent.ts's advances, in
// thousandths of an em, with its tenth to spare: O 787 and k 592 make "Ok"
// 1.379 ems, so 24.27 units at 16 and 18.20 at 12; M is 843, so 14.837 at 16.

const spec = (overrides: Partial<LabelSpec>): LabelSpec => ({
  label: "Ok",
  shape: "usecaseEllipse",
  html: false,
  look: "neo",
  rootSize: 16,
  labelSize: 12,
  wrap: 120,
  minWidth: 120,
  ...overrides,
});

const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.01, `${actual} ≠ ${expected}`);

test("an SVG label starts at its body's centre, in an ellipse sized for the minimum width", () => {
  const body = bodyLabel(spec({}));
  const [glyphs] = body.glyphs;

  assert.equal(body.form, "ellipse");
  assert.equal(body.rx, 80);
  assert.equal(body.ry, 32);
  assert.equal(glyphs?.left, 0);
  close(glyphs?.right ?? 0, 24.27);

  assert.equal(leaves(body), false);
  assert.equal(beyond(body), 0);
});

test("an HTML label is centred in its body, in the use case font", () => {
  const [glyphs] = bodyLabel(spec({ html: true })).glyphs;

  close(glyphs?.left ?? 0, -9.1);
  close(glyphs?.right ?? 0, 9.1);

  assert.equal(glyphs?.top, -9);
});

test("an SVG word wider than the wrapping width breaks to fill its lines and runs past its body", () => {
  const body = bodyLabel(spec({ label: "M".repeat(20) }));

  // 20 Ms are 296.7 units: three lines of at most 120, each 1.1 ems apart.
  assert.equal(body.glyphs[0]?.right, 120);
  assert.equal(body.ry, ((2 * 1.1 + 1.5) * 16) / 2 + 20);
  assert.equal(leaves(body), true);

  // The laid-out box runs from -80 to 120, centred on the body: 20 past it.
  assert.equal(beyond(body), 20);
});

test("a rectangle pads its label by its look's padding", () => {
  assert.equal(bodyLabel(spec({ shape: "rect" })).rx, 76);
  assert.equal(bodyLabel(spec({ shape: "rect", look: "classic" })).rx, 80);
  assert.equal(bodyLabel(spec({ shape: "rect", look: "classic" })).ry, 22);
  assert.equal(leaves(bodyLabel(spec({ shape: "rect", label: "M".repeat(20) }))), true);
});

test("a folded stereotype is a first line of the label", () => {
  assert.equal(bodyLabel(spec({ stereotype: "Core" })).ry, ((1.1 + 1.5) * 16) / 2 + 20);
});

test("a business label sits in the minimum width, with its stereotype above it", () => {
  const body = bodyLabel(spec({ shape: "usecaseBusiness", stereotype: "Core" }));
  const [label, stereotype] = body.glyphs;

  assert.equal(body.glyphs.length, 2);
  assert.equal(label?.left, -60);
  assert.equal(stereotype?.top, label?.top);
  assert.equal(leaves(body), false);

  // A use case font larger than the root font grows the label from its corner.
  const grown = bodyLabel(spec({ shape: "usecaseBusiness", label: "M".repeat(6), labelSize: 32 }));

  assert.ok(Math.abs((grown.glyphs[0]?.right ?? 0) - (-60 + 89.0208 * 2)) < 0.01);
  assert.equal(bodyLabel(spec({ shape: "usecaseBusiness", html: true })).glyphs.length, 1);
});

test("a wide outline's inner edge is the body shrunk by half its width", () => {
  const body = bodyLabel(spec({ label: "M".repeat(4) }));

  // Four Ms are 59.3 units: their corner at half a line, 12, is inside the
  // ellipse of 80 by 32 and its inset by 4, but past its inset by 10.
  assert.equal(leaves(body), false);
  assert.equal(leaves(body, 4), false);
  assert.equal(leaves(body, 10), true);
  assert.equal(leaves(body, 80), true);
});

test("the clearance is the boundary's inset, or half the tightest layout spacing", () => {
  assert.equal(clearance([]), 23);
  assert.equal(clearance([50, 20]), 9);
});

const parent = (boundary: Record<string, string>) => (id: string) => boundary[id];
const links = [
  { start: "Buyer", end: "Pay" },
  { start: "Pay", end: "Track" },
  { start: "Track", end: "Ship" },
  { start: "Gift", end: "Gift" },
];

test("left to right, the shapes leading to a node are placed before it; right to left, those it leads to", () => {
  assert.deepEqual([...placedBefore("Track", parent({}), links, "LR")].sort(), ["Buyer", "Pay"]);
  assert.deepEqual([...placedBefore("Track", parent({}), links, "RL")], ["Ship"]);
  assert.deepEqual([...placedBefore("Track", parent({}), links, "TB")], []);
});

test("a cycle lets the layout reverse an edge, so nothing is placed before", () => {
  const cycle = [...links, { start: "Ship", end: "Buyer" }];

  assert.deepEqual([...placedBefore("Track", parent({}), cycle, "LR")], []);
});

test("a boundary no edge crosses is laid out across its diagram's direction", () => {
  const inside = parent({ Pay: "shop", Track: "shop" });
  const own = [{ start: "Pay", end: "Track" }];

  assert.deepEqual([...placedBefore("Track", inside, own, "LR")], []);
  assert.deepEqual([...placedBefore("Track", inside, own, "TB")], ["Pay"]);
  assert.deepEqual([...placedBefore("Track", inside, links, "LR")].sort(), ["Buyer", "Pay"]);
});

const REDUX = facesOf('"Recursive Variable", arial, sans-serif');
const DEFAULT = facesOf('"trebuchet ms", verdana, arial, sans-serif');

test("a short SVG label is bounded by its ink in its faces, and stays in a body any font would leave", () => {
  const track = spec({ label: "Track parcel", rootSize: 14 });

  // Chromium draws "Track parcel" in Arial at 14 from 0 to 76.5, inside an
  // ellipse of 80 by 28; the widest advances run it to 95.
  assert.equal(leaves(bodyLabel(track)), true);

  const body = bodyLabel({ ...track, faces: REDUX });

  assert.equal(body.rx, 80);
  close(body.ry, ((906 + 212) / 1000) * 14 * 0.5 - 0.5 + 20);

  assert.equal(body.glyphs.length, 11);
  assert.equal(leaves(body), false);
  assert.ok(Math.max(...body.glyphs.map((glyph) => glyph.right)) < 80);
});

test("a short SVG label may be drawn in any face its stack names, so Verdana takes Pay order past a rectangle", () => {
  // Verdana's "Pay order" advances 4.828 ems, 77 units at 16, past the neo
  // rectangle's half width of 76, and 68 at 14, inside it.
  assert.equal(leaves(bodyLabel(spec({ label: "Pay order", shape: "rect", faces: DEFAULT }))), true);
  assert.equal(leaves(bodyLabel(spec({ label: "Pay order", shape: "rect", rootSize: 14, faces: DEFAULT }))), false);
});

test("a label wider than the minimum width, with a stereotype, or outside its faces keeps the widest-advance bound", () => {
  for (const label of ["Ship every order to every customer", "café"]) {
    assert.equal(bodyLabel(spec({ label, faces: DEFAULT })).glyphs.length, 1, label);
  }

  assert.equal(bodyLabel(spec({ stereotype: "Core", faces: DEFAULT })).glyphs.length, 1);
});

test("an SVG label draws an authored <br> as text, on one line", () => {
  assert.equal(bodyLabel(spec({ label: "a<br/>b" })).ry, (1.5 * 16) / 2 + 20);
  assert.equal(bodyLabel(spec({ label: "a<br/>b", html: true })).ry, (2 * 1.5 * 12) / 2 + 20);
});

test("a business use case's SVG stereotype wraps at the wrapping width; as HTML it does not", () => {
  const stereotype = "Corestereotypeverylongname";
  const svg = bodyLabel(spec({ shape: "usecaseBusiness", label: "Refund", stereotype }));
  const html = bodyLabel(spec({ shape: "usecaseBusiness", label: "Refund", stereotype, html: true }));

  assert.equal(svg.rx, 80);
  assert.ok(html.rx > 80);
});
