import assert from "node:assert/strict";
import { test } from "node:test";
import contrastTextBelowAa from "../../rules/mermaid/contrast-text-below-aa.ts";
import { analyzeMermaid } from "../analyze.ts";
import { extractStats } from "../parsing/statistics.ts";
import { analyzeSurfaces } from "./analysis.ts";
import { titleSurface } from "./surfaces.ts";
import type { ThemeVariables } from "./theme.ts";
import { GITHUB_CANVAS } from "./theme.ts";

test("title surfaces respect family colours, defaults and the host canvas", () => {
  const page = "#ffffff";
  const defaults = {
    cynefin: { labelColor: "#222222" },
    xyChart: { titleColor: "#333333", backgroundColor: "#eeeeee" },
  };
  const cases: [string, ThemeVariables, string, string][] = [
    ["pie", { pieTitleTextColor: "#111111" }, "#111111", page],
    ["venn", { titleColor: "#444444" }, "#444444", page],
    ["packet", { packet: { titleColor: "#555555" } }, "#555555", page],
    ["packet", {}, "black", page],
    ["treemap", { treemap: { titleColor: "#666666" } }, "#666666", page],
    ["treemap", { titleColor: "#777777" }, "#777777", page],
    ["cynefin", {}, "#222222", page],
    ["xychart", { xyChart: { titleColor: "#888888" } }, "#888888", "#eeeeee"],
    ["info", { textColor: "#999999" }, "#999999", page],
    ["journey", { textColor: "#aaaaaa", titleColor: "#000000" }, "#aaaaaa", page],
    ["timeline", { textColor: "#bbbbbb", titleColor: "#000000" }, "#bbbbbb", page],
    ["ishikawa", { textColor: "#cccccc", titleColor: "#000000" }, "#cccccc", page],
    ["wardley", { wardley: { axisTextColor: "#dddddd", backgroundColor: "#123456" } }, "#dddddd", "#123456"],
  ];

  for (const [kind, vars, foreground, background] of cases) {
    assert.deepEqual(titleSurface(kind, vars, defaults, page), { foreground, background }, kind);
  }
});

function fenced(source: string): string {
  return (
    "```mermaid\n---\nconfig:\n  themeVariables:\n    textColor: '#ffffff'\n    mainBkg: '#ffffff'\n    edgeLabelBackground: '#ffffff'\n---\n" +
    source +
    "\n```"
  );
}

test("block spacer cells are omitted while labelled edges still receive contrast checks", async () => {
  const source = 'block-beta\ncolumns 3\na["A"] space b["B"]\na-- "Connects" -->b';

  const findings = await analyzeMermaid(fenced(source), { rules: [contrastTextBelowAa.id] });

  assert(!findings.some((finding) => /cannot be audited|cannot parse/.test(finding.message)));
  assert(findings.some((finding) => finding.message.startsWith("edge labels:") && finding.message.includes("1.00:1")));
  assert(!findings.some((finding) => finding.message.startsWith("space:")));
});

test("unknown architecture icons audit their rendered fallback text in both themes", async () => {
  const findings = await analyzeMermaid(fenced("architecture-beta\nservice api(missing)[API]"), {
    rules: [contrastTextBelowAa.id],
  });
  const icons = findings.filter((finding) => finding.message.startsWith("icon missing:"));

  assert.equal(icons.length, 2);
  assert(icons.some((finding) => finding.message.includes("light theme (4.42:1")));
  assert(icons.some((finding) => finding.message.includes("dark theme (4.42:1")));
});

test("nested C4 boundaries resolve inherited backgrounds and include the diagram title", async () => {
  const source =
    'C4Context\ntitle Nested context\nSystem_Boundary(outer,"Outer") {\nSystem_Boundary(inner,"Inner") {\nSystem(app,"Application")\n}\n}\nPerson(user,"User")\nRel(user,app,"Uses")';

  const findings = await analyzeMermaid(fenced(source), { rules: [contrastTextBelowAa.id] });

  assert(!findings.some((finding) => /cannot be audited|cannot parse/.test(finding.message)));
  assert(findings.some((finding) => finding.message.startsWith("outer:") && finding.message.includes("#0d1117")));
  assert(findings.some((finding) => finding.message.startsWith("inner:") && finding.message.includes("#0d1117")));
  assert(findings.some((finding) => finding.message.startsWith("C4 title:") && finding.message.includes("dark theme")));
});

const surfacesOf = async (source: string) =>
  (
    await analyzeSurfaces(source, await extractStats(source), { name: "github", canvas: GITHUB_CANVAS })
  ).surfaces.filter((surface) => surface.theme === "light");

test("a block composite's label shows only where no child covers the composite's centre", async () => {
  const covered = await surfacesOf('block-beta\n  block:grp["Store"]\n    a["Shelf"]\n  end');

  const between = await surfacesOf('block-beta\n  block:grp["Store"]\n    a["Shelf"] b["Bin"]\n  end');

  assert.ok(!covered.some((surface) => surface.name === "Store"));
  assert.ok(between.some((surface) => surface.name === "Store"));
});

test("an edge under a translucent mindmap node is a possible backdrop, not a certain one", async () => {
  const surfaces = await surfacesOf(
    "---\nconfig:\n  themeVariables:\n    cScale1: '#1e3a8acc'\n---\nmindmap\n  root((Orders))\n    Picking",
  );
  const picking = surfaces.filter((surface) => surface.name === "Picking");

  assert.deepEqual(
    picking.map((surface) => Boolean(surface.possible)),
    [false, true],
  );
});
