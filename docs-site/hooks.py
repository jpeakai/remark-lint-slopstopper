"""Expose canonical repository documents without maintaining a second copy.

Files under docs/, including the decision records in docs/adrs/, never become site pages;
links to them, and to any other unpublished repository file, open on GitHub.
A repository link to a site page (docs-site/docs/X, or a diagram comparison
folder under examples/diagrams/) becomes a local link on the site."""

from pathlib import Path, PurePosixPath
import posixpath
import re
from urllib.parse import urlsplit

from mkdocs.structure.files import File
import yaml

ROOT = Path(__file__).resolve().parent.parent
DIAGRAMS = ROOT / "examples" / "diagrams"
REPOSITORY = "https://github.com/jpeakai/remark-lint-slopstopper"
# Each canonical repository document and the site page it is published as.
ROOT_PAGES = {
    "README.md": "README.md",
    "RULES.md": "RULES.md",
    "src/rules/README.md": "internals/write-a-rule.md",
    "src/mermaid/README.md": "internals/mermaid.md",
    "src/mermaid/splitting/README.md": "internals/split-planning.md",
}
# The repository document behind each published page, to resolve its relative links.
REPOSITORY_SOURCES = {page: source for source, page in ROOT_PAGES.items()}

# Navigation label for each diagram family, in the order the groups appear.
FAMILIES = {
    "flowchart": "Flowchart", "sequenceDiagram": "Sequence", "erDiagram": "Entity relationship",
    "classDiagram": "Class", "stateDiagram": "State", "architecture": "Architecture", "block": "Block",
    "C4Context": "C4", "eventmodeling": "Event modeling", "gantt": "Gantt", "journey": "User journey",
    "kanban": "Kanban", "mindmap": "Mindmap", "quadrantChart": "Quadrant chart", "radar": "Radar",
    "requirementDiagram": "Requirement", "sankey": "Sankey", "swimlane": "Swimlane", "timeline": "Timeline",
    "treemap": "Treemap", "treeView": "Tree view", "venn": "Venn",
}

# Prose example pages, grouped as RULES.md groups the prose policies; the first
# page also answers the retired examples/prose/ URL.
PROSE = (
    ("Sentences", "examples/prose/sentences.md"),
    ("Lists", "examples/prose/lists.md"),
    ("Punctuation", "examples/prose/punctuation.md"),
)


def site_page(relative):
    """The site page a repository path is published as, if any."""
    if relative in ROOT_PAGES:
        return ROOT_PAGES[relative]
    if relative.startswith("docs-site/docs/"):
        return relative.removeprefix("docs-site/docs/")
    parts = PurePosixPath(relative).parts
    if len(parts) >= 3 and parts[:2] == ("examples", "diagrams"):
        return f"examples/{parts[2]}.md"
    return None


def source_links(markdown, page_uri, published):
    """Point links at published pages locally and route other repo files to the source."""
    source = REPOSITORY_SOURCES.get(page_uri, page_uri)

    def replace(match):
        target = match.group(1)
        parsed = urlsplit(target)
        if parsed.scheme or parsed.netloc or not parsed.path or parsed.path.startswith("/"):
            return match.group(0)
        absolute = ((ROOT / source).parent / parsed.path).resolve()
        try:
            relative = absolute.relative_to(ROOT).as_posix()
        except ValueError:
            raise ValueError(f"Link leaves the repository: {source}: {target}")
        suffix = f"#{parsed.fragment}" if parsed.fragment else ""
        page = site_page(relative) or relative
        if page in published:
            return f"]({posixpath.relpath(page, posixpath.dirname(page_uri) or '.')}{suffix})"
        if not absolute.exists():
            raise ValueError(f"Missing link target: {source}: {target}")
        kind = "tree" if absolute.is_dir() else "blob"
        return f"]({REPOSITORY}/{kind}/main/{relative}{suffix})"

    return re.sub(r"\]\(([^\s)]+)\)", replace, markdown)


def on_files(files, config):
    for source, page in ROOT_PAGES.items():
        files.append(File.generated(config, page, content=(ROOT / source).read_text()))
    # The subsystem pages were first published at their repository paths.
    for page, retired in (("write-a-rule", "src/rules"), ("mermaid", "src/mermaid"), ("split-planning", "src/mermaid/splitting")):
        target = "../" * (retired.count("/") + 1) + f"internals/{page}/"
        files.append(File.generated(config, f"{retired}/index.html", content=redirect(target, "Internals")))
    add_examples(files, config)
    for asset in sorted((ROOT / "tmp/site-assets").iterdir()):
        files.append(File.generated(config, f"assets/{asset.name}", content=asset.read_bytes()))
    return files


def family(folder):
    """The diagram family of a comparison folder, which must have a navigation label."""
    name = folder.name.split("--", 1)[0].split("-", 1)[1]
    if name not in FAMILIES:
        raise ValueError(f"Add a navigation label for diagram family {name!r} to FAMILIES")
    return name


def by_family(folders):
    groups = {name: [] for name in FAMILIES}
    for folder in folders:
        groups[family(folder)].append(folder)
    return [(FAMILIES[name], members) for name, members in groups.items() if members]


def title(folder):
    return (folder / "diagram.md").read_text().splitlines()[0].removeprefix("# ")


