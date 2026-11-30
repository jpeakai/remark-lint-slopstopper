import { reportConnectors } from "../../mermaid/contrast/connectors.ts";
import { defineMermaidRule } from "../types.ts";

export default defineMermaidRule({
  id: "mermaid/contrast-connectors-below-minimum",
  description:
    "Reports connecting lines and arrowheads below 3:1 in either theme, or connectors that cannot be audited",
  options: ["canvas", "viewer", "host"],
  reads: "surfaces",
  check: async (fence, _options, report) => reportConnectors(await fence.surfaces(), report),
});
