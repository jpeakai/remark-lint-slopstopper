import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "htmlparser2";
import { type Browser, chromium, type Page } from "playwright";
import { createDocument } from "../../src/document/context.ts";
import { fences } from "../../src/mermaid/markdown.ts";
import { canonicalExample, diagramDir, diagramName, diagramNames, ownedOutput } from "./paths.ts";

// Deterministic render verification for the diagram examples. A renderer can
// exit cleanly and still write an empty or truncated file, so every artifact
// is checked against the scenario matrix the parsed fences demand.

// The site renderer, pinned separately from the analysis engine.
const MERMAID_SITE = fileURLToPath(new URL("../../node_modules/mermaid/", import.meta.url));

export const THEMES = { light: "default", dark: "dark" } as const;
export const BACKGROUNDS = { white: "#ffffff", black: "#000000", transparent: "transparent" } as const;
export const FORMATS = ["png", "svg"] as const;

export type ThemeName = keyof typeof THEMES;
export type BackgroundName = keyof typeof BACKGROUNDS;
export type Format = (typeof FORMATS)[number];

// Comparisons must render; originals may fail on purpose, so their render
// errors are recorded as outcomes in a separate manifest instead.
export type ExampleSet = "comparison" | "original";

const SET_FILES: Record<ExampleSet, string> = { comparison: "diagram-fixed.md", original: "diagram.md" };

export interface DiagramSource {
  index: number;
  line: number;
  sha256: string;
  source: string;
}

export interface Scenario {
  id: string;
  example: string;
  fence: number;
  theme: ThemeName;
  background: BackgroundName;
  format: Format;
}

export interface Dimensions {
  width: number;
  height: number;
}

export interface Artifact extends Scenario, Dimensions {
  path: string;
  bytes: number;
}

export interface ScenarioFailure {
  scenario: string;
  reason: string;
}

export interface FileRecord {
  example: string;
  path: string;
  sha256: string;
  fences: Omit<DiagramSource, "source">[];
}

// The full matrix renders every theme on every background; the matched one
// renders each theme on its own page colour only, as a fast check.
export type Matrix = "full" | "matched";

const MATCHED: Record<ThemeName, BackgroundName> = { light: "white", dark: "black" };

export interface Manifest {
  set: ExampleSet;
  matrix: Matrix;
  renderer: { mermaid: string; browser: string };
  files: FileRecord[];
  expected: number;
  artifacts: Artifact[];
  renderErrors: ScenarioFailure[];
  failures: ScenarioFailure[];
}

export interface RenderOptions {
  set: ExampleSet;
  examples?: string[];
  out: string;
  executablePath?: string;
  matrix?: Matrix;

  // Each example has its own quota of this many milliseconds. One that runs
  // over has stalled: its browser is killed, its scenarios fail, and the next
  // example starts in a new browser.
  deadlineMs?: number;
}

// All 25 examples rendered alone in 1.1 to 4.9 seconds each. The renders that
// ran longer in eval Cells never finished, even after 10 minutes.
const EXAMPLE_DEADLINE_MS = 30_000;

