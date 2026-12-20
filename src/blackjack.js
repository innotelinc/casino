import { $, $$, money, signedMoney, setSignedClass } from "./core.js";

const DECKS = 6;
const BASE_BET = 10;
const START_BANKROLL = 1000;

const SUITS = [
  { symbol: "♠", name: "spades", red: false },
  { symbol: "♥", name: "hearts", red: true },
  { symbol: "♦", name: "diamonds", red: true },
  { symbol: "♣", name: "clubs", red: false },
];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const DEALER_COLUMNS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "A"];

const ACTION_CODES = { hit: "H", stand: "S", double: "D", split: "P" };
const ACTION_NAMES = { hit: "Hit", stand: "Stand", double: "Double", split: "Split" };
const OUTCOME_NAMES = {
  win: "Win",
  lose: "Lose",
  push: "Push",
  bust: "Bust",
  blackjack: "Blackjack",
};
const OUTCOME_TONES = {
  win: "win",
  blackjack: "win",
  lose: "lose",
  bust: "lose",
  push: "push",
};

export function cardValue(rank) {
  if (rank === "A") return 11;
  if (rank === "10" || rank === "J" || rank === "Q" || rank === "K") return 10;
  return Number(rank);
}

export function handValue(cards) {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    const value = cardValue(card.rank);
    if (value === 11) aces += 1;
    total += value === 11 ? 1 : value;
  }
  let soft = false;
  if (aces > 0 && total + 10 <= 21) {
    total += 10;
    soft = true;
  }
  return { total, soft };
}

export function isNatural(cards) {
  return cards.length === 2 && handValue(cards).total === 21;
}

/**
 * Basic strategy for 4–8 decks, dealer stands on soft 17, double after split
 * allowed, no surrender.
 * Returns "H" (hit), "S" (stand), "D" (double) or "P" (split).
 */
export function basicStrategy(cards, dealerUp, options = {}) {
  const canDouble = options.canDouble !== false;
  const canSplit = options.canSplit !== false;
  const up = cardValue(dealerUp.rank);
  const value = handValue(cards);

  const fallback = (action, isSoft) => {
    if (action !== "D" || canDouble) return action;
    return isSoft && value.total === 18 ? "S" : "H";
  };

  // Pairs (only when the pair can actually be split).
  if (canSplit && cards.length === 2) {
    const first = cardValue(cards[0].rank);
    const second = cardValue(cards[1].rank);
    if (first === second) {
      if (first === 11) return "P"; // A,A
      if (first === 10) return "S"; // never split tens
      if (first === 9) return up === 7 || up === 10 || up === 11 ? "S" : "P";
      if (first === 8) return "P";
      if (first === 5) return fallback(up >= 2 && up <= 9 ? "D" : "H", false);
      if (first === 7) return up <= 7 ? "P" : "H";
      if (first === 6) return up <= 6 ? "P" : "H";
      if (first === 4) return up === 5 || up === 6 ? "P" : "H";
      if (first === 3 || first === 2) return up <= 7 ? "P" : "H";
    }
  }

  // Soft totals.
  if (value.soft) {
    const total = value.total;
    if (total >= 19) return "S";
    if (total === 18) {
      if (up >= 3 && up <= 6) return fallback("D", true);
      if (up === 2 || up === 7 || up === 8) return "S";
      return "H";
    }
    if (total === 17) return fallback(up >= 3 && up <= 6 ? "D" : "H", true);
    if (total === 15 || total === 16) return fallback(up >= 4 && up <= 6 ? "D" : "H", true);
    if (total >= 13) return fallback(up >= 5 && up <= 6 ? "D" : "H", true);
    return "H"; // soft 12 after split aces with no split left
  }

  // Hard totals.
  const total = value.total;
  if (total >= 17) return "S";
  if (total >= 13) return up >= 2 && up <= 6 ? "S" : "H";
  if (total === 12) return up >= 4 && up <= 6 ? "S" : "H";
  if (total === 11) return up === 11 ? "H" : fallback("D", false);
  if (total === 10) return up >= 2 && up <= 9 ? fallback("D", false) : "H";
  if (total === 9) return up >= 3 && up <= 6 ? fallback("D", false) : "H";
  return "H";
}

