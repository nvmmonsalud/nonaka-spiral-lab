import { describe, expect, it } from "vitest";
import { exportGuidedNotes, GUIDED_NOTES_SCHEMA } from "../src/lib/guided-notes";
import { importReplay } from "../src/lib/run-config";
import { DEFAULT_PARAMS } from "../src/lib/sim-config";
import { ENGINE_VERSION } from "../src/lib/simulation";

describe("guided notes export", () => {
  const notes = ["Feedback is the bottleneck", "Agents stalled at E", ""];

  it("keeps the three notes with the run they describe", () => {
    const doc = JSON.parse(exportGuidedNotes(notes, { params: DEFAULT_PARAMS, seed: 912, comparison: null }, "ja"));
    expect(doc).toMatchObject({
      schema: GUIDED_NOTES_SCHEMA, version: 1, language: "ja", comparison: null,
      notes: { predict: "Feedback is the bottleneck", observe: "Agents stalled at E", compare: "" },
      replay: { seed: 912, engineVersion: ENGINE_VERSION, initial: DEFAULT_PARAMS },
    });
  });

  it("writes a replay block that imports as a replay on its own", () => {
    const doc = JSON.parse(exportGuidedNotes(notes, { params: DEFAULT_PARAMS, seed: 7, comparison: null }, "en"));
    expect(importReplay(JSON.stringify(doc.replay), 1)).toEqual({ ok: true, value: { params: DEFAULT_PARAMS, seed: 7 } });
  });

  it("includes run B's levers while comparing and rejects levers that are out of range", () => {
    const comparison = { ...DEFAULT_PARAMS, feedbackRate: 0.1 };
    expect(JSON.parse(exportGuidedNotes(notes, { params: DEFAULT_PARAMS, seed: 7, comparison }, "en")).comparison).toEqual(comparison);
    expect(() => exportGuidedNotes(notes, { params: DEFAULT_PARAMS, seed: 7, comparison: { ...comparison, humans: 99 } }, "en")).toThrow(RangeError);
    expect(() => exportGuidedNotes(notes, { params: { ...DEFAULT_PARAMS, agents: -1 }, seed: 7, comparison: null }, "en")).toThrow(RangeError);
  });

  it("keeps note text exactly, including markup and line breaks, and tolerates missing notes", () => {
    const tricky = ["<img src=x onerror=alert(1)>", "line 1\nline 2 \"quoted\"", "日本語のメモ"];
    expect(Object.values(JSON.parse(exportGuidedNotes(tricky, { params: DEFAULT_PARAMS, seed: 1, comparison: null }, "en")).notes)).toEqual(tricky);
    expect(JSON.parse(exportGuidedNotes([], { params: DEFAULT_PARAMS, seed: 1, comparison: null }, "en")).notes).toEqual({ predict: "", observe: "", compare: "" });
  });
});
