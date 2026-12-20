import { describe, expect, test } from "bun:test";
import { cardValue, handValue, isNatural, basicStrategy } from "../src/blackjack.js";
import { betWins, wheelFor, simulateSystem } from "../src/roulette.js";
import { equityForOuts, buildScenario } from "../src/poker.js";
import { blendedEdge, oddsMultiplierFor, oddsWin } from "../src/craps.js";
import { MACHINES, drawOutcome, reelsForOutcome, runAudit } from "../src/slots.js";

// Small seeded random number generator so odds simulations give the same result every run.
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const card = (rank) => ({ rank });

describe("blackjack strategy", () => {
  test("hand values treat aces as soft or hard", () => {
    expect(cardValue("A")).toBe(11);
    expect(cardValue("K")).toBe(10);
    expect(cardValue("7")).toBe(7);
    expect(handValue([card("A"), card("9")])).toEqual({ total: 20, soft: true });
    expect(handValue([card("A"), card("6"), card("10")])).toEqual({ total: 17, soft: false });
    expect(handValue([card("10"), card("10"), card("2")])).toEqual({ total: 22, soft: false });
  });

  test("naturals are two-card 21s only", () => {
    expect(isNatural([card("A"), card("K")])).toBe(true);
    expect(isNatural([card("A"), card("6"), card("4")])).toBe(false);
  });

  test("hard totals", () => {
    const cases = [
      [[card("10"), card("6")], "10", "H"],
      [[card("10"), card("6")], "6", "S"],
      [[card("10"), card("2")], "4", "S"],
      [[card("10"), card("2")], "2", "H"],
      [[card("6"), card("5")], "A", "H"],
      [[card("6"), card("5")], "5", "D"],
      [[card("6"), card("4")], "9", "D"],
      [[card("6"), card("4")], "10", "H"],
      [[card("5"), card("4")], "3", "D"],
      [[card("5"), card("4")], "2", "H"],
      [[card("10"), card("7")], "A", "S"],
    ];
    for (const [cards, up, action] of cases) {
      expect(basicStrategy(cards, card(up))).toBe(action);
    }
  });

  test("soft totals", () => {
    const cases = [
      [[card("A"), card("9")], "6", "S"],
      [[card("A"), card("8")], "6", "S"],
      [[card("A"), card("7")], "2", "S"],
      [[card("A"), card("7")], "3", "D"],
      [[card("A"), card("7")], "7", "S"],
      [[card("A"), card("7")], "9", "H"],
      [[card("A"), card("6")], "3", "D"],
      [[card("A"), card("6")], "2", "H"],
      [[card("A"), card("2")], "5", "D"],
      [[card("A"), card("2")], "4", "H"],
    ];
    for (const [cards, up, action] of cases) {
      expect(basicStrategy(cards, card(up))).toBe(action);
    }
  });

  test("pairs", () => {
    const cases = [
      ["A", "6", "P"],
      ["8", "6", "P"],
      ["10", "6", "S"],
      ["5", "9", "D"],
      ["5", "10", "H"],
      ["9", "7", "S"],
      ["9", "6", "P"],
      ["7", "7", "P"],
      ["7", "8", "H"],
      ["6", "6", "P"],
      ["6", "7", "H"],
      ["4", "5", "P"],
      ["4", "4", "H"],
      ["3", "7", "P"],
      ["3", "8", "H"],
      ["2", "7", "P"],
      ["2", "8", "H"],
    ];
    for (const [rank, up, action] of cases) {
      expect(basicStrategy([card(rank), card(rank)], card(up))).toBe(action);
    }
  });

  test("falls back cleanly when double or split is not allowed", () => {
    expect(basicStrategy([card("6"), card("5")], card("5"), { canDouble: false })).toBe("H");
    expect(basicStrategy([card("A"), card("7")], card("4"), { canDouble: false })).toBe("S");
    expect(basicStrategy([card("A"), card("6")], card("3"), { canDouble: false })).toBe("H");
    expect(basicStrategy([card("8"), card("8")], card("6"), { canSplit: false })).toBe("S");
    expect(basicStrategy([card("A"), card("A")], card("6"), { canSplit: false })).toBe("H");
  });
});

