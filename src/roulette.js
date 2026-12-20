import {
  $,
  $$,
  money,
  signedMoney,
  pct,
  clamp,
  lineChart,
  setSignedClass,
} from "./core.js";

const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const EU_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
// The American wheel adds the double zero opposite the single zero.
const US_ORDER = [...EU_ORDER.slice(0, 19), "00", ...EU_ORDER.slice(19)];

const BETS = {
  red: { label: "Red", pays: 1 },
  black: { label: "Black", pays: 1 },
  odd: { label: "Odd", pays: 1 },
  even: { label: "Even", pays: 1 },
  low: { label: "1–18", pays: 1 },
  high: { label: "19–36", pays: 1 },
  dozen1: { label: "1st dozen", pays: 2 },
  dozen2: { label: "2nd dozen", pays: 2 },
  dozen3: { label: "3rd dozen", pays: 2 },
  col1: { label: "Column 1", pays: 2 },
  col2: { label: "Column 2", pays: 2 },
  col3: { label: "Column 3", pays: 2 },
  straight: { label: "Straight", pays: 35 },
};

const FIBONACCI = [1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181, 6765];

function pocketFor(id) {
  const key = String(id);
  if (key === "0" || key === "00") {
    return { id: key, value: key === "0" ? 0 : -1, color: "green" };
  }
  const value = Number(key);
  return { id: key, value, color: RED_NUMBERS.has(value) ? "red" : "black" };
}

export function wheelFor(type) {
  const order = type === "american" ? US_ORDER : EU_ORDER;
  return order.map(pocketFor);
}

