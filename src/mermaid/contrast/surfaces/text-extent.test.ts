import assert from "node:assert/strict";
import { test } from "node:test";
import { facesOf, inkOf, textWidth, wrappedLines } from "./text-extent.ts";

test("text is as wide as its widest advances with a tenth to spare, and other characters an em", () => {
  // The widest advances, in thousandths of an em: Verdana M 843 and space 352, Trebuchet MS i 285.
  assert.equal(Math.round(textWidth("Mi M", 1000)), Math.round((843 + 285 + 352 + 843) * 1.1));
  assert.equal(Math.round(textWidth("日本", 20)), 44);
  assert.equal(textWidth("", 20), 0);
});

test("wrapped text breaks at spaces only when the next word would not fit", () => {
  assert.equal(wrappedLines("one two three", 10, 1000), 1);
  assert.equal(wrappedLines("one two three", 10, 30), 3);
  assert.equal(wrappedLines("Mobileappandtabletcustomers", 10, 30), 1);
  assert.equal(wrappedLines("  spaced  out  ", 10, 1000), 1);
});

test("a font stack draws in each face it names up to Arial, passing over a web font no viewer loads", () => {
  assert.equal(facesOf('"trebuchet ms", verdana, arial, sans-serif')?.length, 3);
  assert.equal(facesOf('"Recursive Variable", arial, sans-serif')?.length, 1);
  assert.equal(facesOf("Arial, Roboto")?.length, 1);

  // A font with no face, or a generic family before Arial, may draw anything.
  assert.equal(facesOf("Roboto, arial"), undefined);
  assert.equal(facesOf("verdana, sans-serif"), undefined);
  assert.equal(facesOf(""), undefined);
});

test("a line's ink is each character's ink about its pen, which advances by each character", () => {
  const [arial] = facesOf("arial") ?? [];

  assert.ok(arial);

  // From Arial and Liberation Sans, in thousandths of an em, rounded outward:
  // T advances 611 with ink from 22 to 591 up to 716; y advances 500 with ink
  // from 2 to 498, from 211 below the baseline to 529 above; a space advances
  // 278; l advances 223 with ink from 64 to 156 up to 725.
  const run = inkOf("Ty l", 100, arial);
  const near = (actual: number | undefined, expected: number) =>
    assert.ok(Math.abs((actual ?? Number.NaN) - expected) < 1e-9, `${actual} ≠ ${expected}`);

  near(run?.advance, 161.2);

  assert.equal(run?.ink.length, 3);
  near(run?.ink[0]?.right, 59.1);
  near(run?.ink[1]?.left, 61.3);
  near(run?.ink[1]?.bottom, 21.1);
  near(run?.ink[2]?.left, 145.3);
  near(run?.ink[2]?.top, -72.5);

  assert.equal(inkOf("café", 10, arial), undefined);
});
