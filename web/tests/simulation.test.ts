import { describe, expect, it, vi } from "vitest";
import { DEFAULT_PARAMS } from "../src/lib/sim-config";
import { createSimulation, getSimulationSample, stepSimulation } from "../src/lib/simulation";
import * as engine from "../src/lib/spiral-engine";

describe("deterministic simulation", () => {
  it("replays the same seed independently and across batch boundaries", () => {
    const initial = createSimulation(DEFAULT_PARAMS, 42);
    expect(stepSimulation(initial, 100)).toEqual(stepSimulation(stepSimulation(initial, 20), 80));
    expect(stepSimulation(initial, 100)).toEqual(stepSimulation(createSimulation(DEFAULT_PARAMS, 42), 100));
    expect(createSimulation(DEFAULT_PARAMS, 43).particles).not.toEqual(initial.particles);
  });

  it("records particle 6's level-4 hallucination and level-3 result at seed 42, tick 3992", () => {
    const before = stepSimulation(createSimulation(DEFAULT_PARAMS, 42), 3991);
    const after = stepSimulation(before);
    expect(before.particles[6]).toMatchObject({ id: 6, level: 4, quad: "E", corrupted: false });
    expect(after.particles[6]).toMatchObject({ level: 3, corrupted: true, progress: 0, lastTick: 3992, lastResult: "stall" });
    expect(after).toMatchObject({ rngState: 4275569235, score: 2430, cycles: 57, transfers: 28, failures: 2, repairs: 1 });
    expect(after.history).toEqual(before.history);
    expect(after.events.slice(before.events.length)).toEqual([{
      id: 22, tick: 3992, particleId: 6, particleKind: "agent", result: "stall",
      code: "hallucination", kind: "bad", levelBefore: 4, levelAfter: 3, level: 3,
      msg: "False externalization: an agent at level 4 produced hallucinated knowledge.",
    }]);
  });

  it("keeps a repair separate from a same-tick promotion while retaining the post-step level", () => {
    const before = stepSimulation(createSimulation({ ...DEFAULT_PARAMS, baRedundancy: 0.1 }, 42), 1303);
    const after = stepSimulation(before);
    expect(before.particles[6]).toMatchObject({ level: 1, quad: "I", corrupted: true });
    expect(after.particles[6]).toMatchObject({ level: 2, quad: "S", corrupted: false, lastResult: "ok" });
    expect(after.repairs).toBe(before.repairs + 1);
    expect(after.events.slice(before.events.length)).toMatchObject([
      { id: 23, tick: 1304, particleId: 6, code: "repair", levelBefore: 1, levelAfter: 1, level: 2 },
      { id: 24, tick: 1304, particleId: 6, code: "levelUp", levelBefore: 1, levelAfter: 2, level: 2 },
    ]);
  });

  it.each([
    { tick: 1304, baRedundancy: 0.1, msg: "Unrelated diagnostic" },
    { tick: 2614, baRedundancy: DEFAULT_PARAMS.baRedundancy, msg: "Feedback loop: misleading prefix" },
  ])("does not reclassify events or recount repairs when diagnostics change at tick $tick", ({ tick, baRedundancy, msg }) => {
    const before = stepSimulation(createSimulation({ ...DEFAULT_PARAMS, baRedundancy }, 42), tick - 1);
    const reference = stepSimulation(before);
    const emitted = reference.events.slice(before.events.length);
    expect(emitted.length).toBeGreaterThan(0);
    // Run the real conversion, changing only the prose on its way to the log.
    const stepParticle = engine.stepParticle;
    const spy = vi.spyOn(engine, "stepParticle").mockImplementation((...args) => {
      const outcome = stepParticle(...args);
      for (const event of outcome?.events ?? []) event.msg = msg;
      return outcome;
    });
    try {
      const reworded = stepSimulation(before);
      expect(reworded.repairs).toBe(reference.repairs);
      expect(reworded.failures).toBe(reference.failures);
      expect(reworded.events.slice(before.events.length)).toEqual(emitted.map(event => ({ ...event, msg })));
    } finally {
      spy.mockRestore();
    }
  });

  it("does not mutate input and can resume after JSON serialization", () => {
    const initial = createSimulation(DEFAULT_PARAMS, 7);
    const snapshot = structuredClone(initial);
    const next = stepSimulation(initial, 120);
    expect(initial).toEqual(snapshot);
    expect(stepSimulation(JSON.parse(JSON.stringify(next)), 60)).toEqual(stepSimulation(initial, 180));
    expect(stepSimulation(initial, 0)).toEqual(initial);
    for (const n of [-1, 0.5, NaN, Infinity]) expect(() => stepSimulation(initial, n)).toThrow();
  });

  it("rejects invalid seed and parameters", () => {
    for (const seed of [-1, 1.5, NaN, Infinity, 4294967296]) expect(() => createSimulation(DEFAULT_PARAMS, seed)).toThrow();
    expect(() => createSimulation({ ...DEFAULT_PARAMS, humans: 13 }, 1)).toThrow();
    expect(() => createSimulation({ ...DEFAULT_PARAMS, feedbackRate: NaN }, 1)).toThrow();
  });

  it("samples empty and maximum populations and bounds the history", () => {
    const empty = createSimulation({ ...DEFAULT_PARAMS, humans: 0, agents: 0 }, 0);
    expect(getSimulationSample(empty)).toMatchObject({ tick: 0, time: 0, meanLevel: 1, l1: 0, corrupted: 0 });
    const max = createSimulation({ ...DEFAULT_PARAMS, humans: 12, agents: 12 }, 1);
    expect(max.particles).toHaveLength(24);
    const long = stepSimulation(empty, 600 * 60);
    expect(long.history).toHaveLength(600);
    expect(long.history[0].tick).toBe(60);
    expect(long.history.at(-1)?.tick).toBe(600 * 60);
  });

  it("tracks outcomes and caps events while preserving engine accounting", () => {
    const params = { ...DEFAULT_PARAMS, humans: 0, agents: 12, hallucinationRisk: 1, feedbackRate: 0, machineTransfer: 0 };
    const state = stepSimulation(createSimulation(params, 12), 30000);
    expect(state.events.length).toBeLessThanOrEqual(100);
    expect(state.failures).toBeGreaterThan(100);
    expect(state.events.every((event) => event.code === "hallucination" && event.kind === "bad")).toBe(true);
    expect(state.particles.some((particle) => particle.corrupted)).toBe(true);
    expect(state.history.at(-1)).toEqual(getSimulationSample(state));
  });

  it("counts machine transfers apart from completed SECI cycles", () => {
    const agents = { ...DEFAULT_PARAMS, humans: 0, agents: 12, hallucinationRisk: 0, machineTransfer: 1 };
    const transferring = stepSimulation(createSimulation(agents, 42), 60 * 60);
    expect(transferring.transfers).toBeGreaterThan(0);
    expect(transferring.cycles).toBeGreaterThan(0);
    expect(transferring.history.at(-1)).toMatchObject({ cycles: transferring.cycles, transfers: transferring.transfers });
    // Below the 0.6 threshold the transfer branch is never taken, so every level gained is a full cycle.
    const articulating = stepSimulation(createSimulation({ ...agents, machineTransfer: 0.6 }, 42), 60 * 60);
    expect(articulating.transfers).toBe(0);
    expect(articulating.cycles).toBeGreaterThan(0);
  });
});
