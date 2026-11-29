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
    expect(() =>
      parseDraft(
        json.replace('\"task\":', '\"task\": \"first\", \"ta\\u0073k\":'),
      ),
    ).toThrow();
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
