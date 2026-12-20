import { $, $$, money, signedMoney, pct, comb, pick } from "./core.js";

const SUIT_NAMES = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };

const TEMPLATES = [
  {
    id: "flush-flop",
    name: "Flush draw",
    street: "Flop",
    cardsToCome: 2,
    unseen: 47,
    hero: ["Ah", "9h"],
    board: ["Kh", "7h", "2c"],
    outs: 9,
    detail: "Any heart makes your flush. Count only the flush outs.",
  },
  {
    id: "oesd-flop",
    name: "Open-ended straight draw",
    street: "Flop",
    cardsToCome: 2,
    unseen: 47,
    hero: ["9s", "8d"],
    board: ["7c", "6h", "Ks"],
    outs: 8,
    detail: "Any 5 or 10 completes your straight.",
  },
  {
    id: "gutshot-flop",
    name: "Gutshot straight draw",
    street: "Flop",
    cardsToCome: 2,
    unseen: 47,
    hero: ["Qc", "Jd"],
    board: ["Ks", "9h", "2c"],
    outs: 4,
    detail: "Only a 10 completes your straight.",
  },
  {
    id: "combo-flop",
    name: "Combo draw",
    street: "Flop",
    cardsToCome: 2,
    unseen: 47,
    hero: ["9h", "8h"],
    board: ["7h", "2h", "Tc"],
    outs: 15,
    detail: "9 hearts, plus 3 non-heart jacks and 3 non-heart sixes = 15 clean outs.",
  },
  {
    id: "overcards-flop",
    name: "Two overcards",
    street: "Flop",
    cardsToCome: 2,
    unseen: 47,
    hero: ["As", "Qd"],
    board: ["7c", "5h", "2s"],
    outs: 6,
    detail: "Any ace or queen pairs you up. Count those six cards as clean outs for this drill.",
  },
  {
    id: "flush-turn",
    name: "Flush draw",
    street: "Turn",
    cardsToCome: 1,
    unseen: 46,
    hero: ["Qs", "8s"],
    board: ["As", "5s", "Kd", "Jc"],
    outs: 9,
    detail: "Any spade makes your flush. One card to come.",
  },
  {
    id: "oesd-turn",
    name: "Open-ended straight draw",
    street: "Turn",
    cardsToCome: 1,
    unseen: 46,
    hero: ["Th", "9h"],
    board: ["8c", "7d", "2s", "Ac"],
    outs: 8,
    detail: "Any 6 or jack completes your straight. One card to come.",
  },
  {
    id: "gutshot-turn",
    name: "Gutshot straight draw",
    street: "Turn",
    cardsToCome: 1,
    unseen: 46,
    hero: ["Ac", "Qd"],
    board: ["Kh", "Js", "4c", "2d"],
    outs: 4,
    detail: "Only a 10 completes your straight. One card to come.",
  },
];

const POT_OPTIONS = [60, 75, 80, 100, 120, 150, 175, 200];
const BET_OPTIONS = [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 100, 120, 150, 175, 200, 250, 300];

export function equityForOuts(outs, cardsToCome, unseen) {
  if (cardsToCome === 1) return outs / (unseen || 46);
  const total = comb(unseen || 47, 2);
  return 1 - comb((unseen || 47) - outs, 2) / total;
}

