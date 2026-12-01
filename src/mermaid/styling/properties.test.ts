import assert from "node:assert/strict";
import { test } from "node:test";
import { inlinedPropertiesOf } from "./properties.ts";

test("a renderer that appends !important drops a declaration already marked !important", () => {
  const styles = ["fill:#ffffff", "color:#b91c1c !important", "stroke:#000000 !IMPORTANT"];

  assert.deepEqual(inlinedPropertiesOf(styles, true), { fill: "#ffffff" });
});

test("a dropped declaration leaves an earlier valid one in place", () => {
  assert.deepEqual(inlinedPropertiesOf(["color:#111111", "color:#b91c1c !important"], true), { color: "#111111" });
});

test("a renderer that inlines styles as written keeps an !important value", () => {
  assert.deepEqual(inlinedPropertiesOf(["color:#b91c1c !important,fill:rgba(0, 0, 0, 0.5)"], false), {
    color: "#b91c1c",
    fill: "rgba(0, 0, 0, 0.5)",
  });
});