/* -------------------------------------------------------------------------- */
/* Strategy chart data                                                        */
/* -------------------------------------------------------------------------- */

const CHART_ROWS = {
  hard: [
    { label: "≤8", cards: ["5", "3"] },
    { label: "9", cards: ["5", "4"] },
    { label: "10", cards: ["6", "4"] },
    { label: "11", cards: ["6", "5"] },
    { label: "12", cards: ["10", "2"] },
    { label: "13", cards: ["10", "3"] },
    { label: "14", cards: ["10", "4"] },
    { label: "15", cards: ["10", "5"] },
    { label: "16", cards: ["10", "6"] },
    { label: "17+", cards: ["10", "7"] },
  ],
  soft: [
    { label: "A,2", cards: ["A", "2"] },
    { label: "A,3", cards: ["A", "3"] },
    { label: "A,4", cards: ["A", "4"] },
    { label: "A,5", cards: ["A", "5"] },
    { label: "A,6", cards: ["A", "6"] },
    { label: "A,7", cards: ["A", "7"] },
    { label: "A,8", cards: ["A", "8"] },
    { label: "A,9", cards: ["A", "9"] },
  ],
  pairs: [
    { label: "A,A", cards: ["A", "A"] },
    { label: "2,2", cards: ["2", "2"] },
    { label: "3,3", cards: ["3", "3"] },
    { label: "4,4", cards: ["4", "4"] },
    { label: "5,5", cards: ["5", "5"] },
    { label: "6,6", cards: ["6", "6"] },
    { label: "7,7", cards: ["7", "7"] },
    { label: "8,8", cards: ["8", "8"] },
    { label: "9,9", cards: ["9", "9"] },
    { label: "10,10", cards: ["10", "10"] },
  ],
};

const CELL_CLASS = { H: "cell-h", S: "cell-s", D: "cell-d", P: "cell-p" };
const CELL_NAME = { H: "Hit", S: "Stand", D: "Double", P: "Split" };

/* -------------------------------------------------------------------------- */
/* Trainer                                                                    */
/* -------------------------------------------------------------------------- */

let state = null;
let els = null;

function buildShoe() {
  const cards = [];
  for (let deck = 0; deck < DECKS; deck += 1) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({ rank, suit: suit.symbol, red: suit.red });
      }
    }
  }
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function newState() {
  return {
    shoe: buildShoe(),
    bankroll: START_BANKROLL,
    pnl: 0,
    decisions: 0,
    correct: 0,
    streak: 0,
    handsPlayed: 0,
    phase: "settled",
    hands: [],
    dealer: [],
    active: 0,
    dealerRevealed: true,
    message: "Dealing…",
    feedback: { tone: "neutral", text: "The chart on the right is your coach. Make a call." },
    chartTab: "hard",
    chartKey: "",
  };
}

function drawCard() {
  if (state.shoe.length < 25) state.shoe = buildShoe();
  return state.shoe.pop();
}

function activeHand() {
  return state.hands[state.active] || null;
}

function canDoubleHand(hand) {
  return Boolean(
    hand &&
      state.phase === "player" &&
      hand.cards.length === 2 &&
      !hand.done &&
      state.bankroll >= hand.bet,
  );
}

function canSplitHand(hand) {
  return Boolean(
    hand &&
      state.phase === "player" &&
      hand.cards.length === 2 &&
      !hand.done &&
      cardValue(hand.cards[0].rank) === cardValue(hand.cards[1].rank) &&
      state.hands.length < 4 &&
      state.bankroll >= hand.bet,
  );
}

function handLabel(hand) {
  const value = handValue(hand.cards);
  if (value.total > 21) return "Bust";
  if (state.hands.length === 1 && isNatural(hand.cards)) return "Blackjack";
  if (value.soft && value.total < 21) return `Soft ${value.total}`;
  return String(value.total);
}

