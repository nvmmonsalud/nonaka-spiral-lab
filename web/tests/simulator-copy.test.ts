import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import presets from "../data/presets.json";
import { getEventCopy, getImportFailureCopy, getPresetCopy, translate } from "../src/lib/simulator-copy";
import { exportReplay, importReplay } from "../src/lib/run-config";
import { DEFAULT_PARAMS } from "../src/lib/sim-config";
import { ENGINE_VERSION } from "../src/lib/simulation";
import GuidedWorkshop from "../src/components/GuidedWorkshop";
import type { SimulationEvent } from "../src/lib/simulation";

const keys = `title intro illustrative language humans agents baRedundancy baChaos baAutonomy feedbackRate machineTransfer hallucinationRisk seed applySeed pause resume reset step compare primaryRun comparisonRun comparisonPreset sameSeed score cycles transfers levelProgress topLevel failures repairs corrupted meanLevel individual group organization interOrganization socialization externalization combination internalization tacit explicit history historyDescription rollingHistory exportCsv inspector selectParticle noParticles particle human agent quadrant level status healthy lastTransition noTransition eventLog noEvents copyLink exportJson importJson copied clipboardFailed exported imported importTooLarge importUnreadable importNotJson importRepeatedKey importNotReplay importFormatVersion importEngineVersion importUnknownField importSeed importLevers invalidSeed linkInvalid home manualWorkshop research preset seconds running paused workshopTitle workshopOpen workshopExit workshopBack workshopNext workshopNotes workshopDownload workshopDownloadHelp workshopDownloaded workshopPredictTitle workshopPredictPrompt workshopObserveTitle workshopObservePrompt workshopCompareTitle workshopComparePrompt`.split(" ");

describe("simulator copy", () => {
  it("provides every shared and workshop label in both languages", () => {
    for (const key of keys) {
      expect(translate("en", key), key).toBeTruthy();
      expect(translate("ja", key), key).toBeTruthy();
      expect(translate("ja", key), key).not.toBe(translate("en", key));
    }
  });
  it("explains a refused import with the detail a person can act on", () => {
    const refused = (patch: object) => {
      const result = importReplay(JSON.stringify({ ...JSON.parse(exportReplay(DEFAULT_PARAMS, 42)), ...patch }), 42);
      if (result.ok) throw new Error("expected a refusal");
      return result;
    };
    const stale = refused({ engineVersion: "2" });
    expect(getImportFailureCopy("en", stale)).toContain(`saved by engine version 2, and this simulator runs version ${ENGINE_VERSION}`);
    expect(getImportFailureCopy("ja", stale)).toMatch(new RegExp(`バージョン 2 .*バージョン ${ENGINE_VERSION} `));
    expect(getImportFailureCopy("en", refused({ initial: { ...DEFAULT_PARAMS, humans: 13 } }))).toBe("Could not import: a lever is missing or out of range (humans must be between 0 and 12).");
    expect(getImportFailureCopy("en", refused({ version: 9 }))).toContain("version 9");
    // No message may leave a placeholder behind, in either language.
    for (const failure of [stale, refused({ seed: -1 }), refused({ extra: 1 }), refused({ version: 9 }), refused({ schema: "x" }), refused({ initial: null })]) {
      for (const locale of ["en", "ja"] as const) expect(getImportFailureCopy(locale, failure)).not.toMatch(/[{}]/);
    }
  });
  it("localizes every preset with substantive copy", () => {
    for (const preset of presets.presets) {
      const en = getPresetCopy("en", preset.id);
      const ja = getPresetCopy("ja", preset.id);
      expect(en).toEqual({ name: preset.name, tagline: preset.tagline, description: preset.description });
      expect(ja.name).toBeTruthy();
      expect(ja.tagline).not.toBe(en.tagline);
      expect(ja.description).not.toBe(en.description);
    }
  });
  it("translates semantic events independently of their original messages", () => {
    const event: SimulationEvent = { id: 1, tick: 2, particleId: 3, result: "stall", code: "hallucination", level: 3, particleKind: "agent", kind: "bad", msg: "untrusted original" };
    expect(getEventCopy("en", event)).toMatch(/hallucinat/i);
    expect(getEventCopy("ja", event)).toMatch(/幻覚/);
    expect(getEventCopy("ja", { ...event, code: "levelUp", particleKind: "human", level: 4 })).toMatch(/4/);
    for (const code of ["hallucination", "contextFailure", "transferRefused", "transfer", "repair", "levelUp"] as const) {
      expect(getEventCopy("en", { ...event, code })).not.toContain("untrusted original");
      expect(getEventCopy("ja", { ...event, code })).not.toContain("untrusted original");
    }
  });
  it("offers an optional, localized workshop entry point", () => {
    for (const locale of ["en", "ja"] as const) {
      const html = renderToStaticMarkup(createElement(GuidedWorkshop, { locale, getRun: () => ({ params: DEFAULT_PARAMS, seed: 1, comparison: null }) }));
      expect(html).toContain(translate(locale, "workshopTitle"));
      expect(html).toContain(translate(locale, "workshopOpen"));
    }
  });
});