const sha256 = (value: string | Uint8Array): string => createHash("sha256").update(value).digest("hex");

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function pngDimensions(bytes: Uint8Array): Dimensions {
  if (bytes.length < 24 || PNG_SIGNATURE.some((value, index) => bytes[index] !== value)) {
    throw new Error("not a PNG: the signature is missing");
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (String.fromCharCode(...bytes.subarray(12, 16)) !== "IHDR") {
    throw new Error("not a PNG: the first chunk is not IHDR");
  }

  const dimensions = { width: view.getUint32(16), height: view.getUint32(20) };

  if (!(dimensions.width && dimensions.height)) {
    throw new Error(`PNG has empty dimensions ${dimensions.width}x${dimensions.height}`);
  }

  return dimensions;
}

const LENGTH = /^\s*([0-9]*\.?[0-9]+)(px)?\s*$/;

export function svgDimensions(text: string): Dimensions {
  const root = parseDocument(text, { xmlMode: true }).children.find((node) => node.type === "tag") as
    | { name: string; attribs: Record<string, string | undefined> }
    | undefined;

  if (root?.name !== "svg") {
    throw new Error("not an SVG: the root element is not <svg>");
  }

  const { width, height, viewBox } = root.attribs;
  const absolute = [width, height].map((value) => LENGTH.exec(value ?? "")?.[1]);
  const box = viewBox
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  const [w, h] =
    absolute[0] && absolute[1] ? absolute.map(Number) : box?.length === 4 ? box.slice(2) : [Number.NaN, Number.NaN];

  if (!(Number(w) > 0 && Number(h) > 0)) {
    throw new Error(`SVG has no positive dimensions (width ${width}, height ${height}, viewBox ${viewBox})`);
  }

  return { width: Number(w), height: Number(h) };
}

export function diagramSources(markdown: string): DiagramSource[] {
  return fences(createDocument(markdown)).map((fence, index) => ({
    index: index + 1,
    line: markdown.slice(0, fence.start).split("\n").length,
    sha256: sha256(fence.value),
    source: fence.value,
  }));
}

export function scenarios(example: string, sources: readonly DiagramSource[], matrix: Matrix = "full"): Scenario[] {
  const backgrounds = (theme: ThemeName): BackgroundName[] =>
    matrix === "matched" ? [MATCHED[theme]] : (Object.keys(BACKGROUNDS) as BackgroundName[]);

  return sources.flatMap(({ index }) =>
    (Object.keys(THEMES) as ThemeName[]).flatMap((theme) =>
      backgrounds(theme).flatMap((background) =>
        FORMATS.map((format) => ({
          id: `${example}#${index}/${theme}/${background}/${format}`,
          example,
          fence: index,
          theme,
          background,
          format,
        })),
      ),
    ),
  );
}

export async function exampleNames(root: string, selection: readonly string[] = []): Promise<string[]> {
  const names = selection.length ? selection.map(diagramName) : await diagramNames(root);

  for (const name of names) {
    await canonicalExample(root, name);
  }

  if (!names.length) {
    throw new Error("No examples found");
  }

  return names;
}

interface Rendered {
  svg: string;
  png: Uint8Array;
}

const STAGE = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:transparent"><div id="stage" style="display:inline-block;padding:8px"></div></body></html>`;

async function renderScenario(
  page: Page,
  source: string,
  theme: ThemeName,
  background: BackgroundName,
): Promise<Rendered> {
  const svg = await page.evaluate(
    async ({ source, theme, colour }) => {
      const runtime = (globalThis as unknown as { mermaid: MermaidGlobal }).mermaid;
      const stage = document.getElementById("stage") as HTMLElement;

      stage.replaceChildren();
      stage.style.background = colour;
      runtime.initialize({ startOnLoad: false, theme, securityLevel: "strict" });

      const { svg } = await runtime.render(`render-${Date.now()}`, source);

      stage.innerHTML = svg;

      const root = stage.querySelector("svg") as SVGSVGElement;
      const box = root.getBBox();

      if (!(box.width > 0 && box.height > 0)) {
        throw new Error(`rendered SVG paints nothing (${box.width}x${box.height})`);
      }

      if (colour !== "transparent") {
        root.style.backgroundColor = colour;
      }

      return new XMLSerializer().serializeToString(root);
    },
    { source, theme: THEMES[theme], colour: BACKGROUNDS[background] },
  );
  const png = await page.locator("#stage").screenshot({ omitBackground: background === "transparent" });

  return { svg, png };
}

interface MermaidGlobal {
  initialize(config: Record<string, unknown>): void;
  render(id: string, source: string): Promise<{ svg: string }>;
}

const message = (error: unknown): string => (error instanceof Error ? error.message.split("\n")[0] : String(error));

async function newStage(browser: Browser, mermaidScript: string): Promise<Page> {
  const page = await browser.newPage({ deviceScaleFactor: 1 });

  await page.setContent(STAGE);
  await page.addScriptTag({ path: mermaidScript });

  return page;
}

async function writeArtifact(
  out: string,
  scenario: Scenario,
  bytes: Uint8Array | string,
): Promise<{ path: string; bytes: number }> {
  const path = join(
    out,
    scenario.example,
    `fence-${scenario.fence}--${scenario.theme}--${scenario.background}.${scenario.format}`,
  );

  await mkdir(join(out, scenario.example), { recursive: true });
  await writeFile(path, bytes, { flag: "wx" });

  return { path, bytes: (await stat(path)).size };
}

// Re-read every written file, so the manifest describes what is on disk.
async function verifyArtifact(path: string, format: Format): Promise<Dimensions> {
  const bytes = await readFile(path);

  if (!bytes.length) {
    throw new Error("artifact is empty");
  }

  return format === "png" ? pngDimensions(bytes) : svgDimensions(bytes.toString("utf8"));
}

const PLAYWRIGHT_INSTALL = "bunx playwright install chromium";

async function executable(path: string): Promise<boolean> {
  const found = await stat(path).catch(() => null);

  return (
    Boolean(found?.isFile()) &&
    (await access(path, constants.X_OK).then(
      () => true,
      () => false,
    ))
  );
}

// An explicitly configured browser is used or rejected, never replaced by
// another one. Without one, Playwright's installed Chromium must exist.
export async function resolveBrowser(explicit?: string): Promise<string> {
  if (explicit) {
    if (!(await executable(explicit))) {
      throw new Error(
        `Browser executable not found or not executable: ${explicit}. Point --browser or CHROME_PATH at an installed Chrome or Chromium, or unset both to use Playwright's Chromium.`,
      );
    }

    return explicit;
  }

  const installed = chromium.executablePath();

  if (!(await executable(installed))) {
    throw new Error(
      `No browser is available: Playwright's Chromium is not installed at ${installed}. Run ${PLAYWRIGHT_INSTALL}, or set --browser or CHROME_PATH to an installed Chrome or Chromium.`,
    );
  }

  return installed;
}

// Extra Chromium flags from CHROME_ARGS, space separated. A macOS sandbox that
// denies Mach service registration needs --single-process to launch at all.
export const browserArgs = (value = process.env.CHROME_ARGS): string[] =>
  (value ?? "").split(" ").filter((flag) => flag !== "");

// Every render launches its browser here. Playwright's own signal handlers
// close the browser gracefully before exiting, and an unresponsive browser
// never closes, so the process would ignore SIGTERM forever. Instead, while
// any render browser is open, a signal kills those browsers outright. It then
// ends the process with that signal, unless another listener, such as a
// running agent's, is there to settle it.
//
// Playwright does not expose a launched browser's process, and connecting to a
// browser server hangs under Bun, which runs the Shell. So launches take turns,
// and the one new browser child of this process is that launch's browser.
//
// A launch can hang too: S6 waited 28 minutes on one, and every later launch
// queued behind it. A launch past its deadline kills what it started.
export async function launchBrowser(
  executablePath?: string,
  deadlineMs: number = LAUNCH_DEADLINE_MS,
): Promise<Browser> {
  const turn = launches.then(async () => {
    const before = new Set(browserChildren());
    const launching = chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      args: browserArgs(),
      handleSIGINT: false,
      handleSIGTERM: false,
      handleSIGHUP: false,
    });
    const killStarted = () => {
      for (const pid of browserChildren().filter((each) => !before.has(each))) {
        killProcess(pid);
      }
    };

    const browser = await withinDeadline(launching, deadlineMs, "launch", killStarted).catch(async (error) => {
      // The late launch may start its browser only after the kill, so the
      // next launch waits for it to settle, a bounded wait, and kills again.
      await withinDeadline(
        launching.then((late) => late.close()),
        LAUNCH_SETTLE_MS,
        "late launch",
        killStarted,
      ).catch(() => undefined);
      killStarted();

      throw error;
    });
    const started = browserChildren().filter((pid) => !before.has(pid));

    if (started.length !== 1) {
      await browser.close();

      throw new Error(`Expected one new browser process for this launch, found ${started.length}`);
    }

    watchBrowser(browser, started[0] as number);

    return browser;
  });

  launches = turn.catch(() => undefined);

  return turn;
}