export function buildScenario(rng = Math.random) {
  const template = pick(TEMPLATES, rng);
  const pot = pick(POT_OPTIONS, rng);
  const equity = equityForOuts(template.outs, template.cardsToCome, template.unseen);

  // Break-even equity = B / (P + 2B), so the break-even bet is
  // B* = equity * P / (1 - 2 * equity), for equity below 50%.
  const threshold = equity < 0.5 ? (equity / (1 - 2 * equity)) * pot : Infinity;

  const callPool = BET_OPTIONS.filter((b) => b <= pot * 1.25 && b <= threshold * 0.94);
  const foldPool = BET_OPTIONS.filter((b) => b <= pot * 2.5 && b >= threshold * 1.06);
  const wantCall = equity >= 0.5 || rng() < 0.55;

  // Every bet in callPool is strictly below the break-even bet; every bet in
  // foldPool is strictly above it. So picking a pool sets the answer cleanly.
  let bet = null;
  if (wantCall) {
    if (callPool.length) bet = pick(callPool, rng);
    else if (foldPool.length) bet = pick(foldPool, rng);
  } else if (foldPool.length) {
    bet = pick(foldPool, rng);
  } else if (callPool.length) {
    bet = pick(callPool, rng);
  }

  if (bet === null) {
    const fallbackPool = equity >= 0.5 ? BET_OPTIONS.filter((b) => b <= pot * 1.25) : callPool;
    bet = fallbackPool.length ? pick(fallbackPool, rng) : 5;
  }

  const finalPot = pot + 2 * bet;
  const breakeven = bet / finalPot;
  const ev = equity * (pot + bet) - (1 - equity) * bet;
  const correct = equity > breakeven ? "call" : "fold";

  return { template, pot, bet, equity, breakeven, ev, finalPot, correct };
}

function cardHtml(code) {
  const suit = code.slice(-1);
  const rawRank = code.slice(0, -1);
  const rank = rawRank === "T" ? "10" : rawRank;
  const red = suit === "h" || suit === "d";
  const symbol = { s: "♠", h: "♥", d: "♦", c: "♣" }[suit];
  return (
    `<div class="playing-card small${red ? " red" : ""}" role="img" aria-label="${rank} of ${SUIT_NAMES[suit]}">` +
    `<div class="card-corner"><b>${rank}</b><span>${symbol}</span></div>` +
    `<div class="card-center" aria-hidden="true">${symbol}</div>` +
    `<div class="card-corner bottom" aria-hidden="true"><b>${rank}</b><span>${symbol}</span></div>` +
    "</div>"
  );
}

let state = null;
let els = null;

function newHand() {
  const scenario = buildScenario();
  state.scenario = scenario;
  state.answered = false;

  const { template, pot, bet } = scenario;

  els.street.textContent = template.street;
  els.cardsLeft.textContent = `${template.cardsToCome} card${template.cardsToCome === 1 ? "" : "s"} to come · ${template.unseen} unseen cards`;
  els.board.innerHTML = template.board.map(cardHtml).join("");
  els.hole.innerHTML = template.hero.map(cardHtml).join("");
  els.drawName.textContent = template.name;
  els.drawDetail.textContent = template.detail;
  els.pot.textContent = money(pot);
  els.bet.textContent = money(bet);
  els.call.textContent = money(bet);

  els.formulaEquity.textContent =
    template.cardsToCome === 2
      ? `Flop, N outs: 1 − C(47−N, 2) ÷ C(47, 2)`
      : `Turn, N outs: N ÷ 46`;

  els.explain.hidden = true;
  els.explain.innerHTML = "";
  els.next.disabled = true;

  els.decisions.forEach((button) => {
    button.disabled = false;
    button.classList.remove("correct", "wrong", "dim");
  });

  els.feedback.className = "poker-feedback";
  els.feedback.textContent =
    "Count your clean outs, estimate your equity, then compare it with the price.";

  updateStats();
}

function updateStats() {
  els.score.textContent = `${state.correct} / ${state.total}`;
  els.accuracy.textContent = state.total ? pct(state.correct / state.total, 0) : "—";
  els.accuracy.classList.toggle("gold", state.total > 0 && state.correct === state.total);
  els.streak.textContent = String(state.streak);
  els.best.textContent = String(state.best);
}

