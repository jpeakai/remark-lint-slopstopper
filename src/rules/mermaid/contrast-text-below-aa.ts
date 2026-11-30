import { reportContrast } from "../../mermaid/contrast/policy.ts";
import { defineMermaidRule } from "../types.ts";

export default defineMermaidRule({
  id: "mermaid/contrast-text-below-aa",
  description: "Reports rendered text below 4.5:1 in either theme, or styling that cannot be audited",
  options: ["canvas", "viewer", "host"],
  reads: "surfaces",
  check: async (fence, _options, report) => reportContrast(await fence.surfaces(), report),
});
