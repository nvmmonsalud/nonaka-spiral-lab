import { describe, expect, it } from "vitest";
import {
  COOLDOWN_MIN,
  CYCLES_TO_ESCALATE,
  NEXT_QUADRANT,
  QUADRANTS,
  convertChance,
  convertParticle,
  countLevels,
  createParticle,
  levelCountsEqual,
  meanLevel,
  stepParticle,
  type Particle,
  type Quad,
  type SimParams,
} from "../src/lib/spiral-engine";

// convertChance(P) = 0.905
const P: SimParams = {
  humans: 6,
  agents: 3,
  baRedundancy: 0.7,
  baChaos: 0.6,
  baAutonomy: 0.6,
  feedbackRate: 0.85,
  machineTransfer: 0.7,
  hallucinationRisk: 0.2,
};

/** Returns the given values in order; throws once the script is exhausted. */
const scripted = (...vals: number[]) => {
  let i = 0;
  return () => {
    if (i >= vals.length) throw new Error("scripted rng exhausted");
    return vals[i++];
  };
};

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const make = (kind: Particle["kind"], quad: Quad, level = 1): Particle => ({
  ...createParticle(1, kind, () => 0.5),
  quad,
  level,
  cooldown: 0,
});

describe("convertChance", () => {
  it("weights redundancy highest and clamps to 0.15–0.95", () => {
    expect(convertChance(P)).toBeCloseTo(0.905, 5);
    expect(convertChance({ ...P, baRedundancy: 0, baChaos: 0, baAutonomy: 0, feedbackRate: 0 })).toBe(0.15);
    expect(convertChance({ ...P, baRedundancy: 1, baChaos: 1, baAutonomy: 1, feedbackRate: 1 })).toBe(0.95);
  });
});

