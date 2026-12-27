import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS, exportConfig, MAX_JSON_LENGTH } from "../src/lib/sim-config";
import { buildReplayUrl, exportReplay, importReplay, importRunFile, parseLinkLocale, parseRunSeed, withLinkLocale } from "../src/lib/run-config";

describe("replay sharing", () => {
  it("round trips seeds at both boundaries through share URLs", () => {
    for (const seed of [0, 42, 4294967295]) {
      const url = new URL(buildReplayUrl("https://example.test/simulator?utm_source=x#old", DEFAULT_PARAMS, seed));
      expect(parseRunSeed(url.search)).toEqual({ ok: true, value: seed });
      expect(url.searchParams.get("feedbackRate")).toBe("0.85");
      expect(url.searchParams.has("utm_source")).toBe(false);
      expect(url.hash).toBe("");
    }
  });

  it("carries the language in a share link and reads it back", () => {
    for (const locale of ["en", "ja"] as const) {
      const url = new URL(buildReplayUrl("https://example.test/simulator?lang=xx", DEFAULT_PARAMS, 7, locale));
      expect(parseLinkLocale(url.search)).toBe(locale);
      expect(parseRunSeed(url.search)).toEqual({ ok: true, value: 7 });
    }
    // Without a language the link names none, as links made before this did.
    expect(new URL(buildReplayUrl("https://example.test/simulator?lang=ja", DEFAULT_PARAMS, 7)).searchParams.has("lang")).toBe(false);
  });

  it("ignores a missing, unknown or repeated language instead of rejecting the link", () => {
    for (const search of ["", "?seed=4", "?lang=", "?lang=fr", "?lang=JA", "?lang=ja&lang=en", `?lang=ja&x=${"y".repeat(3000)}`]) {
      expect(parseLinkLocale(search), search).toBeNull();
    }
    expect(parseLinkLocale("?humans=3&lang=ja&utm_source=x")).toBe("ja");
  });

  it("sets the language in an address without disturbing the rest of it", () => {
    const url = new URL(withLinkLocale("https://example.test/simulator?humans=3&seed=9&lang=en#top", "ja"));
    expect(url.searchParams.getAll("lang")).toEqual(["ja"]);
    expect(url.searchParams.get("humans")).toBe("3");
    expect(url.searchParams.get("seed")).toBe("9");
    expect(url.pathname).toBe("/simulator");
    expect(withLinkLocale("https://example.test/simulator", "ja")).toBe("https://example.test/simulator?lang=ja");
  });

  it("keeps links without seed compatible but rejects ambiguous or invalid seeds", () => {
    expect(parseRunSeed("?humans=6")).toEqual({ ok: true, value: null });
    for (const search of ["?seed=-1", "?seed=4294967296", "?seed=1.5", "?seed=", "?seed=NaN", "?seed=0x10", "?seed=1&seed=2", "?seed=%201", "?seed=1e2"]) {
      expect(parseRunSeed(search).ok, search).toBe(false);
    }
  });
});

describe("replay JSON", () => {
  it("round trips the configuration, seed and engine version", () => {
    const text = exportReplay(DEFAULT_PARAMS, 912);
    expect(importReplay(text, 42)).toEqual({ ok: true, value: { params: DEFAULT_PARAMS, seed: 912 } });
    expect(JSON.parse(text)).toMatchObject({ schema: "nonaka-spiral-lab/run", version: 1, engineVersion: "4", seed: 912 });
  });

  it("rejects version 1 engine replays instead of silently changing their trajectories", () => {
    const old = { ...JSON.parse(exportReplay(DEFAULT_PARAMS, 42)), engineVersion: "1" };
    expect(importReplay(JSON.stringify(old), 42)).toMatchObject({ ok: false, code: "engineVersion", found: "1" });
  });

  it("loads a legacy configuration with the displayed seed", () => {
    expect(importReplay(exportConfig(DEFAULT_PARAMS), 719)).toEqual({ ok: true, value: { params: DEFAULT_PARAMS, seed: 719 } });
  });

  it("rejects unknown keys, wrong versions, bad seeds, and invalid parameters", () => {
    const valid = JSON.parse(exportReplay(DEFAULT_PARAMS, 42));
    for (const patch of [{ version: 2 }, { engineVersion: "future" }, { seed: -1 }, { seed: "42" }, { seed: 1.5 }, { seed: 4294967296 }, { unexpected: true }, { initial: { ...DEFAULT_PARAMS, humans: 13 } }]) {
      expect(importReplay(JSON.stringify({ ...valid, ...patch }), 42).ok).toBe(false);
    }
    for (const key of ["seed", "initial", "engineVersion"]) {
      const doc = { ...valid };
      delete doc[key];
      expect(importReplay(JSON.stringify(doc), 42).ok).toBe(false);
    }
  });

  it("gives every refusal its own reason code", () => {
    const valid = JSON.parse(exportReplay(DEFAULT_PARAMS, 42));
    const code = (text: string) => { const result = importReplay(text, 42); return result.ok ? "ok" : result.code; };
    const patched = (patch: object) => code(JSON.stringify({ ...valid, ...patch }));
    expect(code("x".repeat(MAX_JSON_LENGTH + 1))).toBe("tooLarge");
    expect(code("{")).toBe("notJson");
    expect(code('{"seed": 1, "seed": 2}')).toBe("repeatedKey");
    for (const text of ["null", "[]", "{}"]) expect(code(text)).toBe("notReplay");
    expect(patched({ version: 2 })).toBe("formatVersion");
    expect(patched({ engineVersion: "future" })).toBe("engineVersion");
    expect(patched({ unexpected: true })).toBe("unknownField");
    expect(patched({ seed: -1 })).toBe("seed");
    expect(patched({ initial: { ...DEFAULT_PARAMS, humans: 13 } })).toBe("levers");
    // A missing or oversized engine version is reported, shortened, not echoed whole.
    const withoutEngine = { ...valid };
    delete withoutEngine.engineVersion;
    expect(importReplay(JSON.stringify(withoutEngine), 42)).toMatchObject({ code: "engineVersion", found: "none" });
    expect(importReplay(JSON.stringify({ ...valid, engineVersion: "9".repeat(40) }), 42)).toMatchObject({ found: `${"9".repeat(16)}...` });
    // The older lever-only file gets the same codes.
    const legacy = JSON.parse(exportConfig(DEFAULT_PARAMS));
    const legacyCode = (patch: object) => code(JSON.stringify({ ...legacy, ...patch }));
    expect(legacyCode({ version: 2 })).toBe("formatVersion");
    expect(legacyCode({ extra: 1 })).toBe("unknownField");
    expect(legacyCode({ initial: { ...DEFAULT_PARAMS, agents: -1 } })).toBe("levers");
  });

  it("rejects repeated and escaped duplicate keys before JSON collapses them", () => {
    const text = exportReplay(DEFAULT_PARAMS, 42);
    expect(importReplay(text.replace('"seed": 42', '"seed": 2, "seed": 42'), 42).ok).toBe(false);
    expect(importReplay(text.replace('"seed": 42', '"se\\u0065d": 2, "seed": 42'), 42).ok).toBe(false);
    expect(importReplay(text.replace('"humans": 6', '"humans": 99, "humans": 6'), 42).ok).toBe(false);
  });

  it("accepts BOM and rejects oversized or malformed input without throwing", () => {
    expect(importReplay(`\ufeff${exportReplay(DEFAULT_PARAMS, 0)}`, 42).ok).toBe(true);
    for (const text of ["{", "null", "[]", "{}", "[".repeat(MAX_JSON_LENGTH + 1)]) {
      expect(() => importReplay(text, 42)).not.toThrow();
      expect(importReplay(text, 42).ok).toBe(false);
    }
  });
});

