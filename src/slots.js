import {
  $,
  $$,
  money,
  signedMoney,
  pct,
  pick,
  lineChart,
  setSignedClass,
} from "./core.js";

const START_CREDITS = 100;

const SYMBOLS = {
  cherry: { glyph: "🍒", cls: "sym-cherry", name: "Cherry" },
  bell: { glyph: "🔔", cls: "sym-bell", name: "Bell" },
  diamond: { glyph: "◆", cls: "sym-diamond", name: "Diamond" },
  seven: { glyph: "7", cls: "sym-seven", name: "Seven" },
  star: { glyph: "★", cls: "sym-star", name: "Star" },
};

const PAY_VISUALS = {
  1: { label: "Two cherries", pair: "cherry" },
  2: { label: "Three cherries", triple: "cherry" },
  3: { label: "Two bells", pair: "bell" },
  5: { label: "Three bells", triple: "bell" },
  10: { label: "Two diamonds", pair: "diamond" },
  25: { label: "Three diamonds", triple: "diamond" },
  50: { label: "Two sevens", pair: "seven" },
  100: { label: "Three sevens", triple: "seven" },
  500: { label: "Two stars", pair: "star" },
  2000: { label: "Three stars", triple: "star" },
};

const MACHINE_LIST = [
  {
    key: "cherry",
    name: "Cherry Club",
    volatility: "Low volatility",
    symbols: ["cherry", "bell", "diamond"],
    idleReels: ["cherry", "bell", "diamond"],
    outcomes: [
      { mult: 0, p: 0.52 },
      { mult: 1, p: 0.32 },
      { mult: 2, p: 0.09 },
      { mult: 3, p: 0.035 },
      { mult: 5, p: 0.02 },
      { mult: 10, p: 0.012 },
      { mult: 25, p: 0.003 },
    ],
  },
  {
    key: "lucky",
    name: "Lucky Reels",
    volatility: "Medium volatility",
    symbols: ["cherry", "bell", "diamond", "seven"],
    idleReels: ["seven", "bell", "diamond"],
    outcomes: [
      { mult: 0, p: 0.5215 },
      { mult: 1, p: 0.315 },
      { mult: 2, p: 0.09 },
      { mult: 3, p: 0.045 },
      { mult: 5, p: 0.017 },
      { mult: 10, p: 0.007 },
      { mult: 25, p: 0.003 },
      { mult: 50, p: 0.001 },
      { mult: 100, p: 0.0005 },
    ],
  },
  {
    key: "vault",
    name: "Jackpot Vault",
    volatility: "High volatility",
    symbols: ["cherry", "bell", "diamond", "seven", "star"],
    idleReels: ["star", "seven", "diamond"],
    outcomes: [
      { mult: 0, p: 0.77329 },
      { mult: 1, p: 0.115 },
      { mult: 2, p: 0.06 },
      { mult: 5, p: 0.03 },
      { mult: 10, p: 0.012 },
      { mult: 25, p: 0.006 },
      { mult: 50, p: 0.0028 },
      { mult: 100, p: 0.0008 },
      { mult: 500, p: 0.0001 },
      { mult: 2000, p: 0.00001 },
    ],
  },
];

function withRtp(machine) {
  const rtp = machine.outcomes.reduce((sum, o) => sum + o.mult * o.p, 0);
  return { ...machine, rtp };
}

export const MACHINES = Object.fromEntries(MACHINE_LIST.map((m) => [m.key, withRtp(m)]));

export function drawOutcome(machine, rng = Math.random) {
  const roll = rng();
  let acc = 0;
  for (const outcome of machine.outcomes) {
    acc += outcome.p;
    if (roll < acc) return outcome;
  }
  return machine.outcomes[machine.outcomes.length - 1];
}