function explainHtml(scenario) {
  const { template, pot, bet, equity, breakeven, ev, finalPot, correct } = scenario;
  const equityMath =
    template.cardsToCome === 2
      ? `1 − C(${template.unseen - template.outs}, 2) ÷ C(${template.unseen}, 2)`
      : `${template.outs} ÷ ${template.unseen}`;
  const verdict =
    correct === "call"
      ? `Call — your ${pct(equity, 1)} equity is above the ${pct(breakeven, 1)} break-even point.`
      : `Fold — your ${pct(equity, 1)} equity is below the ${pct(breakeven, 1)} break-even point.`;

  return (
    `<div class="explain-row"><span class="label">Your equity</span><span class="value">` +
    `<b>${template.outs} clean outs</b>, ${template.cardsToCome} card${template.cardsToCome === 1 ? "" : "s"} to come: ` +
    `equity = ${equityMath} = <b>${pct(equity, 2)}</b>.` +
    `</span></div>` +
    `<div class="explain-row"><span class="label">Break-even equity</span><span class="value">` +
    `Call <b>${money(bet)}</b> to win a final pot of <b>${money(finalPot)}</b> (the ${money(pot)} pot plus the bet and your call).<br>` +
    `${money(bet)} ÷ ${money(finalPot)} = <b>${pct(breakeven, 2)}</b>.` +
    `</span></div>` +
    `<div class="explain-row"><span class="label">Expected value</span><span class="value">` +
    `EV(call) = ${pct(equity, 1)} × ${money(pot + 2 * bet)} − ${money(bet)} = <b>${signedMoney(ev, 2)}</b> per call.` +
    `</span></div>` +
    `<div class="verdict"><span>${verdict}</span><strong>${correct === "call" ? "Positive-EV call" : "Negative-EV call"}</strong></div>`
  );
}

function answer(decision) {
  if (state.answered || !state.scenario) return;
  const scenario = state.scenario;
  const correct = decision === scenario.correct;
  state.answered = true;
  state.total += 1;

  if (correct) {
    state.correct += 1;
    state.streak += 1;
    state.best = Math.max(state.best, state.streak);
    els.feedback.className = "poker-feedback good";
    els.feedback.textContent =
      decision === "call"
        ? `✓ Correct — calling is profitable. Your ${pct(scenario.equity, 1)} equity is above the ${pct(scenario.breakeven, 1)} break-even point.`
        : `✓ Correct — folding saves ${money(-scenario.ev, 2)} in expectation. Your ${pct(scenario.equity, 1)} equity is below the ${pct(scenario.breakeven, 1)} break-even point.`;
  } else {
    state.streak = 0;
    els.feedback.className = "poker-feedback bad";
    els.feedback.textContent =
      decision === "call"
        ? `Not quite — calling loses ${money(-scenario.ev, 2)} in expectation. Your ${pct(scenario.equity, 1)} equity is below the ${pct(scenario.breakeven, 1)} break-even point.`
        : `Not quite — this is a profitable call. Your ${pct(scenario.equity, 1)} equity is above the ${pct(scenario.breakeven, 1)} break-even point, worth ${money(scenario.ev, 2)} per call.`;
  }

  els.decisions.forEach((button) => {
    const picked = button.dataset.decision === decision;
    const isCorrect = button.dataset.decision === scenario.correct;
    button.disabled = true;
    button.classList.toggle("correct", isCorrect);
    button.classList.toggle("wrong", picked && !isCorrect);
    button.classList.toggle("dim", !picked && !isCorrect);
  });

  els.explain.innerHTML = explainHtml(scenario);
  els.explain.hidden = false;
  els.next.disabled = false;
  updateStats();
}

export function initPoker() {
  const root = $("#view-poker");
  if (!root) return;

  els = {
    score: $("#pk-score"),
    accuracy: $("#pk-accuracy"),
    streak: $("#pk-streak"),
    best: $("#pk-best"),
    street: $("#pk-street"),
    cardsLeft: $("#pk-cards-left"),
    board: $("#pk-board"),
    hole: $("#pk-hole"),
    drawName: $("#pk-draw-name"),
    drawDetail: $("#pk-draw-detail"),
    pot: $("#pk-pot"),
    bet: $("#pk-bet"),
    call: $("#pk-call"),
    decisions: $$(".decision-btn", root),
    feedback: $("#pk-feedback"),
    explain: $("#pk-explain"),
    next: $("#pk-next"),
    fresh: $("#pk-new"),
    formulaEquity: $("#pk-formula-equity"),
  };

  state = { total: 0, correct: 0, streak: 0, best: 0, answered: false, scenario: null };

  els.decisions.forEach((button) => {
    button.addEventListener("click", () => answer(button.dataset.decision));
  });
  els.next.addEventListener("click", newHand);
  els.fresh.addEventListener("click", newHand);

  newHand();
}
