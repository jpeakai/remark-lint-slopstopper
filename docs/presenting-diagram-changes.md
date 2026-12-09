# Presenting a diagram change

A reviewer approves a diagram change from one richdocs page that shows the change as it renders and as it is written.
Use it when requested to evidence and explain a pull request change of a Mermaid diagram, such as an example's `diagram-fixed.md`.

## The page

Show one diagram per page, and nothing else, in this order:

1. **Before rendering:** the before MermaidJS syntax in a `mermaid` Markdown Code Fence, so richdocs draws it live.
2. **After rendering:** the after MermaidJS syntax, drawn the same way.
3. **What changed:** a `diff` Code Fence of `diff -u` between the two, with labels naming each revision, such as `before (main)` and `after (PR #114)`.
4. **Before syntax** and **After syntax:** each in full, so a reviewer can copy either.

Give each rendering its own heading, as richdocs requires one visual per section.
Open the page with one or two sentences naming each revision and the checks each one passes.

## Build it

Take each version of the file from git, so the page shows committed revisions rather than the working tree:

```sh
mkdir -p tmp/review
git show main:path/to/diagram-fixed.md > tmp/review/before.md
git show HEAD:path/to/diagram-fixed.md > tmp/review/after.md
awk '/^```mermaid/{f=1;next}/^```$/{f=0}f' tmp/review/before.md > tmp/review/before.mmd
awk '/^```mermaid/{f=1;next}/^```$/{f=0}f' tmp/review/after.md > tmp/review/after.mmd
diff -u --label "before (main)" --label "after (HEAD)" tmp/review/before.mmd tmp/review/after.mmd > tmp/review/change.diff
```

Assemble the page from those files, then gate and render it with the richdocs skill:

```sh
uv run --no-project {SKILLS_ROOT}/richdocs/scripts/structure.py tmp/review/page.md --fix-headings
uv run --no-project {SKILLS_ROOT}/richdocs/scripts/md2html.py tmp/review/page.md --lint-config > tmp/review/lint-config.json
node dist/cli.js tmp/review/page.md --config tmp/review/lint-config.json
uv run --no-project {SKILLS_ROOT}/richdocs/scripts/md2html.py tmp/review/page.md --out tmp/richdocs/review
uv run --no-project {SKILLS_ROOT}/richdocs/scripts/serve.py tmp/richdocs
```

## Read the results

- **A before diagram that fails the lint is evidence, not a defect in the page.**
  Report the finding and leave the before syntax as committed.
- **Check both modes yourself** with the page's light and dark toggle before sending the link.
- **The renderings show richdocs' canvas, not every host's.**
  Name any host the change was not rendered on.