describe("roulette odds", () => {
  const STANDARD_BETS = [
    ["red", 1],
    ["black", 1],
    ["odd", 1],
    ["even", 1],
    ["low", 1],
    ["high", 1],
    ["dozen1", 2],
    ["dozen2", 2],
    ["dozen3", 2],
    ["col1", 2],
    ["col2", 2],
    ["col3", 2],
    ["straight", 35],
  ];

  function rtpFor(betKey, pays, wheelType, straightNumber = "17") {
    const pockets = wheelFor(wheelType);
    const wins = pockets.filter((pocket) => betWins(betKey, pocket, straightNumber)).length;
    return (wins * (pays + 1)) / pockets.length;
  }

  test("wheels have the right pockets and unique numbers", () => {
    const european = wheelFor("european");
    const american = wheelFor("american");
    expect(european.length).toBe(37);
    expect(american.length).toBe(38);
    expect(new Set(european.map((p) => p.id)).size).toBe(37);
    expect(new Set(american.map((p) => p.id)).size).toBe(38);
    expect(european.filter((p) => p.color === "green").length).toBe(1);
    expect(american.filter((p) => p.color === "green").length).toBe(2);
    expect(american.some((p) => p.id === "00")).toBe(true);
  });

  test("every standard bet returns 36/37 on the European wheel", () => {
    for (const [betKey, pays] of STANDARD_BETS) {
      expect(rtpFor(betKey, pays, "european")).toBeCloseTo(36 / 37, 12);
    }
  });

  test("every standard bet returns 36/38 on the American wheel", () => {
    for (const [betKey, pays] of STANDARD_BETS) {
      expect(rtpFor(betKey, pays, "american")).toBeCloseTo(36 / 38, 12);
    }
  });

  test("straight bets on 0 and 00 follow the same edge", () => {
    expect(rtpFor("straight", 35, "european", "0")).toBeCloseTo(36 / 37, 12);
    expect(rtpFor("straight", 35, "american", "0")).toBeCloseTo(36 / 38, 12);
    expect(rtpFor("straight", 35, "american", "00")).toBeCloseTo(36 / 38, 12);
  });

  test("flat betting simulator keeps the stake fixed and tracks the bankroll", () => {
    const sim = simulateSystem({
      wheelType: "european",
      betKey: "red",
      system: "flat",
      spins: 50,
      bankroll: 10000,
      baseBet: 10,
      tableMax: 10000,
      rng: seeded(7),
    });
    expect(sim.spinsPlayed).toBe(50);
    expect(sim.path.length).toBe(51);
    expect(sim.path[0]).toBe(10000);
    expect(sim.finalBankroll).toBeCloseTo(10000 + sim.net, 9);
    expect(sim.maxStakeUsed).toBe(10);
  });

  test("progression stays under the table max and stops when the bankroll runs out", () => {
    const martingale = simulateSystem({
      betKey: "red",
      system: "martingale",
      spins: 200,
      bankroll: 1000000,
      baseBet: 10,
      tableMax: 50,
      rng: seeded(11),
    });
    expect(martingale.maxStakeUsed).toBeLessThanOrEqual(50);

    // rng() = 0.9 lands on pocket 12 (red) every spin, so a black bet always loses.
    const bust = simulateSystem({
      betKey: "black",
      system: "flat",
      spins: 100,
      bankroll: 15,
      baseBet: 10,
      tableMax: 100,
      rng: () => 0.9,
    });
    expect(bust.stoppedEarly).toBe(true);
    expect(bust.spinsPlayed).toBe(1);
    expect(bust.finalBankroll).toBe(5);
    expect(bust.net).toBe(-10);
  });
});

describe("poker pot odds", () => {
  test("equity uses exact combinations", () => {
    expect(equityForOuts(9, 2, 47)).toBeCloseTo(1 - 703 / 1081, 12);
    expect(equityForOuts(15, 2, 47)).toBeCloseTo(1 - 496 / 1081, 12);
    expect(equityForOuts(9, 1, 46)).toBeCloseTo(9 / 46, 12);
    expect(equityForOuts(4, 1, 46)).toBeCloseTo(4 / 46, 12);
  });

  test("generated scenarios have consistent equity, break-even, EV and verdict", () => {
    for (let seed = 1; seed <= 400; seed += 1) {
      const scenario = buildScenario(seeded(seed));
      const { template, pot, bet, equity, breakeven, ev, finalPot, correct } = scenario;

      expect(equity).toBeCloseTo(equityForOuts(template.outs, template.cardsToCome, template.unseen), 12);
      expect(template.hero.length).toBe(2);
      expect(template.board.length).toBe(template.cardsToCome === 2 ? 3 : 4);
      expect(finalPot).toBe(pot + 2 * bet);
      expect(breakeven).toBeCloseTo(bet / finalPot, 12);
      expect(ev).toBeCloseTo(equity * finalPot - bet, 9);
      expect(ev).toBeCloseTo(equity * (pot + bet) - (1 - equity) * bet, 9);
      expect(correct).toBe(equity > breakeven ? "call" : "fold");
      expect(Math.abs(ev)).toBeGreaterThan(1e-6);
      if (correct === "call") expect(ev).toBeGreaterThan(0);
      else expect(ev).toBeLessThan(0);
    }
  });
});

