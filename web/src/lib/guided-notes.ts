import { exportReplay, type LinkLocale } from "./run-config";
import { validateParams } from "./sim-config";
import type { SimParams } from "./spiral-engine";

export const GUIDED_NOTES_SCHEMA = "nonaka-spiral-lab/guided-notes";

export interface GuidedRun {
  params: SimParams;
  seed: number;
  /** Run B's levers while Compare is on, otherwise null. Run B shares run A's seed. */
  comparison: SimParams | null;
}

/**
 * The guided workshop's three notes together with the run they were written about.
 *
 * `replay` is exactly what Export JSON writes, so the levers, seed and engine
 * version that produced the observations travel with them; saved on its own, that
 * block imports as a replay. Nothing here is a snapshot of a running simulation.
 */
export function exportGuidedNotes(notes: readonly string[], run: GuidedRun, language: LinkLocale): string {
  const [predict = "", observe = "", compare = ""] = notes;
  let comparison: SimParams | null = null;
  if (run.comparison) {
    const checked = validateParams(run.comparison);
    if (!checked.ok) throw new RangeError(checked.error);
    comparison = checked.value;
  }
  return `${JSON.stringify({
    schema: GUIDED_NOTES_SCHEMA,
    version: 1,
    language,
    notes: { predict, observe, compare },
    replay: JSON.parse(exportReplay(run.params, run.seed)),
    comparison,
  }, null, 2)}\n`;
}