// A launch normally takes a second or two.
export const LAUNCH_DEADLINE_MS = 30_000;

// How long a late launch has to settle once its deadline has passed.
const LAUNCH_SETTLE_MS = 10_000;

// Settle work within a deadline, calling onLate first when it runs over.
async function withinDeadline<T>(work: Promise<T>, deadlineMs: number, what: string, onLate: () => void): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      onLate();
      reject(new Error(`the ${what} did not finish within ${deadlineMs / 1000}s`));
    }, deadlineMs);
  });

  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

// SIGKILL a process that may already be gone.
function killProcess(pid: number): void {
  try {
    process.kill(pid, "SIGKILL");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ESRCH") {
      throw error;
    }
  }
}

const SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
const openBrowsers = new Map<Browser, number>();
let launches: Promise<unknown> = Promise.resolve();

// This process's direct children running Chromium. Agents are children too,
// but none runs a Chromium executable.
function browserChildren(): number[] {
  const listed = spawnSync("ps", ["-o", "pid=,ppid=,comm=", "-A"], { encoding: "utf8" });

  if (listed.status !== 0) {
    throw new Error(`ps failed: ${listed.stderr}`);
  }

  return listed.stdout
    .split("\n")
    .map((line) => line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/))
    .filter((match): match is RegExpMatchArray => match !== null && Number(match[2]) === process.pid)
    .filter((match) => /chrom|Chrome/.test(match[3] ?? ""))
    .map((match) => Number(match[1]));
}