function dealerUpName() {
  if (!state.dealer.length) return "—";
  const up = cardValue(state.dealer[0].rank);
  return up === 11 ? "ace" : String(up);
}

function cardHtml(card, hidden = false) {
  if (hidden) {
    return '<div class="playing-card small back" role="img" aria-label="Face-down card"></div>';
  }
  const suit = SUITS.find((s) => s.symbol === card.suit);
  return (
    `<div class="playing-card small${card.red ? " red" : ""}" role="img" aria-label="${card.rank} of ${suit ? suit.name : "cards"}">` +
    `<div class="card-corner"><b>${card.rank}</b><span>${card.suit}</span></div>` +
    `<div class="card-center" aria-hidden="true">${card.suit}</div>` +
    `<div class="card-corner bottom" aria-hidden="true"><b>${card.rank}</b><span>${card.suit}</span></div>` +
    "</div>"
  );
}

function currentChartTarget() {
  if (state.phase !== "player") return null;
  const hand = activeHand();
  if (!hand || hand.done) return null;
  const value = handValue(hand.cards);
  const up = cardValue(state.dealer[0].rank);
  const pairAvailable = canSplitHand(hand);
  const key = `${state.active}|${hand.cards.map((c) => c.rank).join(",")}|${state.hands.length}|${Math.round(state.bankroll)}`;

  let tab;
  let rowLabel = null;

  if (pairAvailable) {
    tab = "pairs";
    const pv = cardValue(hand.cards[0].rank);
    const name = pv === 11 ? "A" : String(pv);
    rowLabel = `${name},${name}`;
  } else if (value.soft) {
    tab = "soft";
    const other = value.total - 11;
    if (other >= 2 && other <= 9) rowLabel = `A,${other}`;
  } else {
    tab = "hard";
    if (value.total <= 8) rowLabel = "≤8";
    else if (value.total >= 17) rowLabel = "17+";
    else rowLabel = String(value.total);
  }

  return { tab, rowLabel, colIndex: up === 11 ? 9 : up - 2, key };
}

function renderChart() {
  if (!els.chartWrap) return;
  const rows = CHART_ROWS[state.chartTab];
  const target = currentChartTarget();

  els.chartTabs.forEach((tab) => {
    const active = tab.dataset.chart === state.chartTab;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });

  const head = DEALER_COLUMNS.map((rank) => `<th scope="col">${rank}</th>`).join("");
  const body = rows
    .map((row) => {
      const cells = DEALER_COLUMNS.map((up, colIndex) => {
        const code = basicStrategy(
          row.cards.map((rank) => ({ rank })),
          { rank: up },
          { canDouble: true, canSplit: true },
        );
        const current =
          target &&
          target.tab === state.chartTab &&
          target.rowLabel === row.label &&
          target.colIndex === colIndex;
        return `<td class="${CELL_CLASS[code]}${current ? " cell-current" : ""}" title="${CELL_NAME[code]}">${code}</td>`;
      }).join("");
      return `<tr><th scope="row">${row.label}</th>${cells}</tr>`;
    })
    .join("");

  els.chartWrap.innerHTML =
    `<table class="strategy-table">` +
    `<thead><tr><th scope="col">Hand</th>${head}</tr></thead>` +
    `<tbody>${body}</tbody>` +
    `</table>`;
}

function updateStats() {
  els.accuracy.textContent = state.decisions
    ? `${Math.round((state.correct / state.decisions) * 100)}%`
    : "—";
  els.accuracy.classList.toggle("gold", state.decisions > 0 && state.correct === state.decisions);
  els.streak.textContent = String(state.streak);
  els.hands.textContent = String(state.handsPlayed);
  els.pnl.textContent = signedMoney(state.pnl);
  setSignedClass(els.pnl, state.pnl);
}

function updateChart() {
  const target = currentChartTarget();
  if (target && target.key !== state.chartKey) {
    state.chartTab = target.tab;
    state.chartKey = target.key;
  }
  renderChart();
}

