"use strict";
/* State changes and actions. Buttons carry data-a (and data-v); selects and checkboxes carry data-c. */
const randomSeed = n => String(Math.floor(Math.random() * n));
const randomTeam = () => LEAGUE.teams[Math.floor(Math.random() * LEAGUE.teams.length)].id;

/* Who sits and who plays hurt: the injury report, then the coach's calls, then the trainer's advice. */
function availabilityFor(m) {
  const today = { out: new Set(), conditions: new Map() };
  if (!m.report) return today;
  for (const id of [m.home, m.away]) {
    const t = TEAMS.get(id);
    addAvailability(today, midseasonReport(t, m.report).availability(t, 0, (team, p, s, day) => m.decisions[p.id] ?? trainerAdvice(team, p, s, day).play));
  }
  return today;
}
function runGame(m) {
  G = { m, r: simulateGame(TEAMS.get(m.home), TEAMS.get(m.away), {
    seed: m.seed, neutral: m.neutral, log: true, packages: { home: m.homePackages, away: m.awayPackages }, ...availabilityFor(m),
  }) };
}
function playGame(seed) {
  if (UI.home === UI.away) return;
  UI.seed = cleanSeed(seed) || randomSeed(1e9);
  UI.notice = "";
  const m = { home: UI.home, away: UI.away, seed: UI.seed, neutral: UI.neutral, version: ENGINE_VERSION,
    homePackages: chosen("home"), awayPackages: chosen("away"), report: UI.report, decisions: { ...UI.decisions } };
  runGame(m);
  history.pushState(null, "", toQuery(m));
}
/* Sets the page up from the address bar: on opening, and on Back and Forward. */
function openLink() {
  const m = fromQuery(location.search, TEAM_IDS);
  UI.notice = !m && new URLSearchParams(location.search).has("home") ? "That link doesn’t name a game we can play. Pick two teams above."
    : m && m.version !== ENGINE_VERSION ? "This link was made with a different version of the game, so the result may not match what was shared." : "";
  if (!m) { G = null; return; }
  Object.assign(UI, { home: m.home, away: m.away, seed: m.seed, neutral: m.neutral, report: m.report, decisions: { ...m.decisions },
    offense: { home: m.homePackages.offense || "", away: m.awayPackages.offense || "" }, defense: { home: m.homePackages.defense || "", away: m.awayPackages.defense || "" } });
  if (m.report) UI.open.injuries = true;
  runGame(m);
}
let toastT = 0;
function toast(text) {
  const el = document.getElementById("toast"); el.textContent = text; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2500);
}
const usualPackages = () => { UI.offense = { away: "", home: "" }; UI.defense = { away: "", home: "" }; };

const ACTIONS = {
  play: () => playGame(""),
  replay: () => { if (UI.seed.trim()) playGame(UI.seed); else toast("Type a seed first."); },
  swap: () => { [UI.home, UI.away] = [UI.away, UI.home]; for (const k of ["offense", "defense"]) UI[k] = { home: UI[k].away, away: UI[k].home }; },
  random: () => { usualPackages(); UI.home = randomTeam(); do UI.away = randomTeam(); while (UI.away === UI.home); },
  report: () => { UI.report = randomSeed(1e6); UI.decisions = {}; },
  healthy: () => { UI.report = ""; UI.decisions = {}; },
  hurt: v => { const [id, play] = v.split(":"); UI.decisions[id] = play === "1"; },
  copy: () => { navigator.clipboard.writeText(location.href).then(() => toast("Link copied"), () => toast("Couldn’t copy. Use the address bar instead.")); return false; },
};
const CHANGES = {
  team: (side, el) => { UI[side] = el.value; UI.offense[side] = UI.defense[side] = ""; },
  offense: (side, el) => { UI.offense[side] = el.value; },
  defense: (side, el) => { UI.defense[side] = el.value; },
  neutral: (_, el) => { UI.neutral = el.checked; },
};
document.addEventListener("click", e => {
  const el = e.target.closest("[data-a]"); if (!el) return;
  if (ACTIONS[el.dataset.a](el.dataset.v) !== false) render();
});
document.addEventListener("change", e => {
  const el = e.target.closest("[data-c]"); if (!el) return;
  CHANGES[el.dataset.c](el.dataset.v, el); render();
});
document.addEventListener("input", e => { if (e.target.dataset.i === "seed") UI.seed = e.target.value; });
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset.i === "seed") { ACTIONS.replay(); render(); } });
document.addEventListener("toggle", e => {
  const k = e.target.dataset?.fold; if (!k || UI.open[k] === e.target.open) return;
  UI.open[k] = e.target.open;
  if (k === "plays" && e.target.open) render();  // the list is only built once it is wanted
}, true);
addEventListener("popstate", () => { openLink(); render(); });

[UI.home, UI.away] = LEAGUE.conferences[0].teamIds;
openLink();
render();
