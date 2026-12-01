import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "yaml";
import { resolveViewer } from "../../src/mermaid/contrast/viewer.ts";
import type { RuleOptions } from "../../src/types.ts";
import { diagramNames } from "./paths.ts";

// The Viewer Profile each diagram comparison is measured with. A comparison
// without an entry in examples/viewer-profiles.yml uses the default github
// profile; an entry names an existing folder and resolves as the contrast
// policies would resolve it, or loading fails.

export type ViewerOptions = Pick<RuleOptions, "viewer" | "host">;

export async function viewerProfiles(root: string): Promise<Readonly<Record<string, ViewerOptions>>> {
  const parsed: unknown = parse(await readFile(join(root, "examples", "viewer-profiles.yml"), "utf8")) ?? {};

  if (typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new TypeError("viewer-profiles.yml must map example folders to viewer options");
  }

  const names = new Set(await diagramNames(root));

  for (const [name, options] of Object.entries(parsed as Record<string, ViewerOptions>)) {
    if (!names.has(name)) {
      throw new TypeError(`viewer-profiles.yml names an unknown example: ${name}`);
    }

    resolveViewer(options);
  }

  return parsed as Record<string, ViewerOptions>;
}

// The comparisons grouped by the profile they share, so documents that join
// several comparisons are only built from ones measured the same way.
export function byProfile(
  names: readonly string[],
  profiles: Readonly<Record<string, ViewerOptions>>,
): { options: ViewerOptions; names: string[] }[] {
  const groups = new Map<string, { options: ViewerOptions; names: string[] }>();

  for (const name of names) {
    const options = profiles[name] ?? {};
    const key = JSON.stringify(options);
    const group = groups.get(key) ?? { options, names: [] };

    group.names.push(name);
    groups.set(key, group);
  }

  return [...groups.values()];
}