describe("convertParticle", () => {
  it("advances a human one quadrant on success", () => {
    const pt = make("human", "S");
    const out = convertParticle(pt, P, scripted(0));
    expect(out.result).toBe("ok");
    expect(pt.quad).toBe("E");
    expect(out.cycles).toBe(0);
  });

  it("escalates level and scores on a full cycle", () => {
    const pt = make("human", "I");
    const out = convertParticle(pt, P, scripted(0));
    expect(pt.quad).toBe("S");
    expect(pt.level).toBe(2);
    expect(out.cycles).toBe(1);
    expect(out.transfers).toBe(0);
    expect(out.score).toBe(20);
    expect(out.events.map((event) => event.msg)).toEqual(["Knowledge escalated to level 2 (human)."]);
    expect(out.events).toMatchObject([{ code: "levelUp", kind: "info", levelBefore: 1, levelAfter: 2 }]);
  });

  it("needs more clean cycles to reach each wider level", () => {
    expect(CYCLES_TO_ESCALATE).toEqual({ 1: 1, 2: 3, 3: 6 });
    const pt = make("human", "I", 2);
    const cycle = () => {
      pt.quad = "I";
      return convertParticle(pt, P, scripted(0));
    };
    for (const progress of [1, 2]) {
      const out = cycle();
      expect(pt.level).toBe(2);
      expect(pt.progress).toBe(progress);
      // A cycle that does not escalate still counts and scores at the level held.
      expect(out).toMatchObject({ cycles: 1, score: 20, events: [] });
    }
    expect(cycle()).toMatchObject({ cycles: 1, score: 30 });
    expect(pt.level).toBe(3);
    expect(pt.progress).toBe(0);
  });

  it("drops newly corrupted knowledge one level and restarts that level", () => {
    const pt = make("agent", "E", 3);
    pt.progress = 4;
    const out = convertParticle(pt, { ...P, hallucinationRisk: 1 }, scripted(0, 0));
    expect(pt).toMatchObject({ corrupted: true, level: 2, progress: 0, quad: "E" });
    // The event reports the level the knowledge held when it was falsified.
    expect(out.events[0].msg).toMatch(/at level 3/);
    // Already corrupted knowledge has nothing further to lose.
    const repeated = convertParticle(pt, { ...P, hallucinationRisk: 1 }, scripted(0, 0));
    expect(pt.level).toBe(2);
    const floor = make("human", "C");
    const atFloor = convertParticle(floor, { ...P, baRedundancy: 0.1 }, scripted(0, 0));
    expect(floor).toMatchObject({ corrupted: true, level: 1 });
    expect(out.events).toMatchObject([{ code: "hallucination", levelBefore: 3, levelAfter: 2 }]);
    expect(repeated.events).toMatchObject([{ code: "hallucination", levelBefore: 2, levelAfter: 2 }]);
    expect(atFloor.events).toMatchObject([{ code: "contextFailure", levelBefore: 1, levelAfter: 1 }]);
  });

  it("reports a machine transfer that reaches the inter-organizational level", () => {
    const pt = make("agent", "S", 3);
    pt.progress = 5;
    const out = convertParticle(pt, { ...P, machineTransfer: 0.9 }, scripted(0, 0));
    expect(pt.level).toBe(4);
    expect(out.transfers).toBe(1);
    expect(out.events[0].msg).toMatch(/crossed the organizational boundary/);
    expect(out.events).toMatchObject([{ code: "transfer", kind: "ok", levelBefore: 3, levelAfter: 4 }]);
    // At the top level a transfer still counts and scores, without a new event.
    expect(convertParticle(pt, { ...P, machineTransfer: 0.9 }, scripted(0, 0))).toMatchObject({ transfers: 1, score: 40, events: [] });
  });

  it("stalls without moving when the roll fails", () => {
    const pt = make("human", "E");
    const out = convertParticle(pt, P, scripted(0.99));
    expect(out.result).toBe("stall");
    expect(pt.quad).toBe("E");
  });

  it("regresses to S in a very chaotic ba on a failed roll", () => {
    const pt = make("human", "E");
    const out = convertParticle(pt, { ...P, baChaos: 0.8 }, scripted(0.99, 0));
    expect(out.result).toBe("regress");
    expect(pt.quad).toBe("S");
  });

  it("corrupts an agent's externalization when hallucination fires", () => {
    const pt = make("agent", "E");
    const out = convertParticle(pt, { ...P, hallucinationRisk: 1 }, scripted(0, 0));
    expect(out.result).toBe("stall");
    expect(pt.corrupted).toBe(true);
    expect(pt.quad).toBe("E");
    expect(out.events[0].kind).toBe("bad");
    expect(out.events).toMatchObject([{ code: "hallucination", levelBefore: 1, levelAfter: 1 }]);
  });

  it("never hallucinates humans", () => {
    const pt = make("human", "E");
    convertParticle(pt, { ...P, hallucinationRisk: 1 }, scripted(0));
    expect(pt.corrupted).toBe(false);
  });

  it("fails combination without shared context (green milk)", () => {
    const pt = make("human", "C");
    const out = convertParticle(pt, { ...P, baRedundancy: 0.1 }, scripted(0, 0));
    expect(out.result).toBe("stall");
    expect(pt.corrupted).toBe(true);
    expect(out.events[0].msg).toMatch(/green milk/);
  });

  it("records the actual level after each context failure, even when already corrupted", () => {
    const pt = make("human", "C", 4);
    const fail = () => convertParticle(pt, { ...P, baRedundancy: 0.1 }, scripted(0, 0));
    const first = fail();
    const repeated = fail();
    expect(pt).toMatchObject({ level: 3, corrupted: true });
    expect(first.events).toMatchObject([{ code: "contextFailure", kind: "bad", levelBefore: 4, levelAfter: 3 }]);
    expect(repeated.events).toMatchObject([{ code: "contextFailure", kind: "bad", levelBefore: 3, levelAfter: 3 }]);
  });

  it("counts a machine transfer as a transfer, not as a SECI cycle", () => {
    const pt = make("agent", "S");
    const out = convertParticle(pt, { ...P, machineTransfer: 0.9 }, scripted(0, 0));
    expect(out.result).toBe("transfer");
    expect(pt.quad).toBe("S");
    expect(pt.level).toBe(2);
    expect(out.cycles).toBe(0);
    expect(out.transfers).toBe(1);
    expect(out.score).toBe(20);
    expect(out.events).toEqual([]);
  });

  it("refuses to machine-transfer corrupted knowledge", () => {
    const pt = make("agent", "C", 2);
    pt.corrupted = true;
    // two draws: the conversion roll, then the transfer roll
    const out = convertParticle(pt, { ...P, machineTransfer: 1 }, scripted(0, 0));
    expect(out.result).toBe("stall");
    expect(out.events[0].kind).toBe("warn");
    expect(out.events[0].msg).toMatch(/needs human review/);
    expect(out.events).toMatchObject([{ code: "transferRefused", levelBefore: 2, levelAfter: 2 }]);
    expect(pt.level).toBe(2);
    expect(pt.quad).toBe("C");
    expect(pt.corrupted).toBe(true);
    expect(out.cycles).toBe(0);
    expect(out.transfers).toBe(0);
    expect(out.score).toBe(0);
  });

  it("repairs corrupted knowledge through the feedback loop", () => {
    const pt = make("human", "E");
    pt.corrupted = true;
    const out = convertParticle(pt, { ...P, feedbackRate: 1 }, scripted(0, 0));
    expect(pt.corrupted).toBe(false);
    expect(pt.quad).toBe("C");
    expect(out.events[0].kind).toBe("ok");
    expect(out.events).toMatchObject([{ code: "repair", levelBefore: 1, levelAfter: 1 }]);
  });

  it("keeps knowledge corrupted when there is no feedback loop", () => {
    const pt = make("human", "E");
    pt.corrupted = true;
    convertParticle(pt, { ...P, feedbackRate: 0 }, scripted(0, 0));
    expect(pt.corrupted).toBe(true);
    expect(pt.quad).toBe("C");
  });

  it("needs machineTransfer strictly above 0.6 before agents skip articulation", () => {
    const pt = make("agent", "S");
    const out = convertParticle(pt, { ...P, machineTransfer: 0.6 }, scripted(0));
    expect(out.result).toBe("ok");
    expect(pt.quad).toBe("E");
  });

  it("caps level at 4", () => {
    const pt = make("human", "I", 4);
    const out = convertParticle(pt, P, scripted(0));
    expect(pt.level).toBe(4);
    expect(out).toMatchObject({ cycles: 1, score: 40, events: [] });
  });
});

