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
  G = { career: false, m, r: simulateGame(TEAMS.get(m.home), TEAMS.get(m.away), {
    seed: m.seed, neutral: m.neutral, log: true, skills: true, spots: true, share: true, roles: true, tactics: true, clutch: true, packages: { home: m.homePackages, away: m.awayPackages }, ...availabilityFor(m),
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
  if (!m) { G = null; if (UI.notice) UI.screen = "exhibition"; return; }
  UI.screen = "exhibition";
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
  ...LIVE_ACTIONS,
  play: () => playGame(""),
  replay: () => { if (UI.seed.trim()) playGame(UI.seed); else toast("Type a seed first."); },
  swap: () => { [UI.home, UI.away] = [UI.away, UI.home]; for (const k of ["offense", "defense"]) UI[k] = { home: UI[k].away, away: UI[k].home }; },
  random: () => { usualPackages(); UI.home = randomTeam(); do UI.away = randomTeam(); while (UI.away === UI.home); },
  report: () => { UI.report = randomSeed(1e6); UI.decisions = {}; },
  healthy: () => { UI.report = ""; UI.decisions = {}; },
  hurt: v => { const [id, play] = v.split(":"); UI.decisions[id] = play === "1"; },
  copy: () => { navigator.clipboard.writeText(location.href).then(() => toast("Link copied"), () => toast("Couldn’t copy. Use the address bar instead.")); return false; },

  /* ---------- careers ---------- */
  careers: () => { C = null; G = null; UI.screen = "careers"; UI.confirm = null; UI.notice = ""; clearLink(); },
  choose: () => { UI.screen = "choose"; UI.notice = ""; scrollTo(0, 0); },
  exhibition: () => { C = null; G = null; UI.screen = "exhibition"; UI.notice = ""; if (!UI.home) [UI.home, UI.away] = LEAGUE.conferences[0].teamIds; scrollTo(0, 0); },
  askdelete: id => { UI.confirm = id; },
  keep: () => { UI.confirm = null; },
  delete: async id => { UI.confirm = null; await deleteCareer(id); render(); },
  continue: async id => {
    try { openCareer(loadCareer(await DB.get(`c:${id}`))); await resumeLive(); } catch (e) { UI.notice = e.message; }
    render();
  },
  pick: id => { UI.pick = id; setTimeout(() => document.getElementById("program")?.scrollIntoView({ block: "nearest" }), 0); },
  clearchoose: () => { UI.conf = "all"; UI.find = ""; Object.assign(UI.choose, { state: "all", job: "all", offense: "all" }); },
  surprise: () => { const l = chosenPrograms(); if (l.length) UI.pick = l[Math.floor(Math.random() * l.length)][0].team.id; else toast("No school matches"); },
  go: page => { if (page === "home") UI.homeView = "today"; Object.assign(UI, { page, stack: [], menu: false, notice: "" }); scrollTo(0, 0); },
  schedview: v => { UI.schedView = v; }, openplan: () => { ACTIONS.go("schedule"); UI.schedView = "plan"; },
  wish: v => { const [id, site] = v.split(":"), no = wishGame(C, id, site); G = null; toast(no || `${team(id).school} said yes`); keepSaved(); }, unwish: id => { toast(dropGame(C, id) || "Game called off"); keepSaved(); },
  shotsay: v => { const [id, o] = v.split(":"); answerShot(C, +id, o); keepSaved(); }, seniorsay: v => { const [id, o] = v.split(":"); answerSeniors(C, +id, o); keepSaved(); }, feudsay: v => { const [id, o] = v.split(":"); answerFeud(C, +id, o); keepSaved(); },
  sort: v => sortBy(v),
  homeview: v => { UI.homeView = v; },
  bookview: v => { UI.book.view = v; },
  opendraft: () => { UI.book.view = "draft"; UI.book.year = null; ACTIONS.go("history"); },
  who: id => { const k = peopleIndex().kind.get(id); if (k) visit(k, id); else toast("The game has no record of him any more"); },
  player: id => visit("player", id), team: id => visit("team", id), box: id => visit("box", +id),
  back: () => { Object.assign(UI, UI.stack.pop() ?? { page: "home" }); setTimeout(() => scrollTo(0, UI.y ?? 0), 0); },
  menu: () => { UI.menu = !UI.menu; },
  sim: target => { simulate(target); return false; },
  nextseason: () => { nextSeason(C); UI.notice = `Welcome to ${seasonLabel(C.startYear)}.`; Object.assign(UI, { page: "home", stack: [], cup: null }); scrollTo(0, 0); keepSaved(); },
  group: v => { UI.group = v; }, rview: v => { UI.rosterView = v; }, region: v => { UI.region = v; }, more: k => { UI.more[k] = !UI.more[k]; }, showmore: k => { UI.more[k] = (+UI.more[k] || 0) + 1; }, showfewer: k => { UI.more[k] = 0; },
  tutor: v => { const i = v.lastIndexOf(":"), on = v.slice(i + 1) === "1", no = setTutor(C, v.slice(0, i), on); toast(no || (on ? "He has a tutor now" : "No more tutor")); keepSaved(); },
  callhurt: v => { const [id, play] = v.split(":"); decideHurt(C, id, play === "1"); keepSaved(); },
  preset: id => { const five = pickFive(availablePlayers(C), LINEUP_PRESETS.find(p => p[0] === id)[3], lineupContext(C)); C.orders.starters = five.map(p => p.id); C.orders.spots = id === "anywhere" ? Object.fromEntries(five.map((p, k) => [p.id, k + 1])) : {}; keepSaved(); toast("Starters set"); },
  autolineup: () => { C.orders.starters = []; C.orders.spots = {}; C.orders.time = {}; keepSaved(); toast("The staff will pick the lineup"); },
  style: v => { const [k, n] = v.split(":"); takeDials(); C.orders.style[k] = +n; keepSaved(); },
  autodials: v => { C.orders.auto = v === "1"; keepSaved(); },
  order: v => { const [k, n] = v.split(":"); if (k === "stars") takeDials(); C.orders[k] = +n; keepSaved(); },
  foul3: v => { C.orders.foulUpThree = v === "" ? null : +v; keepSaved(); },
  message: id => { const m = C.inbox.find(x => x.id === +id); UI.message = UI.message === m.id ? null : m.id; if (!m.read) { m.read = true; keepSaved(); } },
  openmessage: id => { ACTIONS.go("inbox"); UI.message = null; ACTIONS.message(id); },
  redshirt: v => { const [id, on] = v.split(":"), no = setRedshirt(C, id, on === "1"); toast(no || (on === "1" ? "He’ll sit out this season and keep the year" : "He can play again")); keepSaved(); },
  answer: v => { const [id, option] = v.split(":"); answerTalk(C, +id, option); keepSaved(); },
  pitch: v => { const i = v.lastIndexOf(":"); pitch(C, v.slice(0, i), v.slice(i + 1)); keepSaved(); },
  openportal: () => { openPortal(C); G = null; Object.assign(UI, { page: C.recruiting.staff ? "spring" : "recruiting", recruitTab: "portal", portalView: "portal", stack: [] }); scrollTo(0, 0); keepSaved(); },
  portalweek: () => { const had = new Set(careerTeam(C).players.map(p => p.id)), signedUp = C.recruiting.class.filter(r => r.commit === C.teamId).length; portalWeek(C); G = null; const n = careerTeam(C).players.filter(p => !had.has(p.id)).length, r = C.recruiting.class.filter(x => x.commit === C.teamId).length - signedUp;
    toast(n || r ? `${[n ? plural(n, "transfer") : "", r ? plural(r, "recruit") : ""].filter(Boolean).join(" and ")} signed` : "Nobody new signed this week"); if (C.spring.stage === "done") { C.inbox.find(m => m.kind === "spring").read = true; Object.assign(UI, { page: "spring", stack: [], recruitTab: "hs", recruitView: "scouting" }); } scrollTo(0, 0); keepSaved(); },
  rectab: v => { UI.recruitTab = v; }, recview: v => { if (UI.recruitTab === "hs") UI.recruitView = v; else UI.portalView = v; }, openrec: v => { ACTIONS.go("recruiting"); if (v === "portal") Object.assign(UI, { recruitTab: "portal", portalView: "portal" }); else Object.assign(UI, { recruitTab: "hs", recruitView: v }); },
  watch: v => { const i = v.lastIndexOf(":"), no = watchPlayer(C, v.slice(0, i), v.slice(i + 1) === "1"); if (no) toast(no); keepSaved(); }, recruit: id => visit("recruit", id),
  addrec: id => { const no = addToBoard(C, id); toast(no || "On your board"); keepSaved(); }, droprec: id => { dropFromBoard(C, id); toast("Off your board"); keepSaved(); },
  replacerec: id => { const r = findRecruit(C, id); dropFromBoard(C, id); Object.assign(UI, { page: "recruiting", stack: [], recruitTab: "hs", recruitView: "find", recfind: "", rec: { sort: seasonPart(C) === "summer" ? "later" : "chance", stars: "all", pos: String(r.position), state: "all", cares: "all", arch: "all", open: "open" } }); toast(`${r.name} is off your board. Pick another ${POSITION_NAMES[r.position]}`); scrollTo(0, 0); keepSaved(); },
  hirefor: k => { ACTIONS.go("staff"); UI.hireJob = k; setTimeout(() => document.getElementById("hiring")?.scrollIntoView({ block: "start" }), 0); },
  askfire: k => { UI.fire = k || null; }, fire: k => { const no = letGo(C, k); UI.fire = null; toast(no || "An interim has the job for now"); keepSaved(); },
  extend: k => { const no = extendStaff(C, k); toast(no || "New contract signed"); keepSaved(); },
  interview: id => { const no = interview(C, id); if (no) toast(no); keepSaved(); },
  hire: id => { const x = C.market.list.find(y => y.id === id), r = makeHire(C, id, { pay: 1, years: 2, ...UI.hire[id] }); toast(r.no ?? (r.yes ? `${x.name} said yes` : `${x.name} turned you down`)); keepSaved(); },
  invite: v => { const i = v.indexOf(":"); answerInvite(C, +v.slice(0, i), v.slice(i + 1)); toast(v.slice(i + 1) === "stay" ? "You’re staying put" : "You move this summer"); keepSaved(); },
  learn: v => { const i = v.lastIndexOf(":"), no = learnPosition(C, v.slice(0, i), +v.slice(i + 1)); toast(no || (+v.slice(i + 1) ? "He’ll practice there from now on" : "Back to his own position")); keepSaved(); },
  switchpos: v => { const i = v.lastIndexOf(":"), no = switchPosition(C, v.slice(0, i), +v.slice(i + 1)); toast(no || `He’s a ${POSITION_NAMES[+v.slice(i + 1)]} now`); keepSaved(); },
  staffanswer: v => { const [id, o] = v.split(":"), no = answerStaff(C, +id, o); if (no) toast(no); keepSaved(); },
  wobble: v => { const [id, k] = v.split(":"), no = answerWobble(C, +id, k); if (no) toast(no); keepSaved(); },
  recoffer: v => { const i = v.lastIndexOf(":"), b = onBoard(C, v.slice(0, i)); b.offer = v.slice(i + 1) === "1"; toast(b.offer ? "Scholarship offered" : "Offer taken back"); keepSaved(); },
  askjob: id => { UI.confirmJob = id || null; },
  takejob: id => { const no = takeJob(C, id); UI.confirmJob = null; G = null; if (!no) { Object.assign(UI, { page: "spring", stack: [] }); scrollTo(0, 0); } toast(no || `Welcome to ${careerTeam(C).school}`); keepSaved(); },
  rumor: v => { const [id, o] = v.split(":"); answerRumor(C, +id, o); keepSaved(); },
  recvisit: id => { const v = document.getElementById("visitgame").value, no = makeMove(C, id, "official", v === "now" ? null : +v); toast(no || (v === "now" ? "He saw the campus and met the team" : "He’ll be there")); keepSaved(); },
  recmove: v => { const i = v.lastIndexOf(":"), id = v.slice(0, i), k = v.slice(i + 1), no = makeMove(C, id, k); toast(no || `${{ school: "His coach told you all about him", coach: "His coach had plenty to say", home: "His family liked you", teammate: "They talked for an hour", official: "He enjoyed the visit" }[k]}${EARS[findRecruit(C, id).ear]?.by === k ? ". You’ve won over the person he listens to" : ""}`); keepSaved(); },
  event: id => { const no = goToEvent(C, id); if (no) toast(no); else if (C.recruiting.booked?.includes(id)) toast("Booked. A report arrives that day"); else { const m = C.inbox[0]; m.read = true; ACTIONS.go("inbox"); UI.message = m.id; } keepSaved(); },
  toffer: v => { const i = v.lastIndexOf(":"), no = offerTransfer(C, v.slice(0, i), v.slice(i + 1) === "1" ? { nil: 1 } : null); if (no) toast(no); keepSaved(); },
  growth: () => { Object.assign(UI, { page: "roster", rosterView: "growth", stack: [], menu: false }); scrollTo(0, 0); },
  build: kind => { const no = startProject(C, kind); toast(no || "Approved and paid. Work starts this summer."); keepSaved(); },
  mview: v => { UI.moneyView = v; },
  openmoney: v => { ACTIONS.go("finances"); UI.moneyView = v; },
  price: v => { setTicketPrice(C, +v); keepSaved(); toast("Ticket price set"); },
  sponsor: i => { chooseSponsor(C, +i); keepSaved(); toast(`Signed with ${C.money.sponsor.name}`); },
  host: id => { const no = hostBooster(C, id); toast(no || "That went well"); keepSaved(); },
  askextra: id => { const b = C.money.boosters.find(x => x.id === id), yes = askExtra(C, id); toast(yes ? `${b.name} said yes` : `${b.name} said no`); keepSaved(); },
  unbuild: () => { cancelProject(C); keepSaved(); },
  export: () => {
    const a = document.createElement("a"), t = careerTeam(C);
    a.href = URL.createObjectURL(new Blob([JSON.stringify(C)], { type: "application/json" }));
    a.download = `the-program-${t.id}-${C.startYear}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); return false;
  },
};
const clearLink = () => { if (location.search) history.pushState(null, "", location.pathname); };
function visit(page, who) {
  UI.stack.push({ page: UI.page, who: UI.who, y: scrollY });
  Object.assign(UI, { page, who, menu: false }); scrollTo(0, 0);
}
function openCareer(c) {
  C = c; G = null; LIVE = null; delete C.live; openSeason(C);
  if (C.season.done && !C.spring) openSpring(C);
  Object.assign(UI, { screen: "career", page: "home", stack: [], menu: false, notice: "", standConf: null, cup: null, message: null }); clearLink(); scrollTo(0, 0);
}
/* Saves in the background, and says so only when it fails. */
async function keepSaved() { if (!await saveCareer(C) && !keepSaved.warned) { keepSaved.warned = true; toast("Couldn’t save on this device. Export your save to keep it."); } }
function startCareer() {
  const coach = UI.coach.trim() || "Smith", p = PROGRAMS.find(x => x.team.id === UI.pick); if (!p) return;
  openCareer(newCareer({ id: newId(), coach, teamId: p.team.id, league: structuredClone(LEAGUE) }));
  navigator.storage?.persist?.(); keepSaved();
}
/* Plays days until the sim says stop, letting the page breathe and show the date. */
let simming = false;
async function simulate(target) {
  if (simming) return;
  simming = true; UI.menu = false; UI.notice = "";
  const busy = document.getElementById("busy"), sim = simulation(C, target), from = C.season.games.length; let stop = null, t0 = performance.now();
  try {
    while (!(stop = sim.step())) {
      if (performance.now() - t0 < 60) continue;
      busy.hidden = false; busy.firstElementChild.textContent = `Playing ${dateOf(C, C.season.day)}…`;
      await new Promise(res => setTimeout(res, 0)); t0 = performance.now();
    }
  } finally { simming = false; busy.hidden = true; }
  const played = C.season.games.slice(from).filter(g => mine(C, g)), won = played.filter(g => (g.home === C.teamId) === (g.homeScore > g.awayScore)).length;
  Object.assign(UI, { page: "home", homeView: "today", stack: [] });
  if (target === "game" && played.length) visit("box", played[played.length - 1].id);
  else UI.notice = `${stop.reason === "grades" ? `Stopped: ${stop.text}. ` : ""}${stop.reason === "injury" ? `Stopped: ${stop.player.name} is hurt (${stop.player.kind}, ${stop.player.severity === "season" ? "out for the season" : `about ${stop.player.days} days`}). ` : ""}${played.length ? `You went ${won}–${played.length - won}.` : "You had no games."}`;
  render(); scrollTo(0, 0); keepSaved();
}

const CHANGES = {
  ...LIVE_CHANGES,
  team: (side, el) => { UI[side] = el.value; UI.offense[side] = UI.defense[side] = ""; },
  offense: (side, el) => { UI.offense[side] = el.value; },
  defense: (side, el) => { UI.defense[side] = el.value; },
  neutral: (_, el) => { UI.neutral = el.checked; },
  conf: (_, el) => { UI.conf = el.value; }, choose: (k, el) => { UI.choose[k] = el.value; },
  wishevent: (_, el) => { const no = wishEvent(C, el.value || null); if (no) toast(no); keepSaved(); }, planlist: (_, el) => { UI.planList = el.value; UI.planFind = ""; }, planfind: (_, el) => { UI.planFind = el.value; },
  bookpick: (k, el) => { UI.book[k] = el.value; },
  standconf: (_, el) => { UI.standConf = el.value; },
  cup: (_, el) => { UI.cup = el.value; }, early: (_, el) => { UI.early = el.value; },
  stopinj: (_, el) => { C.stopForInjuries = el.checked; keepSaved(); },
  package: (kind, el) => { C.packages[kind] = el.value; keepSaved(); },
  training: (id, el) => { if (el.value === "balanced") delete C.training[id]; else C.training[id] = el.value; keepSaved(); },
  nilnext: (_, el) => { setNilNext(C, +el.value); keepSaved(); },
  movewish: (_, el) => { C.moves.wish = el.value; keepSaved(); },
  hirejob: (_, el) => { UI.hireJob = el.value; }, hirepay: (id, el) => { UI.hire[id] = { ...UI.hire[id], pay: +el.value }; }, hireyears: (id, el) => { UI.hire[id] = { ...UI.hire[id], years: +el.value }; },
  rechours: (id, el) => { const no = setHours(C, id, +el.value); if (no) toast(no); keepSaved(); },
  recplan: (id, el) => { const no = setPlan(C, id, el.value); if (no) toast(no); keepSaved(); },
  recnil: (id, el) => { onBoard(C, id).nil = +el.value; keepSaved(); }, recpromise: (id, el) => { onBoard(C, id).promise = el.value || null; keepSaved(); },
  recfilter: (k, el) => { UI.rec[k] = el.value; }, recfind: (_, el) => { UI.recfind = el.value; }, scoutfilter: (k, el) => { UI.scout[k] = el.value; }, portfilter: (k, el) => { UI.port[k] = el.value; },
  recbudget: (_, el) => { C.recruiting.budget = +el.value; keepSaved(); },
  recstaff: (_, el) => { C.recruiting.staff = el.value === "staff"; for (const r of C.recruiting.class) r.after = r.after.filter(([id]) => id !== C.teamId); if (C.recruiting.staff) staffTakesOver(C); keepSaved(); },
  tnil: (id, el) => { offerTransfer(C, id, { nil: +el.value }); keepSaved(); }, tpromise: (id, el) => { offerTransfer(C, id, { promise: el.value || null }); keepSaved(); },
  plan: (_, el) => { C.plan = el.value; keepSaved(); },
  captain: (_, el) => { C.captain = el.value || null; keepSaved(); },
  time: (id, el) => { C.orders.time[id] = +el.value; keepSaved(); },
  spot: (pos, el) => { setSpot(C, +pos, el.value); keepSaved(); },
  starter: (id, el) => {
    const s = C.orders.starters; C.orders.spots = {};
    if (!el.checked) C.orders.starters = s.filter(x => x !== id);
    else if (s.length < 5) s.push(id);
    else toast("You already have five starters. Uncheck one first.");
    keepSaved();
  },
  import: async (_, el) => {
    try {
      const c = loadCareer(JSON.parse(await el.files[0].text())); c.id = newId(); openCareer(c); await keepSaved();
    } catch (e) { UI.notice = e instanceof SyntaxError ? "That file isn’t a save from The Program." : e.message; }
  },
};
document.addEventListener("click", e => {
  const el = e.target.closest("[data-a]");
  if (!el) { if (UI.menu && !e.target.closest(".playmenu")) { UI.menu = false; render(); } return; }
  if (ACTIONS[el.dataset.a](el.dataset.v) !== false) render();
});
document.addEventListener("change", async e => {
  const el = e.target.closest("[data-c]"); if (!el) return;
  await CHANGES[el.dataset.c](el.dataset.v, el); render();
});
document.addEventListener("input", e => {
  const k = e.target.dataset.i; if (!k) return;
  UI[k] = e.target.value;
  if (k === "find") {  // only the list changes, so typing isn't interrupted
    document.getElementById("program-list").innerHTML = programRows(chosenPrograms());
  }
});
document.addEventListener("submit", e => { if (e.target.dataset.f === "start") { e.preventDefault(); startCareer(); render(); } });
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.dataset.i === "seed") { ACTIONS.replay(); render(); }
  if (e.key === "Escape" && UI.menu) { UI.menu = false; render(); }
});
document.addEventListener("toggle", e => {
  const k = e.target.dataset?.fold; if (!k || UI.open[k] === e.target.open) return;
  UI.open[k] = e.target.open;
  if (k === "plays" && e.target.open) render();  // the list is only built once it is wanted
}, true);
addEventListener("popstate", () => { if (C) return; openLink(); if (!location.search) UI.screen = "careers"; render(); });

(async () => {
  [UI.home, UI.away] = LEAGUE.conferences[0].teamIds;
  await DB.open(); await loadSaves();
  UI.screen = SAVES.length ? "careers" : "choose";
  openLink();
  render();
})();