def example_folders():
    return sorted(path for path in DIAGRAMS.iterdir()
                  if path.is_dir() and re.match(r"^\d{2}-", path.name))


def material_examples():
    """Comparisons measured with the mkdocs-material Viewer Profile."""
    profiles = yaml.safe_load((ROOT / "examples" / "viewer-profiles.yml").read_text()) or {}
    return {name for name, options in profiles.items() if options.get("viewer") == "mkdocs-material"}


def example_panel(path, side):
    source = path.read_text()
    body = source.split("\n", 1)[1].strip()
    # A comparison measured as Material paints it is drawn by Material itself.
    if path.parent.name not in material_examples():
        body = re.sub(r"^```mermaid\s*$", "```example-mermaid", body, flags=re.MULTILINE)
    body = re.sub(r"^(#{1,4}) ", r"##\1 ", body, flags=re.MULTILINE)
    return f'<section class="example-panel" markdown>\n\n## {side}\n\n{body}\n\n</section>'


def example_page(folder, previous, following):
    title = (folder / "diagram.md").read_text().splitlines()[0].removeprefix("# ")
    aspect = folder.name.split("--", 2)[2].replace("-", " ")
    links = ["[All examples](index.md)"]
    for label, name in (("Previous", previous), ("Next", following)):
        if name:
            links.append(f"[{label}]({name}.md)")
    downloads = []
    for side, file in (("before", "diagram.md"), ("after", "diagram-fixed.md")):
        downloads.append(f'[Download {side} Markdown](../assets/examples/{folder.name}/{file}.txt)'
                         f'{{ download="{file}" }}')
    return f"""---
hide:
  - toc
---

# {title}

{' · '.join(links)}

Demonstrates **{aspect}**.

{' · '.join(downloads)}

<div class="example-grid" markdown>

{example_panel(folder / 'diagram.md', 'Before')}

{example_panel(folder / 'diagram-fixed.md', 'After')}

</div>
"""


def add_examples(files, config):
    folders = example_folders()
    for position, folder in enumerate(folders):
        path = f"examples/{folder.name}.md"
        previous = folders[position - 1].name if position else None
        following = folders[position + 1].name if position + 1 < len(folders) else None
        files.append(File.generated(config, path, content=example_page(folder, previous, following)))
        files.append(File.generated(config, f"examples/gallery/{folder.name}/index.html",
                                    content=redirect(f"../../{folder.name}/")))
        for name in ("diagram.md", "diagram-fixed.md"):
            files.append(File.generated(config, f"assets/examples/{folder.name}/{name}.txt",
                                        content=(folder / name).read_bytes()))
    files.append(File.generated(config, "examples/gallery/index.html", content=redirect("../")))
    files.append(File.generated(config, "examples/mermaid/index.html", content=redirect("../")))
    first = PurePosixPath(PROSE[0][1]).stem
    files.append(File.generated(config, "examples/prose/index.html", content=redirect(f"{first}/")))
    examples = next(section["Examples"] for section in config["nav"] if "Examples" in section)
    groups = [{label: [{title(folder): f"examples/{folder.name}.md"} for folder in members]}
              for label, members in by_family(folders)]
    examples[:] = ["examples/index.md", {"Prose": [{label: path} for label, path in PROSE]}, *groups]


def redirect(target, label="Examples"):
    return (f'<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url={target}">'
            f'<title>{label}</title><a href="{target}">Open {label.lower()}</a>')


PICTURE = re.compile(
    r'<picture>\s*<source media="\(prefers-color-scheme: dark\)" srcset="(?P<dark>[^"]+)">\s*'
    r'<img src="(?P<light>[^"]+)"(?P<rest>[^>]*)>\s*</picture>'
)


def theme_pictures(markdown):
    """Swap a colour-scheme <picture> for Material's #only-dark and #only-light images.

    A <picture> follows the operating system's colour scheme, which GitHub also
    follows. The site's palette toggle sets its own scheme instead, which only
    Material's #only-dark and #only-light image fragments track.
    """
    return PICTURE.sub(
        lambda m: f'<img src="{m["dark"]}#only-dark"{m["rest"]}><img src="{m["light"]}#only-light"{m["rest"]}>',
        markdown,
    )


def on_page_markdown(markdown, page, files, **kwargs):
    markdown = source_links(markdown, page.file.src_uri, {file.src_uri for file in files})
    markdown = theme_pictures(markdown)
    # Repository documents embed site assets by their repository path so they also render on GitHub.
    root = "../" * page.url.count("/")
    markdown = markdown.replace('src="docs-site/docs/', f'src="{root}').replace('srcset="docs-site/docs/', f'srcset="{root}')
    if page.file.src_uri != "examples/index.md":
        return markdown
    sections = []
    for label, members in by_family(example_folders()):
        cards = [f"## {label}", "", '<div class="grid cards" markdown>', ""]
        for folder in members:
            aspect = folder.name.split("--", 2)[2].replace("-", " ")
            cards.extend([f'- **[{title(folder)}]({folder.name}.md)**', "", f'    {aspect.capitalize()}.', ""])
        cards.append('</div>')
        sections.append("\n".join(cards))
    return markdown + "\n\n" + "\n\n".join(sections)
