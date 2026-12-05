import { cp, mkdir, mkdtemp, realpath, stat } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";

// What every Harness shares about one repair run: the skills it stages and the
// run directory holding its report, renders, scratch and the Harness's own files.

// Resolve each --skill path to a real skill folder with a unique name.
export async function selectedSkills(paths: readonly string[]): Promise<string[]> {
  const sources = await Promise.all(paths.map((path) => realpath(resolve(path))));
  const names = new Set<string>();

  for (const source of sources) {
    if (!(await stat(join(source, "SKILL.md"))).isFile()) {
      throw new Error(`Expected a skill folder: ${source}`);
    }

    const name = basename(source);

    if (names.has(name)) {
      throw new Error(`Duplicate skill folder name: ${name}`);
    }

    names.add(name);
  }

  return sources;
}

// A new run directory: the requested one, or tmp/<harness>-runs/run-*.
export async function createRunDir(root: string, harness: string, requested?: string): Promise<string> {
  if (requested) {
    const dir = resolve(requested);

    await mkdir(dirname(dir), { recursive: true });
    await mkdir(dir, { mode: 0o700 });

    return dir;
  }

  const runs = join(root, "tmp", `${harness}-runs`);

  await mkdir(runs, { recursive: true });

  return mkdtemp(join(runs, "run-"));
}

// Copy each skill into dest/<name>, frozen for the run, and list its SKILL.md.
export async function copySkills(dest: string, sources: readonly string[]): Promise<string[]> {
  const skills: string[] = [];

  for (const source of sources) {
    const target = join(dest, basename(source));

    await cp(source, target, { recursive: true, dereference: true });
    skills.push(join(target, "SKILL.md"));
  }

  return skills;
}