function shuffle(list, rng = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function reelsForOutcome(mult, machine, rng = Math.random) {
  if (mult === 0) {
    return shuffle(machine.symbols, rng).slice(0, 3);
  }
  const visual = PAY_VISUALS[mult];
  if (!visual) return shuffle(machine.symbols, rng).slice(0, 3);
  if (visual.triple) return [visual.triple, visual.triple, visual.triple];
  const others = machine.symbols.filter((symbol) => symbol !== visual.pair);
  const third = pick(others.length ? others : machine.symbols, rng);
  return shuffle([visual.pair, visual.pair, third], rng);
}

/* -------------------------------------------------------------------------- */
/* Long-run audit                                                             */
/* -------------------------------------------------------------------------- */

export function runAudit(machineKey, options = {}) {
  const machine = MACHINES[machineKey];
  const players = Math.max(1, Math.floor(options.players ?? 1000));
  const spinsPerPlayer = Math.max(1, Math.floor(options.spinsPerPlayer ?? 1000));
  const startingCredits = Math.max(1, Math.floor(options.startingCredits ?? 100));
  const stake = Math.max(1, Math.floor(options.stake ?? 1));
  const rng = options.rng || Math.random;

  let totalWagered = 0;
  let totalReturned = 0;
  let totalEnd = 0;
  let totalSpins = 0;
  let profitable = 0;
  let busted = 0;

  for (let p = 0; p < players; p += 1) {
    let balance = startingCredits;
    let ranOut = false;
    for (let s = 0; s < spinsPerPlayer; s += 1) {
      if (balance < stake) {
        ranOut = true;
        break;
      }
      const outcome = drawOutcome(machine, rng);
      balance += stake * (outcome.mult - 1);
      totalWagered += stake;
      totalReturned += stake * outcome.mult;
      totalSpins += 1;
    }
    if (ranOut) busted += 1;
    if (balance > startingCredits) profitable += 1;
    totalEnd += balance;
  }

  return {
    players,
    spinsPerPlayer,
    totalSpins,
    totalWagered,
    totalReturned,
    rtp: totalWagered ? totalReturned / totalWagered : 0,
    profitablePct: profitable / players,
    bustedPct: busted / players,
    averageEnd: totalEnd / players,
    theoreticalRtp: machine.rtp,
  };
}

/* -------------------------------------------------------------------------- */
/* Demo session                                                               */
/* -------------------------------------------------------------------------- */

let state = null;
let els = null;

function machine() {
  return MACHINES[state.machineKey];
}

function freshState(machineKey, stake = 1) {
  const m = MACHINES[machineKey];
  return {
    machineKey,
    stake,
    balance: START_CREDITS,
    pnl: 0,
    spins: 0,
    wagered: 0,
    returned: 0,
    path: [START_CREDITS],
    lastReels: m.idleReels,
    spinning: false,
  };
}

function setBanner(text, tone = "none", big = false) {
  els.banner.className = `win-banner${tone === "win" ? " win" : ""}${big ? " big" : ""}`;
  els.banner.textContent = text;
}

function renderReels(reelKeys, spinning = false, winGlow = false) {
  els.reelEls.forEach((reelEl, index) => {
    reelEl.classList.toggle("spinning", spinning);
    reelEl.classList.toggle("win-glow", winGlow);
  });
  els.reelSymbols.forEach((span, index) => {
    const key = reelKeys[index] || "cherry";
    const symbol = SYMBOLS[key];
    span.textContent = symbol.glyph;
    span.className = `reel-symbol ${symbol.cls}`;
    span.setAttribute("aria-label", symbol.name);
  });
}

function renderChrome() {
  const m = machine();
  els.tabs.forEach((tab) => {
    const active = tab.dataset.machine === state.machineKey;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  els.cabinetName.textContent = m.name.toUpperCase();
  els.rtpInline.textContent = `RTP ${pct(m.rtp, 1)}`;
  els.rtpBadge.textContent = pct(m.rtp, 1);
  els.volBadge.textContent = `${m.name} · ${m.volatility}`;
  els.stakes.forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.stake) === state.stake);
  });

  const winningOutcomes = m.outcomes.filter((o) => o.mult > 0).sort((a, b) => b.mult - a.mult);
  els.paytable.innerHTML =
    winningOutcomes
      .map(
        (o) =>
          `<div class="pay-row"><span>${PAY_VISUALS[o.mult].label}</span><b>${o.mult}x</b></div>`,
      )
      .join("") + `<div class="pay-row"><span>No pair</span><b>0x</b></div>`;
}

function actualRtpText() {
  return state.wagered > 0 ? pct(state.returned / state.wagered, 1) : "—";
}

