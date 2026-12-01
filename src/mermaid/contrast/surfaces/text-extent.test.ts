import assert from "node:assert/strict";
import { test } from "node:test";
import { textWidth, wrappedLines } from "./text-extent.ts";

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