describe("craps odds", () => {
  test("pass line edge is 7/495", () => {
    expect(blendedEdge("none")).toBeCloseTo(7 / 495, 12);
    expect(blendedEdge(null)).toBeCloseTo(7 / 495, 12);
  });

  test("odds multiples scale the blended edge correctly", () => {
    const passEdge = 7 / 495;
    for (const [mode, multiple] of [["1", 1], ["2", 2], ["5", 5], ["10", 10]]) {
      const expected = passEdge / (1 + (2 / 3) * multiple);
      expect(blendedEdge(mode)).toBeCloseTo(expected, 12);
    }
    const average345 = (6 * 3 + 8 * 4 + 10 * 5) / 24;
    expect(blendedEdge("345")).toBeCloseTo(passEdge / (1 + (2 / 3) * average345), 12);
  });

  test("displayed edges round to the values shown in the UI", () => {
    const shown = (mode) => (blendedEdge(mode) * 100).toFixed(2);
    expect(shown("none")).toBe("1.41");
    expect(shown("1")).toBe("0.85");
    expect(shown("2")).toBe("0.61");
    expect(shown("345")).toBe("0.37");
    expect(shown("5")).toBe("0.33");
    expect(shown("10")).toBe("0.18");
  });

  test("3-4-5x odds multiples and true-odds payouts", () => {
    expect(oddsMultiplierFor("345", 4)).toBe(3);
    expect(oddsMultiplierFor("345", 10)).toBe(3);
    expect(oddsMultiplierFor("345", 5)).toBe(4);
    expect(oddsMultiplierFor("345", 9)).toBe(4);
    expect(oddsMultiplierFor("345", 6)).toBe(5);
    expect(oddsMultiplierFor("345", 8)).toBe(5);
    expect(oddsMultiplierFor("none", 6)).toBe(0);
    expect(oddsMultiplierFor("2", 9)).toBe(2);

    expect(oddsWin(4, 10)).toBe(20);
    expect(oddsWin(10, 10)).toBe(20);
    expect(oddsWin(5, 10)).toBe(15);
    expect(oddsWin(9, 10)).toBe(15);
    expect(oddsWin(6, 10)).toBe(12);
    expect(oddsWin(8, 10)).toBe(12);
    expect(oddsWin(7, 10)).toBe(0);
    expect(oddsWin(4, 0)).toBe(0);
  });
});

describe("slots RTP", () => {
  const EXPECTED = {
    cherry: { rtp: 0.9, top: 25 },
    lucky: { rtp: 0.96, top: 100 },
    vault: { rtp: 0.945, top: 2000 },
  };

  test("payout probabilities sum to 1 and RTP matches the table", () => {
    for (const [key, { rtp, top }] of Object.entries(EXPECTED)) {
      const machine = MACHINES[key];
      const totalP = machine.outcomes.reduce((sum, o) => sum + o.p, 0);
      const expectedRtp = machine.outcomes.reduce((sum, o) => sum + o.mult * o.p, 0);
      expect(totalP).toBeCloseTo(1, 9);
      expect(expectedRtp).toBeCloseTo(machine.rtp, 12);
      expect(machine.rtp).toBeCloseTo(rtp, 9);
      expect(Math.max(...machine.outcomes.map((o) => o.mult))).toBe(top);
    }
  });

  test("drawOutcome covers the first and last outcome", () => {
    for (const key of Object.keys(EXPECTED)) {
      const machine = MACHINES[key];
      expect(drawOutcome(machine, () => 0)).toBe(machine.outcomes[0]);
      expect(drawOutcome(machine, () => 0.9999999)).toBe(machine.outcomes[machine.outcomes.length - 1]);
    }
  });

  test("every winning payout has a matching reel visual", () => {
    for (const key of Object.keys(EXPECTED)) {
      const machine = MACHINES[key];
      for (const outcome of machine.outcomes) {
        const reels = reelsForOutcome(outcome.mult, machine, seeded(outcome.mult + 1));
        expect(reels.length).toBe(3);
        for (const symbol of reels) expect(machine.symbols).toContain(symbol);
        if (outcome.mult === 0) expect(new Set(reels).size).toBe(3);
        else expect(new Set(reels).size).toBeLessThan(3);
      }
      expect(reelsForOutcome(25, MACHINES.cherry, seeded(1))).toEqual(["diamond", "diamond", "diamond"]);
      expect(reelsForOutcome(2000, MACHINES.vault, seeded(1))).toEqual(["star", "star", "star"]);
    }
  });

  test("long-run audit lands near the theoretical RTP", () => {
    for (const [key, { rtp }] of Object.entries(EXPECTED)) {
      const audit = runAudit(key, {
        players: 200,
        spinsPerPlayer: 1500,
        startingCredits: 100,
        stake: 1,
        rng: seeded(42),
      });
      expect(audit.rtp).toBeCloseTo(audit.totalReturned / audit.totalWagered, 12);
      expect(audit.rtp).toBeCloseTo(rtp, 1);
      expect(audit.totalSpins).toBeLessThanOrEqual(200 * 1500);
      expect(audit.totalSpins).toBeGreaterThan(0);
      expect(audit.profitablePct).toBeGreaterThanOrEqual(0);
      expect(audit.profitablePct).toBeLessThanOrEqual(1);
      expect(audit.bustedPct).toBeGreaterThanOrEqual(0);
      expect(audit.bustedPct).toBeLessThanOrEqual(1);
    }
  });
});