function render() {
  const dealerValue = handValue(state.dealer);
  const dealerNatural = isNatural(state.dealer);
  const playerCards = state.dealer.map((card, index) => cardHtml(card, index === 1 && !state.dealerRevealed)).join("");
  els.dealerCards.innerHTML = playerCards;

  if (!state.dealer.length) {
    els.dealerTotal.textContent = "—";
  } else if (!state.dealerRevealed) {
    els.dealerTotal.textContent = `Showing ${handValue([state.dealer[0]]).total}`;
  } else if (dealerValue.total > 21) {
    els.dealerTotal.textContent = `${dealerValue.total} · bust`;
  } else if (dealerNatural) {
    els.dealerTotal.textContent = "Blackjack";
  } else {
    els.dealerTotal.textContent = `${dealerValue.soft && dealerValue.total < 21 ? "Soft " : ""}${dealerValue.total}`;
  }

  els.message.textContent = state.message;

  const multiple = state.hands.length > 1;
  els.playerHands.innerHTML = state.hands
    .map((hand, index) => {
      const isActive = state.phase === "player" && index === state.active;
      const outcomeChip = hand.outcome
        ? `<span class="outcome ${OUTCOME_TONES[hand.outcome]}">${OUTCOME_NAMES[hand.outcome]}</span>`
        : "";
      return (
        `<div class="player-hand${isActive ? " active" : ""}${hand.done ? " done" : ""}">` +
        `<div class="hand-head"><span>${multiple ? `Hand ${index + 1}` : "Your hand"} <b class="hand-bet">${money(hand.bet)}</b></span>` +
        `<span class="hand-head-right">${outcomeChip}<span class="hand-total">${handLabel(hand)}</span></span></div>` +
        `<div class="cards">${hand.cards.map((card) => cardHtml(card)).join("")}</div>` +
        `</div>`
      );
    })
    .join("");

  const hand = state.phase === "player" ? activeHand() : null;
  const inPlay = state.phase === "player";
  els.actions.forEach((button) => {
    const action = button.dataset.action;
    let disabled = !inPlay;
    if (action === "double") disabled = !canDoubleHand(hand);
    if (action === "split") disabled = !canSplitHand(hand);
    button.disabled = disabled;
  });

  els.deal.disabled = inPlay;
  els.deal.textContent = inPlay ? "Hand in play" : "Deal next hand";

  els.feedback.textContent = state.feedback.text;
  els.feedback.className = `feedback${state.feedback.tone === "good" ? " good" : state.feedback.tone === "bad" ? " bad" : ""}`;

  updateStats();
  updateChart();
}

