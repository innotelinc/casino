import { $, $$ } from "./core.js";
import { initBlackjack } from "./blackjack.js";
import { initRoulette } from "./roulette.js";
import { initPoker } from "./poker.js";
import { initCraps } from "./craps.js";
import { initSlots } from "./slots.js";

const routes = ["overview", "blackjack", "roulette", "poker", "craps", "slots"];
const nav = $("#site-nav");
const menuToggle = $("#menu-toggle");

function closeMenu() {
  if (!nav || !menuToggle) return;
  nav.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
}

function getRoute() {
  const raw = window.location.hash.replace(/^#\/?/, "").split("?")[0].trim();
  return routes.includes(raw) ? raw : "overview";
}

function renderRoute() {
  const route = getRoute();

  $$(".view").forEach((view) => {
    view.classList.toggle("active", view.id === `view-${route}`);
  });

  $$(".nav-link").forEach((link) => {
    const active = link.dataset.route === route;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  document.body.dataset.view = route;
  closeMenu();
  window.scrollTo(0, 0);
}

function safeInit(name, fn) {
  try {
    fn();
  } catch (error) {
    console.error(`[Edge Lab] ${name} failed to start:`, error);
  }
}

if (menuToggle && nav) {
  menuToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });
}

// In-page anchors (for example "#games") scroll without changing the route hash.
$$('a[href^="#"]').forEach((link) => {
  const href = link.getAttribute("href");
  if (!href || href.startsWith("#/") || href.length < 2) return;
  link.addEventListener("click", (event) => {
    const target = document.querySelector(href);
    if (!target) return;
    event.preventDefault();
    closeMenu();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

nav?.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeMenu();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
});

safeInit("Blackjack lab", initBlackjack);
safeInit("Roulette lab", initRoulette);
safeInit("Poker lab", initPoker);
safeInit("Craps lab", initCraps);
safeInit("Slots lab", initSlots);

window.addEventListener("hashchange", renderRoute);

if (!window.location.hash) {
  history.replaceState(null, "", "#/overview");
}
renderRoute();