function renderSession() {
  els.balance.textContent = money(state.balance);
  els.pnl.textContent = signedMoney(state.pnl);
  setSignedClass(els.pnl, state.pnl);
  els.spins.textContent = String(state.spins);
  els.actualRtp.textContent = actualRtpText();
  els.actualRtp.classList.toggle("gold", state.wagered > 0);

  if (state.spins === 0) {
    els.chart.innerHTML =
      '<div class="chart-empty">Your credit balance will be charted here after the first spin.</div>';
    els.chartNote.textContent = "Each spin adds one point";
  } else {
    els.chart.innerHTML = lineChart(
      [{ name: "Credits", color: "#e9b949", values: state.path }],
      {
        baseline: START_CREDITS,
        height: 206,
        xStartLabel: "Start",
        xEndLabel: `${state.spins} ${state.spins === 1 ? "spin" : "spins"}`,
        ariaLabel: `Credit balance over ${state.spins} demo spins on ${machine().name}`,
      },
    );
    els.chartNote.textContent = `${state.spins} ${state.spins === 1 ? "spin" : "spins"} · actual RTP ${actualRtpText()}`;
  }
}

function renderAll(options = {}) {
  renderChrome();
  renderReels(state.lastReels, false, Boolean(options.winGlow));
  renderSession();
}

function setControlsDisabled(disabled) {
  els.spin.disabled = disabled;
  els.auto.disabled = disabled;
  els.reset.disabled = disabled;
  els.stakes.forEach((button) => { button.disabled = disabled; });
  els.tabs.forEach((tab) => { tab.disabled = disabled; });
}

function startReelAnimation(m, finalReels) {
  renderReels(finalReels, true, false);
  return window.setInterval(() => {
    for (const span of els.reelSymbols) {
      const symbol = SYMBOLS[pick(m.symbols)];
      span.textContent = symbol.glyph;
      span.className = `reel-symbol ${symbol.cls}`;
    }
  }, 70);
}

function payoutBanner(outcome, stake, net) {
  if (outcome.mult === 0) {
    return { text: `No pair · −${money(stake)} on this spin`, tone: "none", big: false };
  }
  const visual = PAY_VISUALS[outcome.mult];
  if (outcome.mult === 1) {
    return { text: `${visual.label} · 1x · stake returned`, tone: "win", big: false };
  }
  return {
    text: `${visual.label} · ${outcome.mult}x · +${money(net)}`,
    tone: "win",
    big: outcome.mult >= 10,
  };
}

function spinOnce() {
  if (state.spinning) return;
  const stake = state.stake;
  if (state.balance < stake) {
    setBanner(`Not enough credits for a ${money(stake)} spin. Lower the stake or reset credits.`);
    return;
  }

  const m = machine();
  const outcome = drawOutcome(m);
  const reels = reelsForOutcome(outcome.mult, m);
  const net = stake * (outcome.mult - 1);

  state.spinning = true;
  setControlsDisabled(true);
  setBanner("Spinning…");

  const timer = startReelAnimation(m, reels);

  window.setTimeout(() => {
    window.clearInterval(timer);
    state.spinning = false;
    setControlsDisabled(false);

    state.balance += net;
    state.spins += 1;
    state.wagered += stake;
    state.returned += stake * outcome.mult;
    state.pnl = state.returned - state.wagered;
    state.path.push(state.balance);
    state.lastReels = reels;

    renderAll({ winGlow: outcome.mult > 0 });
    const banner = payoutBanner(outcome, stake, net);
    setBanner(banner.text, banner.tone, banner.big);
  }, 760);
}

function autoSpins() {
  if (state.spinning) return;
  const stake = state.stake;
  if (state.balance < stake) {
    setBanner(`Not enough credits for a ${money(stake)} spin. Lower the stake or reset credits.`);
    return;
  }

  const m = machine();
  const count = 100;
  let balance = state.balance;
  let spins = 0;
  let wagered = 0;
  let returned = 0;
  const addedPath = [];
  let lastReels = null;

  for (let i = 0; i < count; i += 1) {
    if (balance < stake) break;
    const outcome = drawOutcome(m);
    balance += stake * (outcome.mult - 1);
    wagered += stake;
    returned += stake * outcome.mult;
    spins += 1;
    addedPath.push(balance);
    lastReels = reelsForOutcome(outcome.mult, m);
  }

  if (spins === 0) {
    setBanner("Not enough credits for another spin.");
    return;
  }

  state.spinning = true;
  setControlsDisabled(true);
  setBanner(`Running ${spins} spins…`);

  const timer = startReelAnimation(m, lastReels);

  window.setTimeout(() => {
    window.clearInterval(timer);
    state.spinning = false;
    setControlsDisabled(false);

    state.balance = balance;
    state.spins += spins;
    state.wagered += wagered;
    state.returned += returned;
    state.pnl = state.returned - state.wagered;
    state.path.push(...addedPath);
    state.lastReels = lastReels;

    renderAll({ winGlow: false });
    const net = returned - wagered;
    const prefix = spins === count ? `${spins} spins complete` : `${spins} spins · out of credits`;
    setBanner(`${prefix} · net ${signedMoney(net)}`, net > 0 ? "win" : "none");
  }, 620);
}