function settle() {
  state.dealerRevealed = true;
  const dealerNatural = isNatural(state.dealer);
  const singleNatural = state.hands.length === 1 && isNatural(state.hands[0].cards);
  const anyLiveHand = state.hands.some(
    (hand) => handValue(hand.cards).total <= 21 && !(state.hands.length === 1 && isNatural(hand.cards)),
  );

  if (!dealerNatural && !singleNatural && anyLiveHand) {
    while (handValue(state.dealer).total < 17) {
      state.dealer.push(drawCard());
    }
  }

  const dealerValue = handValue(state.dealer);
  let totalBet = 0;
  let totalReturn = 0;
  let wins = 0;
  let losses = 0;
  let pushes = 0;
  let busts = 0;

  for (const hand of state.hands) {
    const value = handValue(hand.cards);
    const natural = state.hands.length === 1 && isNatural(hand.cards);
    totalBet += hand.bet;

    let outcome;
    let returned;
    if (value.total > 21) {
      outcome = "bust";
      returned = 0;
      busts += 1;
    } else if (natural) {
      if (dealerNatural) {
        outcome = "push";
        returned = hand.bet;
        pushes += 1;
      } else {
        outcome = "blackjack";
        returned = hand.bet * 2.5;
        wins += 1;
      }
    } else if (dealerNatural) {
      outcome = "lose";
      returned = 0;
      losses += 1;
    } else if (dealerValue.total > 21 || value.total > dealerValue.total) {
      outcome = "win";
      returned = hand.bet * 2;
      wins += 1;
    } else if (value.total === dealerValue.total) {
      outcome = "push";
      returned = hand.bet;
      pushes += 1;
    } else {
      outcome = "lose";
      returned = 0;
      losses += 1;
    }

    hand.outcome = outcome;
    hand.done = true;
    totalReturn += returned;
  }

  state.bankroll += totalReturn;
  state.pnl += totalReturn - totalBet;
  state.phase = "settled";
  state.handsPlayed += 1;
  state.active = -1;

  const net = totalReturn - totalBet;
  const hand = state.hands[0];
  const firstValue = handValue(hand.cards);
  const firstNatural = state.hands.length === 1 && isNatural(hand.cards);

  if (state.hands.length === 1) {
    switch (hand.outcome) {
      case "blackjack":
        state.message = `Blackjack! You win ${money(net)}.`;
        break;
      case "bust":
        state.message = `Bust with ${firstValue.total}. The house takes ${money(hand.bet)}.`;
        break;
      case "win":
        state.message =
          dealerValue.total > 21
            ? `Dealer busts with ${dealerValue.total}. You win ${money(net)}.`
            : `You win ${money(net)} — ${firstValue.total} beats ${dealerValue.total}.`;
        break;
      case "push":
        state.message = firstNatural
          ? "Push. Both have blackjack — your stake comes back."
          : `Push. ${firstValue.total} ties ${dealerValue.total}; your ${money(hand.bet)} comes back.`;
        break;
      default:
        state.message = dealerNatural
          ? `Dealer has blackjack. You lose ${money(hand.bet)}.`
          : `Dealer wins with ${dealerValue.total} against ${firstValue.total}. You lose ${money(hand.bet)}.`;
    }
  } else {
    const parts = [];
    if (wins) parts.push(`${wins} won`);
    if (losses) parts.push(`${losses} lost`);
    if (pushes) parts.push(`${pushes} pushed`);
    if (busts) parts.push(`${busts} busted`);
    state.message = `Split result: ${parts.join(", ")}. Net ${signedMoney(net)}.`;
  }
}

function advanceHands() {
  let index = state.active;
  while (index < state.hands.length && state.hands[index].done) index += 1;

  if (index < state.hands.length) {
    state.active = index;
    const hand = state.hands[index];
    if (hand.cards.length === 2) {
      state.message =
        state.hands.length > 1
          ? `Hand ${index + 1} of ${state.hands.length}. Dealer shows ${dealerUpName()}.`
          : `Dealer shows ${dealerUpName()}. What's your play?`;
    }
    return;
  }

  settle();
}

function deal() {
  if (state.phase === "player") return;

  if (state.bankroll < BASE_BET) {
    state.bankroll += START_BANKROLL;
    state.feedback = {
      tone: "neutral",
      text: "Virtual bankroll topped up by $1,000. Session results continue.",
    };
  }

  state.phase = "player";
  state.dealerRevealed = false;
  state.active = 0;
  state.bankroll -= BASE_BET;

  const hand = {
    cards: [drawCard(), drawCard()],
    bet: BASE_BET,
    done: false,
    outcome: null,
  };
  state.hands = [hand];
  state.dealer = [drawCard(), drawCard()];
  state.feedback = { tone: "neutral", text: "The chart on the right is your coach. Make a call." };

  const upValue = cardValue(state.dealer[0].rank);
  const dealerNatural = (upValue === 10 || upValue === 11) && isNatural(state.dealer);
  const playerNatural = isNatural(hand.cards);

  if (dealerNatural || playerNatural) {
    state.dealerRevealed = true;
    settle();
    state.feedback = {
      tone: "neutral",
      text: "No decision on that hand. Press Deal next hand to continue.",
    };
  } else {
    state.message = `Dealer shows ${dealerUpName()}. What's your play?`;
  }

  render();
}

