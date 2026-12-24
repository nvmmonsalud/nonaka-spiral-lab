import { describe, expect, test } from "vitest";
import { createDraft, parseDraft, serializeDraft } from "../src/lib/workshop/draft";

describe("workshop migration", () => {
  test("migrates main v1 without losing observations and requires a fresh review", () => {
    const legacy = { version: 1, task: "Task", conditions: "Conditions", observations: "Legacy observations", sources: "Source", reviewer: "Reviewer", status: "reviewed" };
    const migrated = parseDraft(JSON.stringify(legacy));
    expect(migrated).toMatchObject({ version: 2, task: "Task", observations: "Legacy observations", reviewer: "Reviewer", status: "draft" });
    expect(parseDraft(serializeDraft(migrated))).toEqual(migrated);
  });
  test("migrates expanded snapshot v1 including its reviewed state and practice", () => {
    const legacy: Record<string, unknown> = { ...createDraft(), version: 1, task: "Task", actions: "Action", rationale: "Why", escalation: "Help", sources: "Source", reviewer: "Reviewer", reviewDate: "2026-11-01", status: "reviewed", prediction: "Prediction", practiceResult: "completed" };
    delete legacy.observations;
    expect(parseDraft(JSON.stringify(legacy))).toMatchObject({ version: 2, status: "reviewed", prediction: "Prediction", practiceResult: "completed" });
  });
  test("rejects invalid legacy reviewed state rather than silently accepting it", () => {
    expect(() => parseDraft(JSON.stringify({ version: 1, task: "", conditions: "", observations: "", sources: "", reviewer: "", status: "reviewed" }))).toThrow();
  });
});

describe("v2 field contracts", () => {
  const base = createDraft();
  for (const field of Object.keys(base)) {
    test(`rejects missing ${field}`, () => {
      const input: Record<string, unknown> = { ...base };
      delete input[field];
      expect(() => parseDraft(JSON.stringify(input))).toThrow();
    });
  }
  for (const field of Object.keys(base).filter((key) => key !== "version")) {
    test.each([null, 12, {}, []])(`rejects invalid ${field}: %s`, (value) => {
      expect(() => parseDraft(JSON.stringify({ ...base, [field]: value }))).toThrow();
    });
  }
  test("preserves untrusted text as text", () => {
    const value = { ...base, observations: "<script>alert('text')</script>\nOther" };
    expect(parseDraft(serializeDraft(value))).toEqual(value);
  });
  test("enforces input and output size limits", () => {
    const json = JSON.stringify(base);
    expect(parseDraft(json + " ".repeat(100_000 - json.length))).toEqual(base);
    expect(() => parseDraft(json + " ".repeat(100_001 - json.length))).toThrow();
    expect(() => serializeDraft({ ...base, task: "x".repeat(100_000) })).toThrow();
  });
});
