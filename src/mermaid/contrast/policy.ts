import type { MermaidReport } from "../../rules/types.ts";
import type { AnalyzedSurface, SurfaceAnalysis, UnsupportedStyling } from "./analysis.ts";
import { compositeOver, wcagRatio } from "./colors.ts";

const TEXT_AA = 4.5;

// A Host Default Surface passes within this fraction of its target: the
// viewer's theme sets its colours and no fence styling corrects them for both
// modes (SLOP-0054).
export const HOST_DEFAULT_TOLERANCE = 0.05;

const textTarget = (surface: AnalyzedSurface): number =>
  surface.hostDefault ? TEXT_AA * (1 - HOST_DEFAULT_TOLERANCE) : TEXT_AA;

export function reportContrast(analysis: SurfaceAnalysis, report: MermaidReport): void {
  for (const surface of analysis.surfaces.filter((item) => item.kind !== "connector")) {
    checkText(surface, report);
  }

  for (const unsupported of analysis.unsupported.filter((item) => item.scope !== "connector")) {
    reportUnsupported(unsupported, report);
  }
}

function reportUnsupported({ reason, selector, line }: UnsupportedStyling, report: MermaidReport): void {
  // No styling change makes an out-of-scope diagram auditable.
  if (/ (?:is|are) out of scope$/.test(reason)) {
    report(
      `Contrast cannot be audited: ${reason}. Check by eye that its text reaches 4.5:1 in both light and dark themes.`,
      line,
    );

    return;
  }

  if (selector === undefined) {
    report(
      `Contrast cannot be audited: ${reason}. Replace unsupported styling with explicit supported Mermaid colors, then verify text reaches 4.5:1 in both light and dark themes.`,
      line,
    );

    return;
  }

  report(
    `Contrast cannot be audited for ${selector}: ${reason}. Use supported colors and verify both light and dark themes.`,
    line,
  );
}

function checkText(surface: AnalyzedSurface, report: MermaidReport): void {
  const foreground = compositeOver(surface.foreground, surface.background);
  const ratio = wcagRatio(foreground, surface.background);

  if (ratio >= textTarget(surface)) {
    return;
  }

  report(
    `${surface.name}: text ${surface.foreground} resolves to ${foreground} on ${surface.background} in the ${surface.theme} theme (${ratio.toFixed(2)}:1 < 4.5:1). Change the text color OR its background fill until this label reaches at least 4.5:1 in BOTH light and dark themes. Recheck both themes after editing.`,
    surface.line ?? 1,
  );
}
