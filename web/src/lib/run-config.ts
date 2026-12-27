import { buildShareUrl, CONFIG_SCHEMA, CONFIG_VERSION, findRepeatedKey, importConfig, MAX_JSON_LENGTH, MAX_QUERY_LENGTH, validateParams, type Result } from "./sim-config";
import { ENGINE_VERSION } from "./simulation";
import type { SimParams } from "./spiral-engine";

const REPLAY_SCHEMA = "nonaka-spiral-lab/run";
const SEED_MAX = 4294967295;
const validSeed = (seed: unknown): seed is number => typeof seed === "number" && Number.isInteger(seed) && seed >= 0 && seed <= SEED_MAX;
const failure = (error: string) => ({ ok: false as const, error });

export function parseRunSeed(search: string): Result<number | null> {
  if (search.length > MAX_QUERY_LENGTH) return failure("The link is too long.");
  const values = new URLSearchParams(search).getAll("seed");
  if (!values.length) return { ok: true, value: null };
  if (values.length !== 1 || !/^\d+$/.test(values[0]) || !validSeed(Number(values[0]))) {
    return failure(`Seed must be a whole number between 0 and ${SEED_MAX}.`);
  }
  return { ok: true, value: Number(values[0]) };
}

/** The languages the simulator can open in. A link names one so it opens the way it was shared. */
export type LinkLocale = "en" | "ja";
const isLocale = (value: string | null): value is LinkLocale => value === "en" || value === "ja";

/**
 * The language a link asks for, or null when it names none. The language is not
 * part of the run, so an unknown or repeated value is ignored instead of
 * rejecting a link whose levers and seed are fine.
 */
export function parseLinkLocale(search: string): LinkLocale | null {
  if (search.length > MAX_QUERY_LENGTH) return null;
  const values = new URLSearchParams(search).getAll("lang");
  return values.length === 1 && isLocale(values[0]) ? values[0] : null;
}

/** The address with its language set and everything else kept, for the address bar. */
export function withLinkLocale(href: string, locale: LinkLocale): string {
  const url = new URL(href);
  url.searchParams.set("lang", locale);
  return url.toString();
}

/** Always names the language, as it always names every lever: the link opens as it was shared. */
export function buildReplayUrl(href: string, params: SimParams, seed: number, locale?: LinkLocale): string {
  if (!validSeed(seed)) throw new RangeError("Invalid seed.");
  const url = new URL(buildShareUrl(href, params));
  url.searchParams.set("seed", String(seed));
  if (locale) url.searchParams.set("lang", locale);
  return url.toString();
}

export function exportReplay(params: SimParams, seed: number): string {
  if (!validSeed(seed)) throw new RangeError("Invalid seed.");
  const checked = validateParams(params);
  if (!checked.ok) throw new RangeError(checked.error);
  return `${JSON.stringify({ schema: REPLAY_SCHEMA, version: 1, engineVersion: ENGINE_VERSION, seed, initial: checked.value }, null, 2)}\n`;
}

export interface ReplayConfiguration { params: SimParams; seed: number }

/**
 * Why an import was refused. The code is what the interface translates; `error` is
 * the same reason in English for logs and tests. `found` carries the one detail a
 * person needs to act on: the engine version a replay was saved by, or the lever
 * that is out of range.
 */
export type ImportFailureCode =
  | "tooLarge" | "unreadable" | "notJson" | "repeatedKey" | "notReplay"
  | "formatVersion" | "engineVersion" | "unknownField" | "seed" | "levers";
export interface ImportFailure { ok: false; code: ImportFailureCode; error: string; found?: string }
const refuse = (code: ImportFailureCode, error: string, found?: string): ImportFailure =>
  found === undefined ? { ok: false, code, error } : { ok: false, code, error, found };

/** A short, printable form of a value read from an untrusted file. */
const shown = (value: unknown): string => {
  const text = typeof value === "string" ? value : value === undefined ? "none" : JSON.stringify(value) ?? "none";
  return text.length > 16 ? `${text.slice(0, 16)}...` : text;
};

/** A replay is a fresh run, not a snapshot. Legacy lever-only files retain their original format. */
export function importReplay(text: string, fallbackSeed: number): { ok: true; value: ReplayConfiguration } | ImportFailure {
  if (text.length > MAX_JSON_LENGTH) return refuse("tooLarge", "The file is too large.");
  if (!validSeed(fallbackSeed)) return refuse("seed", "Invalid fallback seed.");
  const body = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const repeated = findRepeatedKey(body);
  if (repeated !== null) return refuse("repeatedKey", "The file contains repeated keys.");
  let doc: unknown;
  try { doc = JSON.parse(body); } catch { return refuse("notJson", "The file is not valid JSON."); }
  if (typeof doc !== "object" || doc === null || Array.isArray(doc)) return refuse("notReplay", "The file must contain an object.");
  const record = doc as Record<string, unknown>;
  if (record.schema === CONFIG_SCHEMA) {
    // The envelope is checked here so each refusal gets its own code; importConfig
    // repeats those checks and then validates the levers.
    if (record.version !== CONFIG_VERSION) return refuse("formatVersion", "The configuration file version is not supported.", shown(record.version));
    if (Object.keys(record).some((key) => key !== "schema" && key !== "version" && key !== "initial")) return refuse("unknownField", "The file contains unknown fields.");
    const legacy = importConfig(text);
    return legacy.ok ? { ok: true, value: { params: legacy.value, seed: fallbackSeed } } : refuse("levers", legacy.error, legacy.error.replace(/\.$/, ""));
  }
  if (record.schema !== REPLAY_SCHEMA) return refuse("notReplay", "This is not a Spiral Lab replay file.");
  if (record.version !== 1) return refuse("formatVersion", "The replay file version is not supported.", shown(record.version));
  if (record.engineVersion !== ENGINE_VERSION) {
    return refuse("engineVersion", `The replay was saved by engine version ${shown(record.engineVersion)}; this simulator runs version ${ENGINE_VERSION}.`, shown(record.engineVersion));
  }
  const fields = new Set(["schema", "version", "engineVersion", "seed", "initial"]);
  if (Object.keys(record).some((key) => !fields.has(key))) return refuse("unknownField", "The file contains unknown fields.");
  if (!validSeed(record.seed)) return refuse("seed", "Invalid replay seed.");
  const params = validateParams(record.initial);
  if (!params.ok) return refuse("levers", params.error, params.error.replace(/\.$/, ""));
  return { ok: true, value: { params: params.value, seed: record.seed } };
}

/**
 * The part of `File` an import needs. Declared structurally so tests can pass a
 * fake with a deferred `text()` instead of building a real file in a DOM.
 */
export interface ChosenFile {
  size: number;
  text(): Promise<string>;
}

export interface RunImportSink {
  isCurrent(): boolean;
  apply(params: SimParams, seed: number): void;
  reject(failure: ImportFailure): void;
}

/** The caller claims a selection before calling, including files rejected without reading. */
export async function importRunFile(file: ChosenFile, fallbackSeed: number, sink: RunImportSink): Promise<void> {
  if (file.size > MAX_JSON_LENGTH) {
    if (sink.isCurrent()) sink.reject(refuse("tooLarge", "The file is too large."));
    return;
  }
  let text: string;
  try { text = await file.text(); } catch {
    if (sink.isCurrent()) sink.reject(refuse("unreadable", "The file could not be read."));
    return;
  }
  if (!sink.isCurrent()) return;
  const result = importReplay(text, fallbackSeed);
  if (!result.ok) { sink.reject(result); return; }
  sink.apply(result.value.params, result.value.seed);
}