describe("stepParticle", () => {
  it("does nothing until the particle arrives", () => {
    const pt = make("human", "S");
    expect(stepParticle(pt, 0.1, false, P, scripted(0))).toBeNull();
    expect(pt.quad).toBe("S");
  });

  it("waits out its own cooldown", () => {
    const pt = { ...make("human", "S"), cooldown: 1 };
    expect(stepParticle(pt, 0.5, true, P, scripted(0))).toBeNull();
    expect(pt.cooldown).toBeCloseTo(0.5, 5);
  });

  it("converts and re-arms its cooldown", () => {
    const pt = make("human", "S");
    const out = stepParticle(pt, 0.016, true, P, scripted(0, 0));
    expect(out?.result).toBe("ok");
    expect(pt.cooldown).toBeGreaterThanOrEqual(COOLDOWN_MIN);
  });

  it("leaves the cooldown alone after a regression", () => {
    const pt = make("human", "E");
    const out = stepParticle(pt, 0.016, true, { ...P, baChaos: 0.8 }, scripted(0.99, 0));
    expect(out?.result).toBe("regress");
    expect(pt.cooldown).toBeLessThanOrEqual(0);
  });

  it("cannot regress out of socialization, so a failed roll re-arms the cooldown", () => {
    // Chaos regression has nowhere to go from S. If it "regressed" to S the particle
    // would stay on its anchor and retry on the next frame, so conversion odds would
    // scale with frame rate instead of with COOLDOWN_MIN.
    const pt = make("human", "S");
    // 0.99 fails the conversion roll, then 0 passes the chaos roll: without the guard
    // that second draw regresses to S and leaves the cooldown at <= 0.
    const out = stepParticle(pt, 0.016, true, { ...P, baChaos: 0.8 }, scripted(0.99, 0, 0));
    expect(out?.result).toBe("stall");
    expect(pt.quad).toBe("S");
    expect(pt.cooldown).toBeGreaterThanOrEqual(COOLDOWN_MIN);
  });

  it("scales throughput with population (no shared cooldown)", () => {
    const run = (n: number) => {
      const rng = mulberry32(42);
      const parts = Array.from({ length: n }, (_, i) => createParticle(i, "human", rng));
      let attempts = 0;
      for (let t = 0; t < 20; t += 1 / 60) {
        for (const pt of parts) if (stepParticle(pt, 1 / 60, true, P, rng)) attempts++;
      }
      return attempts;
    };
    expect(run(8)).toBeGreaterThan(run(1) * 4);
  });
});