export function betWins(betKey, pocket, straightNumber) {
  const v = pocket.value;
  switch (betKey) {
    case "red": return pocket.color === "red";
    case "black": return pocket.color === "black";
    case "odd": return v > 0 && v % 2 === 1;
    case "even": return v > 0 && v % 2 === 0;
    case "low": return v >= 1 && v <= 18;
    case "high": return v >= 19 && v <= 36;
    case "dozen1": return v >= 1 && v <= 12;
    case "dozen2": return v >= 13 && v <= 24;
    case "dozen3": return v >= 25 && v <= 36;
    case "col1": return v > 0 && (v - 1) % 3 === 0;
    case "col2": return v > 0 && (v - 2) % 3 === 0;
    case "col3": return v > 0 && v % 3 === 0;
    case "straight": return pocket.id === String(straightNumber);
    default: return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Wheel drawing                                                              */
/* -------------------------------------------------------------------------- */

function polar(cx, cy, r, angleDeg) {
  const radians = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(radians), y: cy + r * Math.sin(radians) };
}

function wheelSvg(pockets) {
  const cx = 180;
  const cy = 180;
  const rOuter = 161;
  const rInner = 76;
  const seg = 360 / pockets.length;
  const parts = [];

  parts.push('<svg viewBox="0 0 360 360" role="img" aria-label="Roulette wheel">');
  parts.push(
    '<defs>' +
      '<radialGradient id="rlRim" cx="35%" cy="28%" r="80%">' +
      '<stop offset="0%" stop-color="#f7dd9c"/><stop offset="45%" stop-color="#cda54c"/><stop offset="100%" stop-color="#72551c"/>' +
      "</radialGradient>" +
      '<radialGradient id="rlHub" cx="36%" cy="30%" r="80%">' +
      '<stop offset="0%" stop-color="#2e6652"/><stop offset="100%" stop-color="#071b14"/>' +
      "</radialGradient>" +
      "</defs>",
  );

  parts.push(`<circle cx="${cx}" cy="${cy}" r="177" fill="url(#rlRim)"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="168" fill="#0c1d17" stroke="rgba(255,240,200,.35)" stroke-width="1"/>`);

  pockets.forEach((pocket, index) => {
    const start = -90 + index * seg;
    const end = start + seg;
    const outerStart = polar(cx, cy, rOuter, start);
    const outerEnd = polar(cx, cy, rOuter, end);
    const innerEnd = polar(cx, cy, rInner, end);
    const innerStart = polar(cx, cy, rInner, start);
    const fill = pocket.color === "red" ? "#b02f34" : pocket.color === "black" ? "#161d1b" : "#1a7752";
    const d =
      `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)} ` +
      `A ${rOuter} ${rOuter} 0 0 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)} ` +
      `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)} ` +
      `A ${rInner} ${rInner} 0 0 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)} Z`;
    parts.push(`<path d="${d}" fill="${fill}" stroke="rgba(0,0,0,.28)" stroke-width="0.8"/>`);

    const mid = start + seg / 2;
    const textPos = polar(cx, cy, 113, mid);
    parts.push(
      `<text x="${textPos.x.toFixed(2)}" y="${textPos.y.toFixed(2)}" fill="#fff4d9" font-size="${pockets.length > 37 ? 11 : 12}" font-weight="700" font-family="Segoe UI, Arial, sans-serif" text-anchor="middle" dominant-baseline="central" transform="rotate(${(mid + 90).toFixed(2)} ${textPos.x.toFixed(2)} ${textPos.y.toFixed(2)})">${pocket.id}</text>`,
    );
  });

  parts.push(`<circle cx="${cx}" cy="${cy}" r="${rInner}" fill="url(#rlHub)" stroke="#e9b949" stroke-width="2.5"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="60" fill="none" stroke="rgba(233,185,73,.28)" stroke-width="1"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="8" fill="#e9b949" opacity=".8"/>`);
  parts.push("</svg>");

  return parts.join("");
}

/* -------------------------------------------------------------------------- */
/* Lab                                                                        */
/* -------------------------------------------------------------------------- */

let state = null;
let els = null;

function freshSession() {
  return {
    wheelType: "european",
    betType: "red",
    number: "0",
    chip: 10,
    bankroll: 1000,
    pnl: 0,
    spins: 0,
    history: [],
    last: null,
    spinning: false,
    wheelRotation: 0,
  };
}

function currentPockets() {
  return wheelFor(state.wheelType);
}

function populateNumbers() {
  const options = [];
  for (let n = 0; n <= 36; n += 1) options.push(String(n));
  if (state.wheelType === "american") options.push("00");
  if (!options.includes(state.number)) state.number = "0";
  els.number.innerHTML = options
    .map((value) => `<option value="${value}"${value === state.number ? " selected" : ""}>${value}</option>`)
    .join("");
}

function rebuildWheel() {
  const pockets = currentPockets();
  state.wheelRotation = 0;
  els.wheel.innerHTML = wheelSvg(pockets);
  const svg = els.wheel.querySelector("svg");
  if (svg) {
    svg.style.transition = "none";
    svg.style.transform = "rotate(0deg)";
  }
}

function updateEdgeBadge() {
  const american = state.wheelType === "american";
  els.edgeBadge.textContent = american ? "5.26%" : "2.70%";
  els.edgeBadgeNote.textContent = american ? "American · double zero" : "European · single zero";
}

function updateBetSummary() {
  const bet = BETS[state.betType];
  els.betSummary.textContent = `${money(state.chip)} on ${currentBetLabel()} · pays ${bet.pays}:1`;
}

function updateNumberField() {
  els.numberField.hidden = state.betType !== "straight";
}

function renderHistory() {
  if (!state.history.length) {
    els.history.innerHTML = '<span class="history-empty">No spins yet</span>';
    return;
  }
  els.history.innerHTML = state.history
    .slice(0, 16)
    .map((pocket) => `<span class="bead ${pocket.color}" title="${pocket.id} ${pocket.color}">${pocket.id}</span>`)
    .join("");
}

function updateSessionStats() {
  els.bankroll.textContent = money(state.bankroll);
  els.pnl.textContent = signedMoney(state.pnl);
  setSignedClass(els.pnl, state.pnl);
  els.spins.textContent = String(state.spins);
  els.last.textContent = state.spinning ? "…" : state.last ? state.last.id : "—";
  els.last.classList.remove("pos", "neg");
  if (!state.spinning && state.lastWon === true) els.last.classList.add("pos");
  if (!state.spinning && state.lastWon === false) els.last.classList.add("neg");
}

function setControlsDisabled(disabled) {
  els.wheelType.disabled = disabled;
  els.betType.disabled = disabled;
  els.number.disabled = disabled;
  els.chips.forEach((button) => { button.disabled = disabled; });
  els.spin.disabled = disabled;
  els.reset.disabled = disabled;
}

function finishSpin(result) {
  state.spinning = false;
  setControlsDisabled(false);

  state.bankroll += result.net;
  state.pnl += result.net;
  state.spins += 1;
  state.last = result.pocket;
  state.lastWon = result.won;
  state.history.unshift(result.pocket);
  if (state.history.length > 24) state.history.length = 24;

  updateSessionStats();
  renderHistory();
}

function currentBetLabel() {
  return state.betType === "straight" ? `Number ${state.number}` : BETS[state.betType].label;
}

function spin() {
  if (state.spinning) return;
  if (state.bankroll < 5) state.bankroll += 1000;

  const pockets = currentPockets();
  const index = Math.floor(Math.random() * pockets.length);
  const pocket = pockets[index];
  const betKey = state.betType;
  const bet = BETS[betKey];
  const stake = state.chip;
  const number = state.number;
  const won = betWins(betKey, pocket, number);
  const net = won ? stake * bet.pays : -stake;
  const result = { pocket, won, net };

  state.spinning = true;
  setControlsDisabled(true);
  updateSessionStats();

  const svg = els.wheel.querySelector("svg");
  if (svg) {
    const seg = 360 / pockets.length;
    const desired = (((-(index + 0.5) * seg) % 360) + 360) % 360;
    const currentMod = ((state.wheelRotation % 360) + 360) % 360;
    const delta = 360 * 6 + ((desired - currentMod + 360) % 360);
    state.wheelRotation += delta;
    svg.style.transition = "transform 4.1s cubic-bezier(0.12, 0.72, 0.16, 1)";
    svg.style.transform = `rotate(${state.wheelRotation}deg)`;
  }

  window.setTimeout(() => finishSpin(result), 4150);
}

function resetSession() {
  if (state.spinning) return;
  const wheelType = state.wheelType;
  const betType = state.betType;
  state = freshSession();
  state.wheelType = wheelType;
  state.betType = betType;
  populateNumbers();
  updateNumberField();
  updateBetSummary();
  updateSessionStats();
  renderHistory();
  els.last.textContent = "—";
  els.last.classList.remove("pos", "neg");
}

/* -------------------------------------------------------------------------- */
/* Betting system simulator                                                   */
/* -------------------------------------------------------------------------- */

function fibMultiplier(index) {
  return FIBONACCI[Math.min(index, FIBONACCI.length - 1)];
}

export function simulateSystem(options) {
  const {
    wheelType = "european",
    betKey = "red",
    number = "0",
    system = "flat",
    spins = 300,
    bankroll: startBankroll = 1000,
    baseBet = 10,
    tableMax = 500,
    rng = Math.random,
  } = options;

  const pockets = wheelFor(wheelType);
  const bet = BETS[betKey] || BETS.red;
  let bankroll = Math.max(0, Number(startBankroll) || 0);
  const base = Math.max(1, Number(baseBet) || 1);
  const maxStake = Math.max(base, Number(tableMax) || base);
  const totalSpins = Math.max(1, Math.floor(Number(spins) || 1));

  let lossStreak = 0;
  let fibIndex = 0;
  let peak = bankroll;
  let maxDrawdown = 0;
  let tableMaxHits = 0;
  let maxStakeUsed = 0;
  let spinsPlayed = 0;
  let wins = 0;
  let stoppedEarly = false;
  const path = [bankroll];

  for (let spinIndex = 0; spinIndex < totalSpins; spinIndex += 1) {
    let rawStake;
    if (system === "martingale") rawStake = base * 2 ** Math.min(lossStreak, 24);
    else if (system === "fibonacci") rawStake = base * fibMultiplier(fibIndex);
    else rawStake = base;

    if (rawStake > maxStake) tableMaxHits += 1;
    const stake = Math.min(rawStake, maxStake);
    if (stake > bankroll) {
      stoppedEarly = true;
      break;
    }

    maxStakeUsed = Math.max(maxStakeUsed, stake);
    const pocket = pockets[Math.floor(rng() * pockets.length)];
    const won = betWins(betKey, pocket, number);
    const net = won ? stake * bet.pays : -stake;
    bankroll += net;
    spinsPlayed += 1;
    path.push(bankroll);

    if (won) {
      wins += 1;
      if (system === "martingale") lossStreak = 0;
      else if (system === "fibonacci") fibIndex = Math.max(0, fibIndex - 2);
    } else if (system === "martingale") {
      lossStreak += 1;
    } else if (system === "fibonacci") {
      fibIndex = Math.min(fibIndex + 1, FIBONACCI.length - 1);
    }

    peak = Math.max(peak, bankroll);
    maxDrawdown = Math.max(maxDrawdown, peak - bankroll);
  }

  return {
    finalBankroll: bankroll,
    net: bankroll - startBankroll,
    maxDrawdown,
    spinsPlayed,
    totalSpins,
    wins,
    maxStakeUsed,
    tableMaxHits,
    stoppedEarly,
    path,
    startBankroll,
  };
}

function systemCallout(sim, system, baseBet) {
  const names = {
    flat: "Flat betting",
    martingale: "Martingale",
    fibonacci: "Fibonacci",
  };
  const name = names[system] || "This system";
  if (sim.spinsPlayed === 0) {
    return `<b>${name}</b> could not place a single bet: the base bet of ${money(baseBet)} is larger than the starting bankroll.`;
  }
  if (sim.stoppedEarly) {
    return `<b>${name}</b> ran out of bankroll after <b>${sim.spinsPlayed}</b> spins. It hit the table max <b>${sim.tableMaxHits}</b> time(s) and still could not turn a negative edge positive.`;
  }
  if (system === "flat") {
    return `<b>Flat betting</b> kept every stake at ${money(baseBet)}. After <b>${sim.spinsPlayed}</b> spins, the wheel's edge left a net of <b>${signedMoney(sim.net)}</b>.`;
  }
  if (sim.net > 0) {
    return `<b>${name}</b> finished ahead by <b>${signedMoney(sim.net)}</b> in this run — luck, not an edge. It needed a largest stake of <b>${money(sim.maxStakeUsed)}</b> and hit the table max <b>${sim.tableMaxHits}</b> time(s). Run it again: the house edge does not change.`;
  }
  return `<b>${name}</b> did not beat the wheel: <b>${signedMoney(sim.net)}</b> after ${sim.spinsPlayed} spins. It needed a largest stake of <b>${money(sim.maxStakeUsed)}</b> and hit the table max <b>${sim.tableMaxHits}</b> time(s).`;
}

function runSimulation() {
  const system = els.system.value;
  const spins = clamp(parseInt(els.simSpins.value, 10) || 300, 1, 5000);
  const bankroll = clamp(parseFloat(els.simBankroll.value) || 1000, 100, 100000);
  const baseBet = clamp(parseFloat(els.simBase.value) || 10, 1, 500);
  const tableMax = clamp(parseFloat(els.simMax.value) || 500, baseBet, 100000);

  els.simBankroll.value = String(Math.round(bankroll));
  els.simBase.value = String(Math.round(baseBet));
  els.simMax.value = String(Math.round(tableMax));

  const sim = simulateSystem({
    wheelType: state.wheelType,
    betKey: state.betType,
    number: state.number,
    system,
    spins,
    bankroll,
    baseBet,
    tableMax,
  });

  const winRate = sim.spinsPlayed ? pct(sim.wins / sim.spinsPlayed, 1) : "—";
  const netClass = sim.net > 0 ? "pos" : sim.net < 0 ? "neg" : "";

  els.simResults.innerHTML =
    `<div class="result-grid">` +
    `<div class="result-cell"><span>Final bankroll</span><strong class="${netClass}">${money(sim.finalBankroll)}</strong></div>` +
    `<div class="result-cell"><span>Net result</span><strong class="${netClass}">${signedMoney(sim.net)}</strong></div>` +
    `<div class="result-cell"><span>Max drawdown</span><strong>${money(sim.maxDrawdown)}</strong></div>` +
    `<div class="result-cell"><span>Spins played</span><strong>${sim.spinsPlayed} / ${sim.totalSpins}</strong></div>` +
    `<div class="result-cell"><span>Winning spins</span><strong>${winRate}</strong></div>` +
    `<div class="result-cell"><span>Largest stake</span><strong>${money(sim.maxStakeUsed)}</strong></div>` +
    `</div>` +
    `<div class="sim-callout">${systemCallout(sim, system, baseBet)}</div>` +
    lineChart(
      [{ name: "Bankroll", color: "#e9b949", values: sim.path }],
      {
        baseline: bankroll,
        height: 224,
        xStartLabel: "Start",
        xEndLabel: `${sim.spinsPlayed} ${sim.spinsPlayed === 1 ? "spin" : "spins"}`,
        ariaLabel: `Simulated bankroll path for ${system} betting over ${sim.spinsPlayed} spins`,
      },
    );
}

function bindEvents() {
  els.chips.forEach((button) => {
    button.addEventListener("click", () => {
      if (state.spinning) return;
      state.chip = Number(button.dataset.chip);
      els.chips.forEach((chip) => chip.classList.toggle("active", chip === button));
      updateBetSummary();
    });
  });

  els.wheelType.addEventListener("change", () => {
    if (state.spinning) return;
    state.wheelType = els.wheelType.value;
    populateNumbers();
    rebuildWheel();
    updateEdgeBadge();
    updateBetSummary();
    runSimulation();
  });

  els.betType.addEventListener("change", () => {
    if (state.spinning) return;
    state.betType = els.betType.value;
    updateNumberField();
    updateBetSummary();
    runSimulation();
  });

  els.number.addEventListener("change", () => {
    state.number = els.number.value;
    updateBetSummary();
    runSimulation();
  });

  els.spin.addEventListener("click", spin);
  els.reset.addEventListener("click", resetSession);
  els.runSim.addEventListener("click", runSimulation);
}

export function initRoulette() {
  const root = $("#view-roulette");
  if (!root) return;

  els = {
    wheelType: $("#rl-wheel-type"),
    betType: $("#rl-bet-type"),
    numberField: $("#rl-number-field"),
    number: $("#rl-number"),
    chips: $$("#rl-chips .chip-option", root),
    betSummary: $("#rl-bet-summary"),
    spin: $("#rl-spin"),
    reset: $("#rl-reset"),
    wheel: $("#rl-wheel"),
    bankroll: $("#rl-bankroll"),
    pnl: $("#rl-pnl"),
    spins: $("#rl-spins"),
    last: $("#rl-last"),
    history: $("#rl-history"),
    edgeBadge: $("#rl-edge-badge"),
    edgeBadgeNote: $("#rl-edge-badge-note"),
    system: $("#rs-system"),
    simSpins: $("#rs-spins"),
    simBankroll: $("#rs-bankroll"),
    simBase: $("#rs-base"),
    simMax: $("#rs-max"),
    runSim: $("#rs-run"),
    simResults: $("#rs-results"),
  };

  state = freshSession();

  // Sync initial controls.
  els.wheelType.value = state.wheelType;
  els.betType.value = state.betType;
  els.chips.forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.chip) === state.chip);
  });
  populateNumbers();
  updateNumberField();
  rebuildWheel();
  updateEdgeBadge();
  updateBetSummary();
  updateSessionStats();
  renderHistory();

  bindEvents();
  runSimulation();
}