function watchBrowser(browser: Browser, pid: number): void {
  if (!openBrowsers.size) {
    for (const signal of SIGNALS) {
      process.on(signal, killOpenBrowsers);
    }
  }

  openBrowsers.set(browser, pid);
  browser.on("disconnected", () => forgetBrowser(browser));
}

function forgetBrowser(browser: Browser): void {
  openBrowsers.delete(browser);

  if (!openBrowsers.size) {
    for (const signal of SIGNALS) {
      process.removeListener(signal, killOpenBrowsers);
    }
  }
}

// Kill one browser's process without asking it to close, since an
// unresponsive browser never answers. Under Bun a killed browser may never
// report its disconnect, so it is forgotten here.
export function killBrowser(browser: Browser): void {
  const pid = openBrowsers.get(browser);

  if (pid !== undefined) {
    killProcess(pid);
  }

  forgetBrowser(browser);
}

function killOpenBrowsers(signal: NodeJS.Signals): void {
  for (const browser of openBrowsers.keys()) {
    killBrowser(browser);
  }

  for (const each of SIGNALS) {
    process.removeListener(each, killOpenBrowsers);
  }

  if (!process.listenerCount(signal)) {
    process.kill(process.pid, signal);
  }
}

const PREFLIGHT = "flowchart LR\n  Ready --> Render";

// A preflight normally finishes in seconds; S2 waited 90 minutes on two that
// never did.
export const PREFLIGHT_DEADLINE_MS = 60_000;

// Launch the browser and render one diagram through the site renderer, so a
// repair only starts once visual verification is known to work. A preflight
// past its deadline fails, and its browser is killed, never waited on.
export async function verifyRenderer(
  executablePath: string,
  deadlineMs: number = PREFLIGHT_DEADLINE_MS,
): Promise<Dimensions> {
  const browser = await launchBrowser(executablePath).catch((error: Error) => {
    throw new Error(`The renderer could not draw a test diagram with ${executablePath}: ${message(error)}`);
  });
  const draw = async () => {
    const page = await newStage(browser, join(MERMAID_SITE, "dist", "mermaid.min.js"));
    const rendered = await renderScenario(page, PREFLIGHT, "light", "white");

    svgDimensions(rendered.svg);

    return pngDimensions(rendered.png);
  };

  let late = false;

  try {
    return await withinDeadline(draw(), deadlineMs, "test render", () => {
      late = true;
      killBrowser(browser);
    });
  } catch (error) {
    throw new Error(`The renderer could not draw a test diagram with ${executablePath}: ${message(error)}`);
  } finally {
    if (!late) {
      await browser.close();
    }
  }
}

export async function renderExamples(root: string, options: RenderOptions): Promise<Manifest> {
  const names = await exampleNames(root, options.examples);
  const out = await ownedOutput(root, join(options.out, options.set));
  const mermaidScript = join(MERMAID_SITE, "dist", "mermaid.min.js");
  const { version: mermaid } = JSON.parse(await readFile(join(MERMAID_SITE, "package.json"), "utf8")) as {
    version: string;
  };
  const deadlineMs = options.deadlineMs ?? EXAMPLE_DEADLINE_MS;
  let browser: Browser | undefined = await launchBrowser(options.executablePath);
  let page: Page | undefined;
  const manifest: Manifest = {
    set: options.set,
    matrix: options.matrix ?? "full",
    renderer: { mermaid, browser: browser.version() },
    files: [],
    expected: 0,
    artifacts: [],
    renderErrors: [],
    failures: [],
  };

  try {
    for (const example of names) {
      const { sources, expected } = await readExample(root, example, manifest);

      // A late render may still record outcomes, so each example keeps its own
      // until it has finished.
      const drawn: Manifest = { ...manifest, artifacts: [], renderErrors: [], failures: [] };

      browser ??= await launchBrowser(options.executablePath);

      const open = browser;
      const draw = async () => {
        const stage = page ?? (await newStage(open, mermaidScript));

        await renderFile({ page: stage, out, manifest: drawn }, sources, expected);

        return stage;
      };

      const { done, late } = await drawInTime(draw(), deadlineMs, open);

      page = done;

      if (late) {
        // Its browser was killed, so the next example starts in a new one.
        browser = undefined;
        manifest.failures.push(...expected.map(({ id }) => ({ scenario: id, reason: late })));
      } else {
        manifest.artifacts.push(...drawn.artifacts);
        manifest.renderErrors.push(...drawn.renderErrors);
        manifest.failures.push(...drawn.failures);
      }
    }
  } finally {
    await browser?.close();
  }

  return finishManifest(manifest, out);
}

