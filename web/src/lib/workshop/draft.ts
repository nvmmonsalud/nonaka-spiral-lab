import { findRepeatedKey } from "../sim-config";

export type WorkshopDraft = {
  version: 2;
  task: string;
  conditions: string;
  observations: string;
  cues: string;
  alternatives: string;
  actions: string;
  rationale: string;
  exceptions: string;
  escalation: string;
  sources: string;
  reviewer: string;
  reviewDate: string;
  status: "draft" | "reviewed";
  prediction: string;
  observation: string;
  reflection: string;
  practiceResult: "not-recorded" | "needs-practice" | "completed";
  followUpDate: string;
  followUpNotes: string;
};

export function createDraft(): WorkshopDraft {
  return {
    version: 2,
    task: "",
    conditions: "",
    observations: "",
    cues: "",
    alternatives: "",
    actions: "",
    rationale: "",
    exceptions: "",
    escalation: "",
    sources: "",
    reviewer: "",
    reviewDate: "",
    status: "draft",
    prediction: "",
    observation: "",
    reflection: "",
    practiceResult: "not-recorded",
    followUpDate: "",
    followUpNotes: "",
  };
}

const maxJsonLength = 100_000;
const mainV1Keys = ["version", "task", "conditions", "observations", "sources", "reviewer", "status"];
const v2Keys = Object.keys(createDraft());
const expandedV1Keys = v2Keys.filter((key) => key !== "observations");

export class NormalizedDraftTooLargeError extends Error {}

function hasExactFields(obj: Record<string, unknown>, keys: readonly string[]) {
  return (
    Object.keys(obj).length === keys.length &&
    keys.every((key) => Object.hasOwn(obj, key) && (key === "version" || typeof obj[key] === "string"))
  );
}

const dateValid = (value: string) => {
  if (!value) return true;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]),
    month = Number(match[2]),
    day = Number(match[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return (
    year > 0 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <=
      [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
  );
};
export function parseDraft(input: string): WorkshopDraft {
  const invalid = () => {
    throw new Error("Invalid workshop file. Check its fields and dates.");
  };
  if (typeof input !== "string" || input.length > maxJsonLength) return invalid();
  const body = input.replace(/^\uFEFF/, "");
  if (findRepeatedKey(body) !== null) return invalid();
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return invalid();
  }
  if (!value || typeof value !== "object" || Array.isArray(value))
    return invalid();
  let obj = value as Record<string, unknown>;
  if (obj.status !== "draft" && obj.status !== "reviewed") return invalid();
  if (obj.version === 1 && hasExactFields(obj, mainV1Keys)) {
    if (
      obj.status === "reviewed" &&
      (!(obj.task as string).trim() || !(obj.reviewer as string).trim())
    )
      return invalid();
    // Main v1 lacks the fields needed for a v2 review.
    obj = { ...createDraft(), ...obj, version: 2, status: "draft" };
  } else if (obj.version === 1 && hasExactFields(obj, expandedV1Keys)) {
    obj = { ...obj, version: 2, observations: "" };
  } else if (obj.version !== 2 || !hasExactFields(obj, v2Keys)) {
    return invalid();
  }
  if (
    !["not-recorded", "needs-practice", "completed"].includes(
      obj.practiceResult as string,
    )
  )
    return invalid();
  if (
    !dateValid(obj.reviewDate as string) ||
    !dateValid(obj.followUpDate as string)
  )
    return invalid();
  if (
    obj.status === "reviewed" &&
    [
      "task",
      "actions",
      "rationale",
      "escalation",
      "sources",
      "reviewer",
      "reviewDate",
    ].some((key) => !(obj[key] as string).trim())
  )
    return invalid();
  // Migration and JSON escaping can grow an otherwise valid input.
  if (JSON.stringify(obj).length > maxJsonLength)
    throw new NormalizedDraftTooLargeError("Workshop draft exceeds 100,000 characters in version 2.");
  return obj as WorkshopDraft;
}
export function serializeDraft(draft: WorkshopDraft): string {
  const json = JSON.stringify(draft);
  parseDraft(json);
  return json;
}