describe("level stats", () => {
  const at = (...levels: number[]) => levels.map((l) => make("human", "S", l));

  it("counts particles per level, folding anything above 3 into l4", () => {
    expect(countLevels(at(1, 1, 2, 3, 4, 4))).toEqual({ l1: 2, l2: 1, l3: 1, l4: 2 });
  });

  it("compares counts structurally", () => {
    expect(levelCountsEqual({ l1: 1, l2: 2, l3: 3, l4: 4 }, { l1: 1, l2: 2, l3: 3, l4: 4 })).toBe(true);
    expect(levelCountsEqual({ l1: 1, l2: 2, l3: 3, l4: 4 }, { l1: 1, l2: 2, l3: 4, l4: 3 })).toBe(false);
  });

  it("averages levels, defaulting to 1 when there are no particles", () => {
    expect(meanLevel([])).toBe(1);
    expect(meanLevel(at(1, 3))).toBe(2);
  });
});

describe("QUADRANTS geometry", () => {
  const byKey = Object.fromEntries(QUADRANTS.map((q) => [q.key, q]));

  it("places each quadrant by Nonaka's matrix (columns = to, rows = from)", () => {
    for (const q of QUADRANTS) {
      expect(q.x).toBe(q.to === "explicit" ? 1 : 0);
      expect(q.y).toBe(q.from === "explicit" ? 1 : 0);
    }
  });

  it("moves between adjacent cells on every step, including I → S", () => {
    for (const q of QUADRANTS) {
      const n = byKey[NEXT_QUADRANT[q.key]];
      expect(Math.abs(q.x - n.x) + Math.abs(q.y - n.y)).toBe(1);
    }
  });
});

describe("corrupted cycle safeguards", () => {
  it("does not repair agent knowledge when no humans are present", () => {
    const pt = make("agent", "E");
    pt.corrupted = true;
    // Only the conversion and hallucination rolls: no human means no feedback draw.
    const out = convertParticle(pt, { ...P, humans: 0, hallucinationRisk: 0, feedbackRate: 1, machineTransfer: 0 }, scripted(0, 0.5));
    expect(pt).toMatchObject({ quad: "C", level: 1, corrupted: true });
    expect(out.events).toEqual([]);
  });

  it("does not score or escalate an unrepaired corrupted cycle", () => {
    const pt = make("human", "I");
    pt.corrupted = true;
    const out = convertParticle(pt, { ...P, feedbackRate: 0 }, scripted(0, 0.5, 0.5));
    expect(pt.corrupted).toBe(true);
    expect(pt.level).toBe(1);
    expect(out.cycles).toBe(0);
    expect(out.score).toBe(0);
  });

  it("scores a cycle repaired by human feedback", () => {
    const pt = make("agent", "I");
    pt.corrupted = true;
    const out = convertParticle(pt, { ...P, feedbackRate: 1, machineTransfer: 0 }, scripted(0, 0, 0.5));
    expect(pt.corrupted).toBe(false);
    expect(pt.level).toBe(2);
    expect(out.cycles).toBe(1);
    expect(out.score).toBe(20);
    expect(out.events).toMatchObject([
      { code: "repair", kind: "ok", levelBefore: 1, levelAfter: 1 },
      { code: "levelUp", kind: "info", levelBefore: 1, levelAfter: 2 },
    ]);
  });
});
