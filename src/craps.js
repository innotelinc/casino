import { $, money, signedMoney, pct, setSignedClass } from "./core.js";

const START_BANKROLL = 1000;
const PASS_BET = 10;
const PASS_EDGE = 7 / 495; // 1.4141...%

const PIPS = {
  1: [[2, 2]],
  2: [[1, 1], [3, 3]],
  3: [[1, 1], [2, 2], [3, 3]],
  4: [[1, 1], [1, 3], [3, 1], [3, 3]],
  5: [[1, 1], [1, 3], [2, 2], [3, 1], [3, 3]],
  6: [[1, 1], [1, 3], [2, 1], [2, 3], [3, 1], [3, 3]],
};

const ODDS_LABELS = {
  none: "Pass line only",
  1: "Pass line + 1x odds",
  2: "Pass line + 2x odds",
  345: "Pass line + 3-4-5x odds",
  5: "Pass line + 5x odds",
  10: "Pass line + 10x odds",
};

export function oddsMultiplierFor(mode, point) {
  if (mode === "none" || mode == null) return 0;
  if (mode === "345") {
    if (point === 4 || point === 10) return 3;
    if (point === 5 || point === 9) return 4;
    if (point === 6 || point === 8) return 5;
    return 0;
  }
  const value = Number(mode);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function oddsWin(point, stake) {
  if (!stake) return 0;
  if (point === 4 || point === 10) return stake * 2;
  if (point === 5 || point === 9) return stake * 1.5;
  if (point === 6 || point === 8) return stake * 1.2;
  return 0;
}

/**
 * Blended house edge per dollar wagered for a $1 pass line bet plus the
 * selected odds policy, assuming odds are always taken when a point is set.
 */
export function blendedEdge(mode) {
  if (mode === "none" || mode == null) return PASS_EDGE;
  let averageOdds;
  if (mode === "345") {
    // Point distribution: 4/10 (6 ways, 3x), 5/9 (8 ways, 4x), 6/8 (10 ways, 5x).
    averageOdds = (6 * 3 + 8 * 4 + 10 * 5) / 24;
  } else {
    averageOdds = Number(mode) || 0;
  }
  const expectedOddsWager = (2 / 3) * averageOdds;
  return PASS_EDGE / (1 + expectedOddsWager);
}

function whole(value) {
  return Math.abs(value - Math.round(value)) < 0.005;
}

function cash(value) {
  return whole(value) ? money(Math.round(value)) : money(value, 2);
}

function signedCash(value) {
  return whole(value) ? signedMoney(Math.round(value)) : signedMoney(value, 2);
}

let state = null;
let els = null;

function freshState() {
  return {
    bankroll: START_BANKROLL,
    pnl: 0,
    rolls: 0,
    points: 0,
    point: null,
    passBet: 0,
    oddsBet: 0,
    last: null,
    rolling: false,
  };
}

function pipsHtml(value) {
  return PIPS[value]
    .map(([row, col]) => `<span class="pip" style="grid-area:${row} / ${col}"></span>`)
    .join("");
}

function setDie(el, value, rolling = false, label = "die") {
  if (!value) {
    el.innerHTML =
      '<span style="grid-area:2 / 2;align-self:center;justify-self:center;color:rgba(19,36,29,.35);font-family:Georgia,serif;font-size:1.9rem;line-height:1" aria-hidden="true">?</span>';
    el.setAttribute("aria-label", label);
    el.classList.remove("rolling");
    return;
  }
  el.innerHTML = pipsHtml(value);
  el.setAttribute("aria-label", `${label} showing ${value}`);
  el.classList.remove("rolling");
  if (rolling) {
    // Restart the CSS animation even on rapid rolls.
    void el.offsetWidth;
    el.classList.add("rolling");
  }
}

function renderDice(rolling = false) {
  const d1 = state.last?.d1 ?? null;
  const d2 = state.last?.d2 ?? null;
  setDie(els.die1, d1, rolling, "First die");
  setDie(els.die2, d2, rolling, "Second die");
}

function renderAll() {
  els.bankroll.textContent = cash(state.bankroll);
  els.pnl.textContent = signedCash(state.pnl);
  setSignedClass(els.pnl, state.pnl);
  els.rolls.textContent = String(state.rolls);
  els.pointsMade.textContent = String(state.points);

  const pointOn = state.point !== null;
  els.puck.textContent = pointOn ? "ON" : "OFF";
  els.puck.classList.toggle("on", pointOn);
  els.point.textContent = pointOn ? String(state.point) : "—";

  els.passBet.textContent = cash(pointOn ? state.passBet : PASS_BET);
  els.oddsBet.textContent = cash(pointOn ? state.oddsBet : 0);

  renderDice(false);

  if (state.last) {
    els.diceTotal.textContent = state.last.totalLabel;
    els.result.textContent = state.last.resultText;
    els.result.className = `craps-result${state.last.tone ? ` ${state.last.tone}` : ""}`;
  } else {
    els.diceTotal.textContent = "Roll to start a come-out.";
    els.result.textContent = "Place your pass line bet and roll.";
    els.result.className = "craps-result";
  }

  updateEdgeReadout();
}

function updateEdgeReadout() {
  const mode = els.oddsMode.value;
  const edge = blendedEdge(mode);
  els.blendedEdge.textContent = pct(edge, 2);
  els.edgeNote.textContent = `${ODDS_LABELS[mode] || "Pass line"} · per dollar wagered`;
}

function resolveRoll() {
  const d1 = 1 + Math.floor(Math.random() * 6);
  const d2 = 1 + Math.floor(Math.random() * 6);
  const total = d1 + d2;
  state.rolls += 1;

  // Come-out roll: no point is on.
  if (state.point === null) {
    if (state.bankroll < PASS_BET) state.bankroll += START_BANKROLL;
    state.bankroll -= PASS_BET;

    if (total === 7 || total === 11) {
      state.bankroll += PASS_BET * 2;
      state.pnl += PASS_BET;
      state.passBet = 0;
      state.oddsBet = 0;
      return {
        d1,
        d2,
        total,
        totalLabel: `${total} · natural`,
        tone: "win",
        resultText: `Come-out ${total}. Pass line wins! Net +${cash(PASS_BET)}.`,
      };
    }

    if (total === 2 || total === 3 || total === 12) {
      state.pnl -= PASS_BET;
      state.passBet = 0;
      state.oddsBet = 0;
      return {
        d1,
        d2,
        total,
        totalLabel: `${total} · craps`,
        tone: "lose",
        resultText: `Craps! ${total} on the come-out. Pass line loses ${cash(PASS_BET)}.`,
      };
    }

    // Establish the point and place odds automatically.
    state.point = total;
    state.passBet = PASS_BET;
    const wantedOdds = PASS_BET * oddsMultiplierFor(els.oddsMode.value, total);
    const affordable = Math.max(0, Math.floor(state.bankroll / 5) * 5);
    const oddsBet = Math.min(wantedOdds, affordable);
    state.oddsBet = oddsBet;
    state.bankroll -= oddsBet;

    return {
      d1,
      d2,
      total,
      totalLabel: `${total} · point is ${total}`,
      tone: "",
      resultText:
        oddsBet > 0
          ? `Point is ${total}. Odds bet ${cash(oddsBet)} placed behind the pass line (${ODDS_LABELS[els.oddsMode.value].replace("Pass line + ", "")}).`
          : `Point is ${total}. No odds bet placed.`,
    };
  }

  // Point is on.
  const point = state.point;

  if (total === point) {
    const passReturn = state.passBet * 2;
    const wonOdds = oddsWin(point, state.oddsBet);
    const totalReturn = passReturn + state.oddsBet + wonOdds;
    const net = totalReturn - (state.passBet + state.oddsBet);
    state.bankroll += totalReturn;
    state.pnl += net;
    state.points += 1;
    const oddsText = state.oddsBet > 0 ? `, odds +${cash(wonOdds)}` : "";
    const resultText = `Point ${point} made! Pass line +${cash(state.passBet)}${oddsText}. Net +${cash(net)}.`;
    state.point = null;
    state.passBet = 0;
    state.oddsBet = 0;
    return {
      d1,
      d2,
      total,
      totalLabel: `${total} · point made`,
      tone: "win",
      resultText,
    };
  }

  if (total === 7) {
    const lost = state.passBet + state.oddsBet;
    state.pnl -= lost;
    const oddsText = state.oddsBet > 0 ? ` and ${cash(state.oddsBet)} on the odds` : "";
    const resultText = `Seven-out! Point ${point} was not made. You lose ${cash(state.passBet)} on the pass line${oddsText}.`;
    state.point = null;
    state.passBet = 0;
    state.oddsBet = 0;
    return {
      d1,
      d2,
      total,
      totalLabel: `${total} · seven-out`,
      tone: "lose",
      resultText,
    };
  }

  return {
    d1,
    d2,
    total,
    totalLabel: `${total} · point stays ${point}`,
    tone: "",
    resultText: `Rolled ${total}. Point stays ${point}. Roll again.`,
  };
}

function rollDice() {
  if (state.rolling) return;

  state.rolling = true;
  els.roll.disabled = true;
  els.oddsMode.disabled = true;

  const outcome = resolveRoll();
  state.last = outcome;

  // Start the dice animation right away, then reveal the settled table.
  renderDice(true);
  els.diceTotal.textContent = "Rolling…";
  els.result.textContent = "Dice are in the air…";
  els.result.className = "craps-result";

  window.setTimeout(() => {
    state.rolling = false;
    els.roll.disabled = false;
    els.oddsMode.disabled = false;
    renderAll();
  }, 560);
}

function resetSession() {
  if (state.rolling) return;
  state = freshState();
  renderAll();
}

export function initCraps() {
  const root = $("#view-craps");
  if (!root) return;

  els = {
    bankroll: $("#cr-bankroll"),
    pnl: $("#cr-pnl"),
    rolls: $("#cr-rolls"),
    pointsMade: $("#cr-points"),
    puck: $("#cr-puck"),
    point: $("#cr-point"),
    passBet: $("#cr-pass-bet"),
    oddsBet: $("#cr-odds-bet"),
    die1: $("#cr-die-1"),
    die2: $("#cr-die-2"),
    diceTotal: $("#cr-dice-total"),
    result: $("#cr-result"),
    oddsMode: $("#cr-odds-mode"),
    blendedEdge: $("#cr-blended-edge"),
    edgeNote: $("#cr-edge-note"),
    roll: $("#cr-roll"),
    reset: $("#cr-reset"),
  };

  state = freshState();

  els.roll.addEventListener("click", rollDice);
  els.reset.addEventListener("click", resetSession);
  els.oddsMode.addEventListener("change", updateEdgeReadout);

  renderAll();
}
