.PHONY: adr-audit ci site site-serve site-assets

# A recipe that fails leaves no half-written target behind, such as a partial download.
.DELETE_ON_ERROR:

# Keep tool caches inside the checkout, including when run from a fresh shell.
export UV_CACHE_DIR := $(CURDIR)/node_modules/.cache/uv
export UV_PROJECT_ENVIRONMENT := $(CURDIR)/node_modules/.cache/docs-venv
export TMPDIR := $(CURDIR)/node_modules/.cache/tmp
export BUN_INSTALL_CACHE_DIR := $(CURDIR)/node_modules/.cache/bun
export npm_config_cache := $(CURDIR)/node_modules/.cache/npm

# The adr skill's audit, fetched from the skill's repository at a pinned commit.
ADR_SKILL_REF := 5ea8e62452a3232365f65f541dcc2495a0706b78
ADR_SKILL_URL := https://raw.githubusercontent.com/jpeakai/skills/$(ADR_SKILL_REF)/skills/adr/scripts
ADR_SKILL_DIR := node_modules/.cache/adr-skill/$(ADR_SKILL_REF)
AUDIT := uv run --locked --only-group adr python $(ADR_SKILL_DIR)/adr_audit.py
MKDOCS := uv run --locked --only-group docs mkdocs

$(ADR_SKILL_DIR)/%.py: | tooling-dirs
	mkdir -p $(ADR_SKILL_DIR)
	curl --fail --silent --show-error --location --output $@ $(ADR_SKILL_URL)/$*.py

# Audit the decision records: ids, structure, relations, supersession marked both
# ways, edits to accepted records and the agent-file wiring. Fails on a red finding.
adr-audit: $(ADR_SKILL_DIR)/adr_audit.py $(ADR_SKILL_DIR)/okf_render.py
	$(AUDIT) .

# Audit the decision records, then assert nothing is left uncommitted.
ci: adr-audit
	@test -z "$$(git status --porcelain)" || { \
		git status --short; \
		echo "ERROR: the tree is dirty - commit the changes"; \
		exit 1; }

.PHONY: tooling-dirs
tooling-dirs:
	mkdir -p $(TMPDIR) $(UV_CACHE_DIR)

site-assets: | tooling-dirs
	bun build docs-site/diagrams.js --outdir tmp/site-assets --target browser --splitting --minify
	cp node_modules/mermaid/LICENSE tmp/site-assets/mermaid-LICENSE.txt
	cp node_modules/mermaid/dist/mermaid.min.js tmp/site-assets/mermaid.min.js

site: site-assets
	$(MKDOCS) build --strict --config-file docs-site/mkdocs.yml

site-serve: site-assets
	$(MKDOCS) serve --config-file docs-site/mkdocs.yml