function resetCredits() {
  if (state.spinning) return;
  state = freshState(state.machineKey, state.stake);
  renderAll();
  setBanner("Credits reset to $100. Session stats cleared.");
}

function selectMachine(key) {
  if (state.spinning || !MACHINES[key] || key === state.machineKey) return;
  const stake = state.stake;
  state = freshState(key, stake);
  renderAll();
  setBanner(`${machine().name} selected · ${pct(machine().rtp, 1)} RTP · ${machine().volatility.toLowerCase()}.`);
  runAuditDisplay();
}

function renderAudit(result) {
  els.auditResults.innerHTML =
    `<div class="result-grid">` +
    `<div class="result-cell"><span>Actual return</span><strong>${pct(result.rtp, 2)}</strong></div>` +
    `<div class="result-cell"><span>Finished ahead</span><strong>${pct(result.profitablePct, 1)}</strong></div>` +
    `<div class="result-cell"><span>Ran out of credits</span><strong>${pct(result.bustedPct, 1)}</strong></div>` +
    `<div class="result-cell"><span>Average end balance</span><strong>${money(result.averageEnd)}</strong></div>` +
    `</div>` +
    `<div class="audit-line">Across <b>${money(result.totalWagered)}</b> wagered, the demo machine returned <b>${pct(result.rtp, 2)}</b> against a theoretical RTP of <b>${pct(result.theoreticalRtp, 1)}</b>. Only <b>${pct(result.profitablePct, 1)}</b> of the ${result.players.toLocaleString("en-US")} players finished ahead.</div>`;
}

function runAuditDisplay() {
  const result = runAudit(state.machineKey, {
    players: 1000,
    spinsPerPlayer: 1000,
    startingCredits: 100,
    stake: 1,
  });
  renderAudit(result);
}

function bindEvents() {
  els.spin.addEventListener("click", spinOnce);
  els.auto.addEventListener("click", autoSpins);
  els.reset.addEventListener("click", resetCredits);

  els.stakes.forEach((button) => {
    button.addEventListener("click", () => {
      if (state.spinning) return;
      state.stake = Number(button.dataset.stake);
      els.stakes.forEach((chip) => chip.classList.toggle("active", chip === button));
    });
  });

  els.tabs.forEach((tab) => {
    tab.addEventListener("click", () => selectMachine(tab.dataset.machine));
  });

  els.audit.addEventListener("click", runAuditDisplay);
}

export function initSlots() {
  const root = $("#view-slots");
  if (!root) return;

  els = {
    tabs: $$(".machine-tab", root),
    cabinetName: $("#sl-cabinet-name"),
    rtpInline: $("#sl-rtp-inline"),
    rtpBadge: $("#sl-rtp-badge"),
    volBadge: $("#sl-vol-badge"),
    reels: $("#sl-reels"),
    banner: $("#sl-win-banner"),
    balance: $("#sl-balance"),
    pnl: $("#sl-pnl"),
    spins: $("#sl-spins"),
    actualRtp: $("#sl-actual-rtp"),
    stakes: $$("#sl-stakes .chip-option", root),
    spin: $("#sl-spin"),
    auto: $("#sl-auto"),
    reset: $("#sl-reset"),
    chart: $("#sl-chart"),
    chartNote: $("#sl-chart-note"),
    paytable: $("#sl-paytable"),
    audit: $("#sl-audit"),
    auditResults: $("#sl-audit-results"),
  };

  els.reelEls = $$(".reel", els.reels);
  els.reelSymbols = $$(".reel-symbol", els.reels);

  state = freshState("lucky", 1);
  renderAll();
  bindEvents();
  runAuditDisplay();
}
