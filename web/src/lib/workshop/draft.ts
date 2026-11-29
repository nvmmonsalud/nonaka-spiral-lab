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
  if (typeof input !== "string" || input.length > 100000) return invalid();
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
  if (obj.version === 1) {
    if (Object.hasOwn(obj, "observations")) {
      const fields = ["task", "conditions", "observations", "sources", "reviewer"];
      if (fields.some((key) => typeof obj[key] !== "string") ||
          !["draft", "reviewed"].includes(obj.status as string) ||
          (obj.status === "reviewed" && (!(obj.task as string).trim() || !(obj.reviewer as string).trim()))) return invalid();
      obj = { ...createDraft(), task: obj.task, conditions: obj.conditions, observations: obj.observations,
        sources: obj.sources, reviewer: obj.reviewer, status: "draft" };
    } else {
      // The experimental expanded v1 format has every v2 field except observations.
      const keys = Object.keys(createDraft()).filter((key) => key !== "observations");
      if (Object.keys(obj).length !== keys.length || keys.some((key) => !Object.hasOwn(obj, key))) return invalid();
      obj = { ...obj, version: 2, observations: "" };
    }
  }
  const keys = Object.keys(createDraft());
  if (
    Object.keys(obj).length !== keys.length ||
    keys.some((key) => !Object.hasOwn(obj, key))
  )
    return invalid();
  if (
    obj.version !== 2 ||
    keys
      .filter((key) => key !== "version")
      .some((key) => typeof obj[key] !== "string")
  )
    return invalid();
  if (
    !["draft", "reviewed"].includes(obj.status as string) ||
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
  return obj as WorkshopDraft;
}
export function serializeDraft(draft: WorkshopDraft): string {
  const json = JSON.stringify(draft, null, 2);
  parseDraft(json);
  return json;
}
