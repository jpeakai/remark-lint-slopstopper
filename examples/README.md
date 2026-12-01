# Diagram examples

Each numbered folder under `diagrams/` contains an original `diagram.md` and an editable `diagram-fixed.md`.
Names follow `{NN}-{diagram-type}--{example-name}--{demonstrated-aspect}`.
The documentation site groups the same folders by diagram type and shows each pair on its own page.

Originals deliberately exercise complexity, contrast, compatibility and style isolation.
The comparison files are reviewable examples, not a promise that every policy passes.
Each remaining diagram finding must fit the example's Finding Budget in [finding-budgets.yml](finding-budgets.yml), which names its rule, surface, theme, allowance and reason.
A finding without a budget, or over its allowance, fails the package checks; fewer findings pass.
Every comparison currently passes Strict Validation, which allows no budget at all; `bun run check` runs it.

Each comparison is measured with the default `github` Viewer Profile unless [viewer-profiles.yml](viewer-profiles.yml) names another.
A `mkdocs-material` entry records this site's Host Anchors, and the render tests fail when they drift from the built site.
The site draws such a comparison with Material's own Mermaid renderer.

A comparison keeps its original's diagram family.
A Portable Translation to another family needs an entry in [translations.yml](translations.yml).
Its fact check must find every label, relationship, order and number of the original.

