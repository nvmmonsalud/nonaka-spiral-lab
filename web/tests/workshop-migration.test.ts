import { describe, expect, test } from "vitest";
import { createDraft, parseDraft, serializeDraft, type WorkshopDraft } from "../src/lib/workshop/draft";

const shared = {
  task: 'カード🃏 "青"\n\\見本', conditions: "Desk only", sources: "Synthetic guide", reviewer: "Reviewer",
};
const main = { version: 1, ...shared, observations: "Legacy observations", status: "reviewed" };
const expanded = {
  version: 1, ...shared, cues: "Shape", alternatives: "Color", actions: "Sort", rationale: "Practice",
  exceptions: "Blanks", escalation: "Ask", reviewDate: "2024-02-29", status: "reviewed",
  prediction: "Fast", observation: "Slow", reflection: "Repeat", practiceResult: "completed",
  followUpDate: "2024-03-01", followUpNotes: "New cards",
} as const;
const migratedMain: WorkshopDraft = { ...createDraft(), ...shared, observations: main.observations, version: 2, status: "draft" };
const migratedExpanded = { ...expanded, version: 2, observations: "" } as const;

function expectAccepted(input: string, expected: WorkshopDraft) {
  const value = parseDraft(input);
  expect(value).toEqual(expected);
  expect(parseDraft(serializeDraft(value))).toEqual(value);
}

describe("workshop migration", () => {
  test("migrates main v1 without losing observations and requires a fresh review", () => {
    expectAccepted(JSON.stringify(main), migratedMain);
  });
  test("migrates expanded snapshot v1 including its reviewed state and practice", () => {
    expectAccepted(JSON.stringify(expanded), migratedExpanded);
  });
  test("does not discard actions from a mixed main v1", () => {
    const mixed = JSON.stringify({ ...main, actions: "Keep this step" });
    expect(() => parseDraft(mixed)).toThrow();
  });
  test.each([
    ["an extra main key", { ...main, extra: "" }],
    ["cues in place of conditions", { ...main, conditions: undefined, cues: "" }],
    ["non-string observations", { ...main, observations: null }],
    ["an invalid main status", { ...main, status: "approved" }],
    ["expanded v1 with observations", { ...expanded, observations: "Both shapes" }],
    ["an extra expanded key", { ...expanded, extra: "" }],
    ["an unknown key in place of prediction", { ...expanded, prediction: undefined, extra: "" }],
    ["an invalid practice result", { ...expanded, practiceResult: "passed" }],
  ])("rejects %s", (_, value) => {
    expect(() => parseDraft(JSON.stringify(value))).toThrow();
  });
  test.each([["main", main], ["expanded", expanded]])("rejects escaped duplicate keys in %s v1", (_, value) => {
    const input = JSON.stringify(value).replace('"task":', '"task":"first","ta\\u0073k":');
    expect(() => parseDraft(input)).toThrow();
  });
  test("rejects invalid legacy reviewed state rather than silently accepting it", () => {
    for (const value of [
      { version: 1, task: "", conditions: "", observations: "", sources: "", reviewer: "", status: "reviewed" },
      { ...main, task: " " }, { ...main, reviewer: "　" },
      { ...expanded, actions: " " }, { ...expanded, reviewDate: "2023-02-29" },
      { ...expanded, followUpDate: "2024-04-31" },
    ]) expect(() => parseDraft(JSON.stringify(value))).toThrow();
  });
});

const sizes = [99_999, 100_000, 100_001];
for (const status of ["draft", "reviewed"] as const) {
  const v2 = { ...migratedExpanded, observations: "Current observation", status };
  for (const [name, source, expected] of [
    ["main v1", { ...main, status }, migratedMain],
    ["expanded v1", { ...expanded, status }, { ...migratedExpanded, status }],
    ["v2", v2, v2],
  ] as const) {
    if (source.version === 1) {
      test.each(sizes)(`${name} ${status}: refuses compact %i-unit input that would not fit in v2`, (size) => {
        const task = source.task + "紙".repeat(size - JSON.stringify(source).length);
        const input = JSON.stringify({ ...source, task });
        expect(input).toHaveLength(size);
        expect(JSON.stringify({ ...expected, task }).length).toBeGreaterThan(100_000);
        expect(() => parseDraft(input)).toThrow();
      });
    }
    test.each(sizes)(`${name} ${status}: %i input units with room after decoding escapes`, (size) => {
      // Encoding 50 characters as escapes leaves 250 units for migration.
      const escapes = "\\u7df4".repeat(50);
      const task = source.task + "練".repeat(50) + "紙".repeat(size - JSON.stringify(source).length - escapes.length);
      const input = JSON.stringify({ ...source, task }).replace("練".repeat(50), escapes);
      expect(input).toHaveLength(size);
      expect(JSON.stringify({ ...expected, task }).length).toBeLessThan(100_000);
      if (size > 100_000) expect(() => parseDraft(input)).toThrow();
      else expectAccepted(input, { ...expected, task });
    });
    test.each(sizes)(`${name} ${status}: %i normalized JSON units`, (size) => {
      const task = expected.task + "紙".repeat(size - JSON.stringify(expected).length);
      const input = JSON.stringify({ ...source, task });
      const output = { ...expected, task };
      expect(JSON.stringify(output)).toHaveLength(size);
      if (source.version === 1) expect(input.length).toBeLessThan(100_000);
      if (size > 100_000) expect(() => parseDraft(input)).toThrow();
      else expectAccepted(input, output);
    });
  }
}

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
    expectAccepted(json + " ".repeat(100_000 - json.length), base);
    expect(() => parseDraft(json + " ".repeat(100_001 - json.length))).toThrow();
    expect(() => serializeDraft({ ...base, task: "x".repeat(100_000) })).toThrow();
  });
});
