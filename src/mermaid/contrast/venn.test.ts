import assert from "node:assert/strict";
import { test } from "node:test";
import contrastTextBelowAa from "../../rules/mermaid/contrast-text-below-aa.ts";
import { analyzeMermaid } from "../analyze.ts";
import { extractStats } from "../parsing/statistics.ts";
import { analyzeSurfaces } from "./analysis.ts";
import { GITHUB_CANVAS } from "./theme.ts";

const TEXT = { rules: [contrastTextBelowAa.id] };
const fence = (body: string, config: Record<string, unknown> = {}) =>
  `\`\`\`mermaid\n---\nconfig: ${JSON.stringify(config)}\n---\nvenn-beta\n${body}\n\`\`\``;

// The source a finding points at.
const at = (source: string, finding: { start?: number }) => source.slice(finding.start ?? 0);

// The light-mode surfaces of a diagram on GitHub, by name.
async function surfaces(body: string, config: Record<string, unknown> = {}) {
  const source = `---\nconfig: ${JSON.stringify(config)}\n---\nvenn-beta\n${body}`;

  const analysis = await analyzeSurfaces(source, await extractStats(source), { name: "github", canvas: GITHUB_CANVAS });

  assert.deepEqual(analysis.unsupported, [], "the diagram is fully modelled");

  return analysis.surfaces.filter((surface) => surface.theme === "light");
}

test("a style statement's fill and colour are measured on the region it paints, at its line", async () => {
  const source = fence("set A: 10\nstyle A fill:#ffffff, color:#ffffff, fill-opacity:1");

  const findings = await analyzeMermaid(source, TEXT);

  assert.ok(
    findings.some(
      (f) =>
        f.message.startsWith("region A: text #ffffff") &&
        f.message.includes("1.00:1") &&
        at(source, f).startsWith("style A"),
    ),
    JSON.stringify(findings),
  );
  assert.ok(!findings.some((f) => /cannot be audited/.test(f.message)));
});

test("positioned text is measured on the region of its set and on an overlap", async () => {
  const body =
    'set Mobile: 70\nset Web: 65\nunion Mobile,Web: 25\ntext Mobile "app only"\ntext Mobile,Web "both"\nstyle Mobile,Web fill:#000000';

  const found = await surfaces(body, { themeVariables: { vennSetTextColor: "#000000" } });
  const named = (name: string) => found.filter((surface) => surface.name === name);

  assert.equal(named("text app only on Mobile").length, 1);
  assert.deepEqual(
    named("text both on Mobile|Web").map(({ foreground, background }) => [foreground, background]),
    [["#000000", "#000000"]],
  );
});

test("a style statement on a text's id colours that text", async () => {
  const source = fence('set Mobile: 70\ntext Mobile note["white"]\nstyle note color:#ffffff');

  const findings = await analyzeMermaid(source, TEXT);

  assert.ok(
    findings.some(
      (f) => f.message.startsWith("text white on Mobile: text #ffffff") && at(source, f).startsWith("style note"),
    ),
    JSON.stringify(findings),
  );
});

test("a label drawn before a circle that covers it is seen through that circle's fill", async () => {
  const body =
    "set A: 20\nset B: 20\nunion A,B: 8\nset C: 60\nunion A,C: 20\nunion B,C: 20\nunion A,B,C: 8\nstyle A fill:#ffffff, color:#000000\nstyle C fill:#000000, fill-opacity:0.9";
  const label = (await surfaces(body)).find((surface) => surface.name === "region A");

  assert.deepEqual([label?.foreground, label?.background], ["#000000", "#191919"]);
});

test("a word that overflows its cell is measured on every region and wide outline it reaches", async () => {
  const body =
    'set Mobile: 70\nset Web: 65\nunion Mobile,Web: 25\ntext Mobile "Mobileappandtabletcustomersworldwideeverywhere"\nstyle Web stroke-width:12';
  const names = (await surfaces(body)).map((surface) => surface.name).filter((name) => name.startsWith("text"));
  const prefix = "text Mobileappandtabletcustomersworldwideeverywhere on Mobile over";

  for (const cell of ["the page", "Mobile", "Mobile, Web", "Mobile, Web, the outline of Web"]) {
    assert.ok(names.includes(`${prefix} ${cell}`), `${cell} in ${names.join("; ")}`);
  }
});

test("debug outlines as wide as a backdrop are measured under the text they cross", async () => {
  const body =
    'set Mobile: 70\nset Web: 65\nunion Mobile,Web: 25\ntext Mobile "Mobileappandtabletcustomersworldwideeverywhere"';
  const names = (await surfaces(body, { venn: { width: 6400, height: 3600, useDebugLayout: true } })).map(
    (surface) => surface.name,
  );

  assert.ok(
    names.some((name) => name.includes("a debug cell")),
    names.join("; "),
  );
});

test("a layout venn.js may start at random is measured on every combination of circles", async () => {
  const body =
    "set A: 10\nset B: 13\nset C: 16\nset D: 19\nset E: 22\nunion A,B: 3\nunion A,C: 4\nunion B,C: 2\nunion C,D: 5\nunion A,D: 2\nunion D,E: 3\nunion B,E: 1";
  const regionA = (await surfaces(body)).filter((surface) => surface.name.startsWith("region A over"));

  assert.equal(regionA.length, 2 ** 5);
  assert.ok(regionA.some((surface) => surface.name === "region A over the page"));
  assert.ok(regionA.some((surface) => surface.name === "region A over A, B, C, D, E"));
});

test("style values the browser would not parse are reported, not guessed", async () => {
  for (const [style, reason] of [
    ["fill:nope", "Venn style fill:nope is not a CSS colour"],
    ["fill-opacity:half", "Venn style fill-opacity:half is not a number"],
  ]) {
    const findings = await analyzeMermaid(fence(`set A: 10\nstyle A ${style}`), TEXT);

    assert.ok(
      findings.some((f) => f.message.includes(`cannot be audited: ${reason}`)),
      JSON.stringify(findings),
    );
  }
});
