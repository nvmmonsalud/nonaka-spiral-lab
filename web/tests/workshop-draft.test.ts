import { describe, expect, it } from "vitest";
import {
  createDraft,
  parseDraft,
  serializeDraft,
} from "../src/lib/workshop/draft";

describe("workshop artifact", () => {
  it("round trips all fields", () => {
    const draft = {
      ...createDraft(),
      task: "Sort mail",
      actions: "Sort by team",
      rationale: "Reduce delay",
      escalation: "Ask lead",
      sources: "Office guide",
      reviewer: "Reviewer",
      reviewDate: "2024-02-29",
      status: "reviewed" as const,
      prediction: "Faster",
      practiceResult: "completed" as const,
      followUpDate: "2024-03-01",
    };
    expect(parseDraft(serializeDraft(draft))).toEqual(draft);
  });
  it("rejects malformed schema, types, enum values, unknown keys and oversized input", () => {
    const draft = createDraft();
    const missing: Partial<typeof draft> = { ...draft };
    delete missing.task;
    for (const value of [
      { ...draft, version: 3 },
      { ...draft, task: 3 },
      { ...draft, status: "approved" },
      { ...draft, practiceResult: "passed" },
      { ...draft, extra: "" },
      missing,
    ]) {
      expect(() => parseDraft(JSON.stringify(value))).toThrow();
    }
    expect(() => parseDraft("x".repeat(100001))).toThrow();
  });
  it("rejects duplicate keys even when escaped", () => {
    const json = serializeDraft(createDraft());
    expect(() => parseDraft(json.replace('"task":', '"task":"first","task":'))).toThrow();
    expect(() =>
      parseDraft(
        json.replace('\"task\":', '\"task\": \"first\", \"ta\\u0073k\":'),
      ),
    ).toThrow();
  });
  it("counts a single leading BOM toward the input limit and rejects a second", () => {
    const base = JSON.stringify(createDraft());
    const draft = { ...createDraft(), task: "あ".repeat(99_999 - base.length) };
    const input = "\uFEFF" + JSON.stringify(draft);
    expect(input).toHaveLength(100_000);
    const value = parseDraft(input);
    expect(value).toEqual(draft);
    expect(parseDraft(serializeDraft(value))).toEqual(value);
    expect(() => parseDraft("\uFEFF" + JSON.stringify({ ...draft, task: draft.task + "あ" }))).toThrow();
    expect(() => parseDraft("\uFEFF\uFEFF" + base)).toThrow();
  });
  it.each([99_999, 100_000, 100_001])("checks %i normalized units even when v2 grows on escaping", (size) => {
    // A lone UTF-16 surrogate in saved text takes six units in JSON.stringify.
    const draft = { ...createDraft(), task: "\ud800" };
    draft.task += "x".repeat(size - JSON.stringify(draft).length);
    const json = JSON.stringify(draft);
    const input = json.replace("\\ud800", "\ud800");
    expect(input).toHaveLength(size - 5);
    if (size > 100_000) {
      expect(() => parseDraft(input)).toThrow();
      expect(() => serializeDraft(draft)).toThrow();
    } else {
      const value = parseDraft(input);
      expect(value).toEqual(draft);
      expect(serializeDraft(value)).toBe(json);
      expect(parseDraft(serializeDraft(value))).toEqual(value);
    }
  });
  it("requires complete review and real dates", () => {
    expect(() =>
      parseDraft(JSON.stringify({ ...createDraft(), status: "reviewed" })),
    ).toThrow();
    expect(() =>
      parseDraft(
        JSON.stringify({ ...createDraft(), reviewDate: "2023-02-29" }),
      ),
    ).toThrow();
    expect(() =>
      parseDraft(
        JSON.stringify({ ...createDraft(), followUpDate: "2024-13-01" }),
      ),
    ).toThrow();
  });
});
