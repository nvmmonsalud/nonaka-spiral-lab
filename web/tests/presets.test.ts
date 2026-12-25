import { describe, expect, it } from "vitest";
import presetsData from "../data/presets.json";
import { PARAM_KEYS, PARAM_SPECS } from "../src/lib/sim-config";
import { createSimulation, stepSimulation, TICKS_PER_SECOND } from "../src/lib/simulation";
import { convertChance } from "../src/lib/spiral-engine";

describe("presets.json", () => {
  it("has unique ids", () => {
    const ids = presetsData.presets.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const preset of presetsData.presets) {
    describe(preset.id, () => {
      it("defines exactly the SimParams keys", () => {
        expect(Object.keys(preset.initial).sort()).toEqual([...PARAM_KEYS].sort());
      });

      it("keeps every lever inside its PARAM_SPECS bounds, with whole-number head-counts", () => {
        for (const k of PARAM_KEYS) {
          const { min, max, integer } = PARAM_SPECS[k];
          const v = preset.initial[k];
          expect(v, `${preset.id}.${k}`).toBeGreaterThanOrEqual(min);
          expect(v, `${preset.id}.${k}`).toBeLessThanOrEqual(max);
          if (integer) expect(Number.isInteger(v), `${preset.id}.${k} must be whole`).toBe(true);
        }
      });

      it("has at least one knowledge carrier", () => {
        expect(preset.initial.humans + preset.initial.agents).toBeGreaterThan(0);
      });
    });
  }

  it("makes the siloed org the slowest preset to convert", () => {
    const chance = (id: string) => convertChance(presetsData.presets.find((p) => p.id === id)!.initial);
    const siloed = chance("siloed");
    for (const p of presetsData.presets) {
      if (p.id !== "siloed") expect(chance(p.id)).toBeGreaterThan(siloed);
    }
  });

  it("keeps the presets apart on mean level after five simulated minutes", () => {
    const seeds = [42, 7, 1234];
    const meanAt300 = (id: string) => {
      const initial = presetsData.presets.find((p) => p.id === id)!.initial;
      const levels = seeds.map((seed) => stepSimulation(createSimulation(initial, seed), 300 * TICKS_PER_SECOND).history.at(-1)!.meanLevel);
      return levels.reduce((sum, level) => sum + level, 0) / levels.length;
    };
    const means = Object.fromEntries(presetsData.presets.map((p) => [p.id, meanAt300(p.id)]));
    // No preset may sit at the ceiling: a saturated level panel cannot be compared.
    for (const [id, mean] of Object.entries(means)) expect(mean, id).toBeLessThan(4);
    // The two failure presets stay near the individual level, well below NotCo.
    expect(means.siloed).toBeLessThan(2);
    expect(means["green-milk"]).toBeLessThan(2);
    expect(means.notco).toBeGreaterThan(3);
    // Error-prone machine transfer holds the AI-native org below the human-reviewed spiral.
    expect(means["ai-native"]).toBeLessThan(means.notco);
  });

  it("does not claim the siloed spiral stalls at one quadrant (the engine has no such rule)", () => {
    const siloed = presetsData.presets.find((p) => p.id === "siloed")!;
    expect(siloed.description).not.toMatch(/stalls at socialization/i);
  });
});