describe("replay file supersession", () => {
  it("discards a read after a newer preset, slider, seed or reset action", async () => {
    let generation = 1;
    const applied: number[] = [];
    const errors: string[] = [];
    let release!: (value: string) => void;
    const text = new Promise<string>((resolve) => { release = resolve; });
    const pending = importRunFile({ size: 100, text: () => text }, 42, {
      isCurrent: () => generation === 1,
      apply: (_params, seed) => { applied.push(seed); },
      reject: (failure) => { errors.push(failure.code); },
    });
    generation += 1;
    release(exportReplay(DEFAULT_PARAMS, 777));
    await pending;
    expect(applied).toEqual([]);
    expect(errors).toEqual([]);
  });

  it("rejects oversized files before reading and applies valid replay seeds", async () => {
    let reads = 0;
    const applied: number[] = [];
    const errors: string[] = [];
    const sink = { isCurrent: () => true, apply: (_params: typeof DEFAULT_PARAMS, seed: number) => { applied.push(seed); }, reject: (failure: { code: string }) => { errors.push(failure.code); } };
    await importRunFile({ size: MAX_JSON_LENGTH + 1, text: async () => { reads++; return ""; } }, 42, sink);
    expect(reads).toBe(0);
    expect(errors).toHaveLength(1);
    const text = exportReplay(DEFAULT_PARAMS, 101);
    await importRunFile({ size: text.length, text: async () => text }, 42, sink);
    expect(applied).toEqual([101]);
  });

  // The caller claims a ticket per selection, as ConfigControls does, so the newest
  // selection wins even when it is the one that gets rejected.
  function ticketed() {
    let newest = 0;
    const events: string[] = [];
    const choose = (file: { size: number; text(): Promise<string> }) => {
      const ticket = ++newest;
      return importRunFile(file, 42, {
        isCurrent: () => ticket === newest,
        apply: (_params, seed) => { events.push(`apply:${seed}`); },
        reject: (failure) => { events.push(`reject:${failure.code}`); },
      });
    };
    return { choose, events };
  }
  function deferred(text: string) {
    let release!: () => void;
    let fail!: (error: Error) => void;
    const promise = new Promise<string>((resolve, reject) => { release = () => resolve(text); fail = reject; });
    return { file: { size: text.length, text: () => promise }, release, fail };
  }

  it("lets an oversized selection supersede a read that is still in flight", async () => {
    const { choose, events } = ticketed();
    const slow = deferred(exportReplay(DEFAULT_PARAMS, 1));
    const first = choose(slow.file);
    await choose({ size: MAX_JSON_LENGTH + 1, text: async () => "" });
    slow.release();
    await first;
    // The last thing the user chose was rejected, so nothing may be applied.
    expect(events).toEqual(["reject:tooLarge"]);
  });

  it("applies only the newer of two valid selections and ignores a superseded read failure", async () => {
    const { choose, events } = ticketed();
    const slow = deferred(exportReplay(DEFAULT_PARAMS, 1));
    const failing = deferred("");
    const first = choose(slow.file);
    const second = choose(failing.file);
    const newer = exportReplay(DEFAULT_PARAMS, 2);
    await choose({ size: newer.length, text: async () => newer });
    slow.release();
    failing.fail(new Error("boom"));
    await Promise.all([first, second]);
    expect(events).toEqual(["apply:2"]);
  });

  it("reports a read failure and an invalid file when nothing superseded them", async () => {
    const { choose, events } = ticketed();
    await choose({ size: 10, text: () => Promise.reject(new Error("boom")) });
    await choose({ size: 2, text: async () => "{}" });
    expect(events).toEqual(["reject:unreadable", "reject:notReplay"]);
  });
});
