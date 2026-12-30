import { describe, expect, it } from "vitest";
import { describeLever, getLeverHint } from "../src/lib/lever-display";
import { exportReplay, importReplay } from "../src/lib/run-config";
import { DEFAULT_PARAMS, PARAM_KEYS, PARAM_SPECS, parseParams } from "../src/lib/sim-config";
import { createSimulation, stepSimulation } from "../src/lib/simulation";

describe("describeLever", () => {
  for (const key of PARAM_KEYS) {
    it(`keeps every native grid value for ${key} in its original units`, () => {
      const { min, max, integer } = PARAM_SPECS[key];
      const scale = integer ? 1 : 100;
      for (let n = min * scale; n <= max * scale; n++) {
        const label = integer ? String(n) : `${n}%`;
        for (const locale of ["en", "ja"] as const) {
          expect(describeLever(key, n / scale, locale)).toEqual({ label, valueText: label, offGrid: false });
        }
      }
    });
  }

  it.each([
    [0.6001, 60], [0.2499, 25], [0.7001, 70], [1e-7, 0], [1 / 3, 33],
    [0.005, 1], [0.1 + 0.2, 30], [0.6000000000000001, 60], [Number.MIN_VALUE, 0], [0.9999999999999999, 100],
  ])("shows the shortest exact value for %s on every fractional lever", (value, percent) => {
    const exact = String(value);
    for (const key of PARAM_KEYS.filter(key => !PARAM_SPECS[key].integer)) {
      expect(describeLever(key, value, "en")).toEqual({
        label: `≈${percent}% (exact: ${exact})`,
        valueText: `About ${percent}%, exact value applied: ${exact}`,
        offGrid: true,
      });
      expect(describeLever(key, value, "ja")).toEqual({
        label: `約${percent}%（設定値：${exact}）`,
        valueText: `約${percent}%、実際の設定値は${exact}`,
        offGrid: true,
      });
    }
  });

  it("describes the normalized number, not the input spelling or the nearest thumb position", () => {
    const parsed = parseParams("?humans=-0&feedbackRate=-0&baChaos=0.7000&machineTransfer=6.00100e-1", DEFAULT_PARAMS);
    if (!parsed.ok || !parsed.value) throw new Error("Expected a valid link");
    expect(describeLever("humans", parsed.value.humans, "en").label).toBe("0");
    expect(describeLever("feedbackRate", parsed.value.feedbackRate, "en").label).toBe("0%");
    expect(describeLever("baChaos", parsed.value.baChaos, "en").label).toBe("70%");
    expect(describeLever("machineTransfer", parsed.value.machineTransfer, "en").label).toBe("≈60% (exact: 0.6001)");
  });

  it("distinguishes the seed-42 runs on either side of transfer eligibility after a replay round trip", () => {
    const transfers = [0.6, 0.6001].map(machineTransfer => {
      const params = { ...DEFAULT_PARAMS, machineTransfer };
      const replay = importReplay(exportReplay(params, 42), 99);
      if (!replay.ok) throw new Error(replay.error);
      const state = createSimulation(replay.value.params, replay.value.seed);
      expect(state.params).toEqual(params);
      expect(describeLever("machineTransfer", state.params.machineTransfer, "en").offGrid).toBe(machineTransfer === 0.6001);
      return stepSimulation(state, 3600).transfers;
    });
    expect(transfers).toEqual([0, 21]);
  });
});

describe("lever rule hints", () => {
  it("uses the applied value even when both sides round to the threshold", () => {
    for (const value of [0.5999, 0.6]) {
      expect(getLeverHint("machineTransfer", value, "en")).toBe("At or below 60% (0.6): no machine transfer.");
    }
    expect(getLeverHint("machineTransfer", 0.6001, "en")).toBe("Above 60% (0.6): agents may transfer knowledge directly.");
    for (const value of [0.25, 0.2501]) {
      expect(getLeverHint("baRedundancy", value, "en")).toBe("At or above 25% (0.25): no context loss during combination.");
    }
    expect(getLeverHint("baRedundancy", 0.2499, "en")).toBe("Below 25% (0.25): knowledge may lose context during combination.");
    for (const value of [0.6999, 0.7]) {
      expect(getLeverHint("baChaos", value, "en")).toBe("At or below 70% (0.7): no regression on failed conversions.");
    }
    expect(getLeverHint("baChaos", 0.7001, "en")).toBe("Above 70% (0.7): failed conversions may cause regression.");
  });
});