Each comparison is accepted on its own evidence by `bun run accept:examples`, which writes an Acceptance Record per example; see the [runner guide](scripts/README.md#accept-comparisons).
The site uses Mermaid 12.2.0; the package's analysis engine keeps its separately pinned version.

Use **jpai-essentials:mermaidjs-diagrams** from the **jpeakai/skills** plugin for repair and styling guidance.
The [repair prompt](fix-prompt.md) explains how to preserve diagram facts and verify changes.
See the [runner guide](scripts/README.md) to select a local copy of that skill.

| Diagram type | Example | Original | Comparison |
| --- | --- | --- | --- |
| flowchart | Shop architecture | [Before](diagrams/01-flowchart--shop-architecture--overview-detail-splitting/diagram.md) | [After](diagrams/01-flowchart--shop-architecture--overview-detail-splitting/diagram-fixed.md) |
| flowchart | Loan underwriting decisions | [Before](diagrams/02-flowchart--loan-underwriting-decisions--decision-flow-splitting/diagram.md) | [After](diagrams/02-flowchart--loan-underwriting-decisions--decision-flow-splitting/diagram-fixed.md) |
| flowchart | Unreadable label | [Before](diagrams/03-flowchart--unreadable-label--text-against-node-fills/diagram.md) | [After](diagrams/03-flowchart--unreadable-label--text-against-node-fills/diagram-fixed.md) |
| flowchart | Clean diagram after the failure | [Before](diagrams/04-flowchart--clean-diagram-after-the-failure--styles-between-diagrams/diagram.md) | [After](diagrams/04-flowchart--clean-diagram-after-the-failure--styles-between-diagrams/diagram-fixed.md) |
| flowchart | Legacy returns routing | [Before](diagrams/05-flowchart--legacy-returns-routing--legacy-flowchart-theme-colours/diagram.md) | [After](diagrams/05-flowchart--legacy-returns-routing--legacy-flowchart-theme-colours/diagram-fixed.md) |
| flowchart | Regional order routing | [Before](diagrams/06-flowchart--regional-order-routing--elk-flowchart-theme-colours/diagram.md) | [After](diagrams/06-flowchart--regional-order-routing--elk-flowchart-theme-colours/diagram-fixed.md) |
| sequenceDiagram | Checkout authorization sequence | [Before](diagrams/07-sequenceDiagram--checkout-authorization-sequence--sequence-participants-messages/diagram.md) | [After](diagrams/07-sequenceDiagram--checkout-authorization-sequence--sequence-participants-messages/diagram-fixed.md) |
| sequenceDiagram | Purchase delivery return and refund lifecycle | [Before](diagrams/08-sequenceDiagram--purchase-delivery-return-and-refund-lifecycle--ordered-sequence-phases/diagram.md) | [After](diagrams/08-sequenceDiagram--purchase-delivery-return-and-refund-lifecycle--ordered-sequence-phases/diagram-fixed.md) |
| erDiagram | Order storage relationships | [Before](diagrams/09-erDiagram--order-storage-relationships--entity-labels-attribute-rows/diagram.md) | [After](diagrams/09-erDiagram--order-storage-relationships--entity-labels-attribute-rows/diagram-fixed.md) |
| erDiagram | Checkout ledger storage detail | [Before](diagrams/10-erDiagram--checkout-ledger-storage-detail--entity-rows-recoverable-detail/diagram.md) | [After](diagrams/10-erDiagram--checkout-ledger-storage-detail--entity-rows-recoverable-detail/diagram-fixed.md) |
| classDiagram | Order domain classes | [Before](diagrams/11-classDiagram--order-domain-classes--class-labels-member-rows/diagram.md) | [After](diagrams/11-classDiagram--order-domain-classes--class-labels-member-rows/diagram-fixed.md) |
| classDiagram | Legacy inventory interfaces | [Before](diagrams/12-classDiagram--legacy-inventory-interfaces--interface-labels/diagram.md) | [After](diagrams/12-classDiagram--legacy-inventory-interfaces--interface-labels/diagram-fixed.md) |
| architecture | Checkout infrastructure | [Before](diagrams/13-architecture--checkout-infrastructure--architecture-groups-services/diagram.md) | [After](diagrams/13-architecture--checkout-infrastructure--architecture-groups-services/diagram-fixed.md) |
| block | Order worker stages | [Before](diagrams/14-block--order-worker-stages--block-labels/diagram.md) | [After](diagrams/14-block--order-worker-stages--block-labels/diagram-fixed.md) |
| C4Context | Checkout system context | [Before](diagrams/15-C4Context--checkout-system-context--portable-system-context-view/diagram.md) | [After](diagrams/15-C4Context--checkout-system-context--portable-system-context-view/diagram-fixed.md) |
| eventmodeling | Order placement event model | [Before](diagrams/16-eventmodeling--order-placement-event-model--ui-command-event-read-model-cards/diagram.md) | [After](diagrams/16-eventmodeling--order-placement-event-model--ui-command-event-read-model-cards/diagram-fixed.md) |
| gantt | Warehouse rollout schedule | [Before](diagrams/17-gantt--warehouse-rollout-schedule--gantt-task-labels/diagram.md) | [After](diagrams/17-gantt--warehouse-rollout-schedule--gantt-task-labels/diagram-fixed.md) |
| journey | Buyer returns journey | [Before](diagrams/18-journey--buyer-returns-journey--journey-tasks-actors/diagram.md) | [After](diagrams/18-journey--buyer-returns-journey--journey-tasks-actors/diagram-fixed.md) |
| kanban | Checkout release work | [Before](diagrams/19-kanban--checkout-release-work--kanban-columns-cards/diagram.md) | [After](diagrams/19-kanban--checkout-release-work--kanban-columns-cards/diagram-fixed.md) |
| mindmap | Fulfilment readiness checklist | [Before](diagrams/20-mindmap--fulfilment-readiness-checklist--mindmap-branches/diagram.md) | [After](diagrams/20-mindmap--fulfilment-readiness-checklist--mindmap-branches/diagram-fixed.md) |
| quadrantChart | Checkout improvement prioritisation | [Before](diagrams/21-quadrantChart--checkout-improvement-prioritisation--quadrant-labels/diagram.md) | [After](diagrams/21-quadrantChart--checkout-improvement-prioritisation--quadrant-labels/diagram-fixed.md) |
| radar | Fulfilment capability comparison | [Before](diagrams/22-radar--fulfilment-capability-comparison--radar-axes-legend-labels/diagram.md) | [After](diagrams/22-radar--fulfilment-capability-comparison--radar-axes-legend-labels/diagram-fixed.md) |
| requirementDiagram | Reservation safety requirements | [Before](diagrams/23-requirementDiagram--reservation-safety-requirements--requirement-nodes/diagram.md) | [After](diagrams/23-requirementDiagram--reservation-safety-requirements--requirement-nodes/diagram-fixed.md) |
| sankey | Order disposition volumes | [Before](diagrams/24-sankey--order-disposition-volumes--flow-labels-volumes/diagram.md) | [After](diagrams/24-sankey--order-disposition-volumes--flow-labels-volumes/diagram-fixed.md) |
| swimlane | Returns responsibility lanes | [Before](diagrams/25-swimlane--returns-responsibility-lanes--swimlane-headers-tasks/diagram.md) | [After](diagrams/25-swimlane--returns-responsibility-lanes--swimlane-headers-tasks/diagram-fixed.md) |
| timeline | Checkout migration milestones | [Before](diagrams/26-timeline--checkout-migration-milestones--timeline-sections-events/diagram.md) | [After](diagrams/26-timeline--checkout-migration-milestones--timeline-sections-events/diagram-fixed.md) |
| treemap | Monthly fulfilment costs | [Before](diagrams/27-treemap--monthly-fulfilment-costs--nested-treemap-labels/diagram.md) | [After](diagrams/27-treemap--monthly-fulfilment-costs--nested-treemap-labels/diagram-fixed.md) |
| treeView | Checkout repository ownership | [Before](diagrams/28-treeView--checkout-repository-ownership--portable-ownership-hierarchy/diagram.md) | [After](diagrams/28-treeView--checkout-repository-ownership--portable-ownership-hierarchy/diagram-fixed.md) |
| venn | Buyer channel overlap | [Before](diagrams/29-venn--buyer-channel-overlap--set-intersection-labels/diagram.md) | [After](diagrams/29-venn--buyer-channel-overlap--set-intersection-labels/diagram-fixed.md) |
| stateDiagram | Legacy payment lifecycle | [Before](diagrams/30-stateDiagram--legacy-payment-lifecycle--state-diagram-labels/diagram.md) | [After](diagrams/30-stateDiagram--legacy-payment-lifecycle--state-diagram-labels/diagram-fixed.md) |
| stateDiagram | Reservation lifecycle | [Before](diagrams/31-stateDiagram--reservation-lifecycle--composite-state-surfaces/diagram.md) | [After](diagrams/31-stateDiagram--reservation-lifecycle--composite-state-surfaces/diagram-fixed.md) |
| sequenceDiagram | Warehouse pick confirmation, on Material | [Before](diagrams/32-sequenceDiagram--warehouse-pick-confirmation--material-palette-arrowheads/diagram.md) | [After](diagrams/32-sequenceDiagram--warehouse-pick-confirmation--material-palette-arrowheads/diagram-fixed.md) |

The [grouped-sequence original](sequence-box-contrast.md) and [comparison](sequence-box-contrast-fixed.md) exercise participant backgrounds and message gaps.
Runnable remark configurations and `sample.md` demonstrate this package's public entry points.