// Wait for one example's render. Past its deadline its browser is killed and
// the reason returned; any other error is thrown.
async function drawInTime(
  work: Promise<Page>,
  deadlineMs: number,
  browser: Browser,
): Promise<{ done?: Page; late?: string }> {
  let killed = false;

  try {
    return {
      done: await withinDeadline(work, deadlineMs, "render", () => {
        killed = true;
        killBrowser(browser);
      }),
    };
  } catch (error) {
    if (killed) {
      return { late: message(error) };
    }

    throw error;
  }
}

// Record an example's file in the manifest and list the scenarios it needs.
async function readExample(root: string, example: string, manifest: Manifest) {
  const path = join(diagramDir(root, example), SET_FILES[manifest.set]);
  const markdown = await readFile(path, "utf8");
  const sources = diagramSources(markdown);
  const expected = scenarios(example, sources, manifest.matrix);

  manifest.files.push({
    example,
    path: relative(root, path),
    sha256: sha256(markdown),
    fences: sources.map(({ source: _, ...record }) => record),
  });
  manifest.expected += expected.length;

  if (!sources.length) {
    manifest.failures.push({ scenario: example, reason: `${relative(root, path)} has no Mermaid fences` });
  }

  return { sources, expected };
}

async function finishManifest(manifest: Manifest, out: string): Promise<Manifest> {
  const accounted = accountedScenarios(manifest);

  if (accounted !== manifest.expected) {
    manifest.failures.push({
      scenario: "matrix",
      reason: `expected ${manifest.expected} scenario outcomes, accounted for ${accounted}`,
    });
  }

  await writeFile(join(out, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, { flag: "wx" });

  return manifest;
}

// Every expected scenario ends as an artifact, a named failure or, for
// originals, a render error standing for both formats of its scenario.
const accountedScenarios = (manifest: Manifest): number =>
  manifest.artifacts.length +
  manifest.failures.filter((failure) => failure.scenario.includes("#")).length +
  manifest.renderErrors.length * FORMATS.length;

interface Job {
  page: Page;
  out: string;
  manifest: Manifest;
}

// One browser render serves every format of a fence, theme and background.
function renderGroups(expected: readonly Scenario[]): Map<string, Scenario[]> {
  const groups = new Map<string, Scenario[]>();

  for (const scenario of expected) {
    const key = scenario.id.slice(0, scenario.id.lastIndexOf("/"));

    groups.set(key, [...(groups.get(key) ?? []), scenario]);
  }

  return groups;
}

async function renderFile(job: Job, sources: readonly DiagramSource[], expected: readonly Scenario[]): Promise<void> {
  for (const [key, group] of renderGroups(expected)) {
    const [first] = group;
    const source = first && sources[first.fence - 1];

    if (first && source) {
      await renderGroup(job, key, source.source, group as [Scenario, ...Scenario[]]);
    }
  }
}

async function renderGroup(job: Job, key: string, source: string, group: [Scenario, ...Scenario[]]): Promise<void> {
  const { theme, background } = group[0];
  let rendered: Rendered;

  try {
    rendered = await renderScenario(job.page, source, theme, background);
  } catch (error) {
    const reason = message(error);

    if (job.manifest.set === "original") {
      job.manifest.renderErrors.push({ scenario: key, reason });
    } else {
      job.manifest.failures.push(...group.map((scenario) => ({ scenario: scenario.id, reason })));
    }

    return;
  }

  for (const scenario of group) {
    await recordArtifact(job, scenario, rendered);
  }
}

async function recordArtifact({ out, manifest }: Job, scenario: Scenario, rendered: Rendered): Promise<void> {
  try {
    const written = await writeArtifact(out, scenario, scenario.format === "png" ? rendered.png : rendered.svg);
    const dimensions = await verifyArtifact(written.path, scenario.format);

    manifest.artifacts.push({ ...scenario, ...written, path: relative(out, written.path), ...dimensions });
  } catch (error) {
    manifest.failures.push({ scenario: scenario.id, reason: message(error) });
  }
}