function takeAction(action) {
  if (state.phase !== "player") return;
  const hand = activeHand();
  if (!hand || hand.done) return;

  const canDouble = canDoubleHand(hand);
  const canSplit = canSplitHand(hand);
  if (action === "double" && !canDouble) return;
  if (action === "split" && !canSplit) return;

  const expectedCode = basicStrategy(hand.cards, state.dealer[0], { canDouble, canSplit });
  const expectedAction = Object.keys(ACTION_CODES).find((key) => ACTION_CODES[key] === expectedCode) || "stand";
  const correct = action === expectedAction;

  state.decisions += 1;
  if (correct) {
    state.correct += 1;
    state.streak += 1;
    state.feedback = {
      tone: "good",
      text: `✓ Correct — the chart says ${ACTION_NAMES[expectedAction].toLowerCase()}.`,
    };
  } else {
    state.streak = 0;
    state.feedback = {
      tone: "bad",
      text: `Not quite — the chart says ${ACTION_NAMES[expectedAction].toLowerCase()}, not ${ACTION_NAMES[action].toLowerCase()}.`,
    };
  }

  if (action === "hit") {
    hand.cards.push(drawCard());
    const value = handValue(hand.cards);
    if (value.total >= 21) {
      hand.done = true;
      if (value.total > 21) hand.outcome = "bust";
    }
    advanceHands();
  } else if (action === "stand") {
    hand.done = true;
    advanceHands();
  } else if (action === "double") {
    state.bankroll -= hand.bet;
    hand.bet *= 2;
    hand.cards.push(drawCard());
    hand.done = true;
    if (handValue(hand.cards).total > 21) hand.outcome = "bust";
    advanceHands();
  } else if (action === "split") {
    const movedCard = hand.cards.pop();
    state.bankroll -= BASE_BET;

    const firstDraw = drawCard();
    hand.cards.push(firstDraw);

    const secondHand = {
      cards: [movedCard, drawCard()],
      bet: BASE_BET,
      done: false,
      outcome: null,
    };
    state.hands.splice(state.active + 1, 0, secondHand);

    if (cardValue(hand.cards[0].rank) === 11) {
      hand.done = true;
      secondHand.done = true;
    }

    advanceHands();
  }

  render();
}

function resetSession() {
  state = newState();
  state.feedback = { tone: "neutral", text: "Fresh session. The chart on the right is your coach." };
  deal();
}

export function initBlackjack() {
  const root = $("#view-blackjack");
  if (!root) return;

  els = {
    accuracy: $("#bj-accuracy"),
    streak: $("#bj-streak"),
    hands: $("#bj-hands"),
    pnl: $("#bj-pnl"),
    dealerTotal: $("#bj-dealer-total"),
    dealerCards: $("#bj-dealer-cards"),
    message: $("#bj-message"),
    playerHands: $("#bj-player-hands"),
    actions: $$("#bj-actions .action-btn", root),
    feedback: $("#bj-feedback"),
    deal: $("#bj-deal"),
    reset: $("#bj-reset"),
    chartWrap: $("#bj-chart-wrap"),
    chartTabs: $$(".chart-tab", root),
  };

  state = newState();

  els.actions.forEach((button) => {
    button.addEventListener("click", () => takeAction(button.dataset.action));
  });

  els.deal.addEventListener("click", deal);
  els.reset.addEventListener("click", resetSession);

  els.chartTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      state.chartTab = tab.dataset.chart;
      const target = currentChartTarget();
      state.chartKey = target ? target.key : state.chartKey;
      renderChart();
    });
  });

  document.addEventListener("keydown", (event) => {
    if (document.body.dataset.view !== "blackjack") return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const target = event.target;
    if (target instanceof Element && target.closest("input, select, textarea, [contenteditable]")) return;
    const map = { h: "hit", s: "stand", d: "double", p: "split" };
    const action = map[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    takeAction(action);
  });

  deal();
}
