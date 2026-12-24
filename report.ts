/*
 * REPORT · what the client receives.
 * This renders the analysis findings into a concise Markdown report.
 * The format is:
 *   1. Verdict – a short headline summarizing performance.
 *   2. Key numbers – inflow, outflow, net change for each period.
 *   3. Evidence – links or references that back the numbers.
 */
export type Findings = {
  title: string; // verdict headline
  points: string[]; // key numbers or summary statements
  evidence: string[]; // URLs or citations supporting the points
  data?: unknown; // optional raw data for debugging (not shown in report)
};

/**
 * Render a Findings object as Markdown.
 * The verdict (title) is shown first as a level‑2 heading.
 * Each point is listed as a bullet, followed by its evidence if provided.
 * Evidence items are also shown as sub‑bullets under the corresponding point.
 */
export function render(f: Findings): string {
  const lines: string[] = [];
  // Verdict
  lines.push(`## Verdict: ${f.title}`);
  lines.push("");
  // Numbers / summary
  if (f.points.length) {
    f.points.forEach((p, i) => {
      lines.push(`- ${p}`);
      // If there is evidence for this point, add it as a sub‑bullet
      if (f.evidence[i]) {
        lines.push(`  - ${f.evidence[i]}`);
      }
    });
    lines.push("");
  }
  // Remaining evidence that does not map to a point
  if (f.evidence.length > f.points.length) {
    lines.push("### Evidence");
    lines.push("");
    f.evidence.slice(f.points.length).forEach(e => {
      lines.push(`- ${e}`);
    });
  }
  return lines.join("\n");
}
