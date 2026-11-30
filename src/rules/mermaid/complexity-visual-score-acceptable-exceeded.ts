import { reportComplexity } from "../../mermaid/complexity/policy.ts";
import { defineMermaidRule } from "../types.ts";

export default defineMermaidRule({
  id: "mermaid/complexity-visual-score-acceptable-exceeded",
  description: "Reports a diagram whose visual complexity score exceeds its budget, with a verified split plan",
  options: ["preset", "complexity"],
  reads: "statistics",
  check: (fence, options, report) => reportComplexity(fence.source, fence.stats, options, report),
});
