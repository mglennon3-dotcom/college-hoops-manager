"use strict";
/* Coaching a game from the bench. LIVE holds the game being played; every call goes through makeCall, which
   also notes it in C.live so the season can play the same game again. Changes here last for this game only. */
let LIVE = null;  // {game, run, side, fixture, paused, timer, speed, tab, sel, note, tick}
const LIVE_SPEEDS = [["Slow", 1400], ["Normal", 650], ["Fast", 130]];
const LIVE_TABS = [["bench", "Lineup"], ["tactics", "Tactics"], ["plays", "Plays"], ["box", "Box score"]];
const liveKey = id => `live:${id}`;

/* ---------- running the game ---------- */
function startLive(saved = null) {
  C.live = { game: nextGame(C).id, calls: saved?.calls ?? [] };
  LIVE = { ...liveGame(C, saved?.stop), paused: true, timer: 0, speed: LIVE?.speed ?? 650, tab: "bench", sel: null, note: "" };
  Object.assign(UI, { page: "live", stack: [], menu: false, notice: "" });
}
/* Just enough to come back to this point after closing the page. */
const saveLive = () => DB.put(liveKey(C.id), { game: C.live.game, year: C.startYear, engine: ENGINE_VERSION, v: SAVE_VERSION, stop: LIVE.game.stop, calls: C.live.calls }).catch(() => {});
async function resumeLive() {
  const x = await DB.get(liveKey(C.id)).catch(() => null), f = nextGame(C);
  if (!x || !f || x.game !== f.id || x.year !== C.startYear || x.engine !== ENGINE_VERSION || x.v !== SAVE_VERSION || f.day !== C.season.day) return;
  startLive(x); LIVE.note = "Picked up where you left off.";
}
function makeCall(call) {
  const { game, side } = LIVE;
  C.live.calls.push([game.stop, call]); game.call(side, call);
  if (game.pause === side) pauseLive("Your timeout.");
  saveLive();
}
function pauseLive(note = "") { clearTimeout(LIVE.timer); LIVE.paused = true; LIVE.note = note; }
/* Plays to the next stop, and says why to pause there, if there's a reason. */
function liveStep() {
  const { game, run, side } = LIVE, me = game[side], hurt = game.injuries.length, gone = l => l.line.pf >= game.rules.foulLimit, out = new Set(me.roster.filter(gone));
  run.next();
  const notes = [];
  for (const i of game.injuries.slice(hurt)) if (i.teamId === C.teamId) notes.push(`${i.name} is hurt (${i.kind}).`);
  const fouled = me.roster.filter(l => gone(l) && !out.has(l));
  if (fouled.length) notes.push(`${fouled.map(l => l.p.name).join(" and ")} fouled out.`);
  if (game.done) notes.push("Final.");
  else if (game.between) notes.push(game.period > game.rules.periods ? "Overtime." : "Halftime.");
  else if (game.pause === side) notes.push("Your timeout.");
  else if (game.pause === "media" && (C.stopAtMedia ?? true)) notes.push("Media timeout.");
  return notes.join(" ");
}
function liveTick() {
  if (!LIVE || LIVE.paused) return;
  const note = liveStep();
  if (note) { pauseLive(note); saveLive(); render(); return; }
  drawLive();
  LIVE.timer = setTimeout(liveTick, LIVE.speed);
}
/* Redraws while play runs, leaving alone anything you're in the middle of pressing or choosing from. */
let pressing = false;
for (const [e, v] of [["pointerdown", true], ["pointerup", false], ["pointercancel", false]]) document.addEventListener(e, () => { pressing = v; }, true);
function drawLive() {
  const top = document.getElementById("live-top"); if (!top) return;
  top.innerHTML = liveBoard();
  if (pressing || LIVE.tab === "tactics") return;
  const body = document.getElementById("live-body"), at = document.activeElement, sel = body.contains(at) && at.dataset.a ? `[data-a="${at.dataset.a}"][data-v="${CSS.escape(at.dataset.v ?? "")}"]` : null;
  const wraps = () => [...body.querySelectorAll(".tbl-wrap")], x = wraps().map(w => w.scrollLeft);
  body.innerHTML = LIVE_VIEWS[LIVE.tab](); wraps().forEach((w, i) => { w.scrollLeft = x[i] ?? 0; });
  if (sel && !(matchMedia("(pointer:coarse)").matches && /select|input/i.test(body.querySelector(sel)?.tagName ?? ""))) body.querySelector(sel)?.focus({ preventScroll: true });
}
/* The game is over: the season plays the day, making the same calls, and the box score opens. */
async function finishLive() {
  const id = C.id, year = C.startYear;
  LIVE = null;
  await simulate("game");
  if (C?.id === id && C.startYear === year) await DB.del(liveKey(id)).catch(() => {});
}

/* ---------- what you can do ---------- */
const mySquad = () => LIVE.game[LIVE.side];
const canGo = l => !l.out && l.line.pf < LIVE.game.rules.foulLimit && l.backAt <= LIVE.game.elapsed;
const tipped = () => LIVE.game.elapsed > 0;
/** Sends five on. Before tip-off they're just the starters, and the staff still subs after that. */
function sendFive(ids) { makeCall(tipped() || mySquad().five ? { five: ids } : { starters: ids }); LIVE.sel = null; }
const wantedFive = s => s.five ?? s.floor.map(l => l.p.id);
const LIVE_PRESETS = [...LINEUP_PRESETS, ["fresh", "Freshest", "Most energy left", null]];
const LIVE_ACTIONS = {
  coach: () => { toGameDay(C); startLive(); keepSaved(); saveLive(); scrollTo(0, 0); },
  liveplay: () => { LIVE.paused = false; LIVE.note = ""; LIVE.sel = null; if (!tipped() && LIVE.tab === "tactics") LIVE.tab = "bench"; LIVE.timer = setTimeout(liveTick, 50); },
  livepause: () => { pauseLive("Paused."); saveLive(); },
  livestep: () => { LIVE.note = liveStep(); saveLive(); },
  livespeed: v => { LIVE.speed = +v; },
  livetab: v => { LIVE.tab = v; },
  liveskip: () => {
    clearTimeout(LIVE.timer); makeCall({ five: null, orders: { foul: null } });  // the staff takes it from here
    while (!LIVE.game.done) LIVE.run.next();
    pauseLive("Final."); saveLive();
  },
  livedone: () => { finishLive(); return false; },
  timeout: () => { makeCall({ timeout: true }); if (mySquad().wantsTimeout) toast("You’ll get it when you have the ball or the whistle blows"); },
  subs: v => { makeCall({ five: v === "me" ? wantedFive(mySquad()) : null }); LIVE.sel = null; },
  liveman: id => {
    const s = mySquad(), five = wantedFive(s), sel = LIVE.sel;
    // Two players on the floor trade positions.
    if (sel && sel !== id && LIVE.game.spots && s.floor.length === 5 && [sel, id].every(x => s.floor.some(l => l.p.id === x)) && five.includes(sel) && five.includes(id)) {
      const at = { ...s.orders.spots, ...Object.fromEntries(s.floor.map((l, k) => [l.p.id, k + 1])) }; [at[sel], at[id]] = [at[id], at[sel]]; makeCall({ orders: { spots: at } }); LIVE.sel = null; toast("They’ll trade positions at the next whistle"); return;
    }
    if (!sel || five.includes(sel) === five.includes(id)) { LIVE.sel = sel === id ? null : id; return; }
    const [off, on] = five.includes(id) ? [id, sel] : [sel, id], before = s.five;
    sendFive(five.map(x => (x === off ? on : x)));
    if (!before && s.five) toast("You’re handling substitutions now");
  },
  livefive: id => {
    const s = mySquad(), ready = s.roster.filter(canGo), energy = new Map(ready.map(l => [l.p.id, l.energy]));
    const score = id === "fresh" ? five => avgOf(five, p => energy.get(p.id)) : LINEUP_PRESETS.find(p => p[0] === id)[3];
    const five = pickFive(ready.map(l => l.p), score, { ...lineupContext(C), ...s.run }); if (five) { sendFive(five.map(p => p.id)); if (LIVE.game.spots) makeCall({ orders: { spots: id === "anywhere" ? Object.fromEntries(five.map((p, k) => [p.id, k + 1])) : {} } }); } else toast("Not enough players for that lineup");
  },
  livestyle: v => { const [k, n] = v.split(":"); makeCall({ style: { [k]: +n } }); },
  liveorder: v => { const [k, n] = v.split(":"); makeCall({ orders: { [k]: +n } }); },
  livefoul3: v => makeCall({ orders: { foulUpThree: v === "" ? null : +v } }),
  livefoul: v => makeCall({ orders: { foul: v === "" ? null : +v } }),
};
const LIVE_CHANGES = {
  livepackage: (kind, el) => makeCall({ [kind]: el.value }),
  stopmedia: (_, el) => { C.stopAtMedia = el.checked; },
};
addEventListener("pagehide", () => { if (LIVE) saveLive(); });

/* ---------- the page ---------- */
const bar = e => { const n = Math.round(100 * e); return `<span class="energy ${n < 55 ? "low" : n < 75 ? "mid" : ""}" role="img" aria-label="Energy ${n}%"><i style="width:${n}%"></i></span><span class="num tiny">${n}</span>`; };
function liveBoard() {
  const g = LIVE.game, last = g.events.filter(e => e.kind !== "defReb").at(-1), names = liveNames(), bonus = s => { const n = g.other(s).teamFouls; return n >= g.rules.doubleBonusAt ? "Two shots" : n >= g.rules.oneAndOneAt ? "One-and-one" : ""; };
  const row = s => `<div class="lt ${s.side === LIVE.side ? "us" : ""}"><b>${swatch(s.team)}${esc(s.team.school)}${!g.done && !g.between && g.ball === s ? '<span class="has" role="img" aria-label="has the ball">●</span>' : ""}</b><span class="num tot">${s.box.score}</span>
    <small>${plural(s.teamFouls, "foul")}${bonus(s) && !g.done ? ` · <b>${bonus(s)}</b>` : ""} · ${plural(s.timeouts, "timeout")}</small></div>`;
  const when = g.done ? `Final${g.overtimes ? ` (${g.overtimes > 1 ? g.overtimes : ""}OT)` : ""}` : !tipped() ? "Tip-off" : `${periodName(g.period - 1)} ${clockStr(g.clock)}`;
  const me = mySquad(), button = g.done ? `<button class="btn primary" data-a="livedone">Continue</button>`
    : `${LIVE.paused ? `<button class="btn primary" data-a="liveplay">${!tipped() ? "Tip off" : g.between ? (g.period > g.rules.periods ? "Start overtime" : "Start second half") : "Resume"}</button><button class="btn dark" data-a="livestep">One play</button>` : `<button class="btn primary" data-a="livepause">Pause</button>`}
      <button class="btn dark" data-a="timeout" ${!me.timeouts || me.wantsTimeout || g.between || g.pause === LIVE.side ? "disabled" : ""}>${me.wantsTimeout ? "Timeout coming" : "Timeout"}</button>`;
  return `<section class="board live"><div class="lts">${row(g.away)}${row(g.home)}</div><div class="lclock num">${when}</div>
    <p class="lplay" role="status">${LIVE.note ? `<b>${esc(LIVE.note)}</b> ` : ""}${last && !g.between ? `${esc(last.side === "home" ? g.home.team.abbr : g.away.team.abbr)}: ${last.kind === "timeout" ? "timeout" : playText(last, names)}` : ""}</p>
    <div class="row lctl">${button}</div></section>`;
}
const liveNames = () => new Map([LIVE.game.home, LIVE.game.away].flatMap(s => s.roster.map(l => [l.p.id, l.p.name])));
/* "M. Morrow" on a phone, the full name elsewhere. */
const shortName = n => { const [first, ...rest] = n.split(" "); return `${esc(first[0])}<span class="hide-sm">${esc(first.slice(1))}</span><span class="only-sm">.</span> ${esc(rest.join(" "))}`; };
const LIVE_VIEWS = {
  bench() {
    const g = LIVE.game, s = mySquad(), them = g.other(s), five = wantedFive(s), waiting = five.some(id => !s.floor.some(l => l.p.id === id));
    const state = l => { const on = l.onFloor, want = five.includes(l.p.id);
      return l.p.sits ? '<span class="chip">Sits out</span>' : C.redshirts.includes(l.p.id) ? '<span class="chip">Redshirt</span>' : cantPlay(C.season, l.p.id, C.season.day) ? '<span class="chip out">Ineligible</span>' : l.out ? '<span class="chip out">Hurt</span>' : l.line.pf >= g.rules.foulLimit ? '<span class="chip out">Fouled out</span>' : l.backAt > g.elapsed ? '<span class="chip out">Shaken up</span>' : on && !want ? '<span class="chip">Coming off</span>' : !on && want ? '<span class="chip">Going in</span>' : ""; };
    const man = l => { const can = five.includes(l.p.id) || canGo(l), sel = LIVE.sel === l.p.id;
      const r = [`<button class="man" data-a="liveman" data-v="${l.p.id}" aria-pressed="${sel}" ${can && !g.done ? "" : "disabled"}>${shortName(l.p.name)}</button> ${state(l)}<br><small class="muted">${ARCHETYPES[l.p.archetype].name}</small>`, l.onFloor && l.spot && l.spot !== l.p.position ? `${POSITION_NAMES[l.spot]} <small class="muted">(${POSITION_NAMES[l.p.position]})</small>` : POSITION_NAMES[l.p.position], rate(l.p.overall), bar(l.energy), l.line.pts, `<span class="${l.line.pf >= 4 ? "bad" : ""}">${l.line.pf}</span>`, Math.round(l.line.seconds / 60)];
      if (sel) r.cls = "me"; return r; };
    const cols = name => [[name], ["POS", "", ""], ["OVR", "Overall"], ["Energy", "Tired players shoot, defend and handle the ball worse", "nw"], ["PTS", "Points"], ["PF", "Fouls"], ["MIN", "Minutes"]];
    const bench = s.roster.filter(l => !l.onFloor).sort((a, b) => canGo(b) - canGo(a) || b.p.overall - a.p.overall);
    const split = ["Bench", "", "", "", "", "", ""]; split.cls = "split";
    const spent = s.floor.filter(l => l.energy < 0.5).map(l => l.p.name.split(" ").slice(1).join(" "));
    const hint = g.done ? "" : LIVE.sel ? `Now tap who to swap with ${esc(s.roster.find(l => l.p.id === LIVE.sel).p.name)}.` : waiting ? "Your subs go in at the next whistle." : !tipped() ? "Tap a starter and a bench player to change your starting five." : "Tap a player on the floor and one on the bench to swap them, or two on the floor to trade their positions.";
    return `<div class="grid2 wide">${card("Your team", `<p class="small muted">${hint}${spent.length && s.five && !g.done ? ` <b class="bad">Worn out: ${esc(spent.join(", "))}.</b>` : ""}</p>${tbl(cols("On the floor"), [...s.floor.map(man), split, ...bench.map(man)], "men")}`,
      tipped() && !g.done ? seg("subs", [["staff", "Staff subs"], ["me", "I’ll sub"]], s.five ? "me" : "staff", "Who handles substitutions") : "")}
      <div>${g.done ? "" : card("Quick lineups", `<div class="row">${LIVE_PRESETS.map(([id, name, what]) => `<button class="btn sm" data-a="livefive" data-v="${id}" title="${esc(what)}">${name}</button>`).join("")}</div>`)}
      ${card("These five together", chemistryHtml(s.floor, s.run))}
      ${card(`${swatch(them.team)}${esc(them.team.school)}`, tbl(cols("On the floor"), them.floor.map(l => [`${shortName(l.p.name)}<br><small class="muted">${ARCHETYPES[l.p.archetype].name}</small>`, POSITION_NAMES[l.p.position], rate(l.p.overall), bar(l.energy), l.line.pts, l.line.pf, Math.round(l.line.seconds / 60)])), `<span class="small muted">${OFFENSES[them.run.offense].name}, ${DEFENSES[them.run.defense].name}</span>`)}</div></div>`;
  },
  tactics() {
    const g = LIVE.game, s = mySquad(), them = g.other(s), o = s.orders, fits = packageFits(s.floor);
    const pack = (kind, ids, all) => `<label class="f"><span class="eyebrow">${kind === "offense" ? "Offense" : "Defense"}</span><select id="live-${kind}" data-c="livepackage" data-v="${kind}">${opts(ids.map(id => [id, `${all[id].name} (fit ${fx(10 * fits[kind](id), 1).replace("-", "−")}, knows it ${Math.round(knows(careerTeam(C), kind, id, knownNow(C, careerTeam(C))))})`]), s.run[kind])}</select><span class="small muted">${all[s.run[kind]].idea}. ${energyWord(all[s.run[kind]].energy)} on the legs.</span></label>`;
    const step = v => clamp(Math.round(v ?? 0), -2, 2);
    return `${card("Packages", `<p class="small muted">Changes start with the next play and last for this game only. Fit is for the five on the floor now. Knows it is how well your team has learned it, out of 100.</p><div class="grid2">${pack("offense", OFFENSE_IDS, OFFENSES)}${pack("defense", DEFENSE_IDS, DEFENSES)}</div>${matchupText(s.team, s.run, them.team, them.run)}`)}
      ${card("Settings", `<div class="dials"><div class="dial"><div><b>Foul on purpose</b><p class="small muted">Stops the clock and sends them to the line. “Foul now” fouls every time they have the ball, until you change it or your team runs low on fouls to give.</p></div>${seg("livefoul", [["", "Staff decides"], ["1", "Foul now"], ["0", "Don’t foul"]], typeof o.foul === "number" ? String(o.foul) : "", "Foul on purpose")}</div>
        <div class="dial"><div><b>Up three in the last seconds</b><p class="small muted">Fouling gives up two free throws to take away the tying three.</p></div>${seg("livefoul3", [["", "Staff decides"], ["1", "Foul"], ["0", "Defend"]], typeof o.foulUpThree !== "number" ? "" : String(o.foulUpThree), "Up three late")}</div>
        ${STYLE_DIALS.map(d => dial(d, step(s.style[d[0]]), "livestyle", dialHint(d, s.style[d[0]], s.floor, them.floor))).join("")}${ORDER_DIALS.map(d => dial(d, step(o[d[0]]), "liveorder", d[0] === "stars" ? dialHint(d, o.stars ?? 0, s.floor, them.floor) : "")).join("")}</div>`)}`;
  },
  plays() {
    const g = LIVE.game, names = liveNames(), list = g.events.slice().reverse();
    return card("Play-by-play", list.length ? `<ol class="feed">${list.map((e, i) => { const made = e.kind.startsWith("made"), head = i === 0 || list[i - 1].period !== e.period ? `<li class="per"><h3>${periodName(e.period - 1)}</h3></li>` : "";
      return `${head}<li class="${made ? "made" : ""}"><span class="num muted">${clockStr(e.clock)}</span><span class="num muted">${g[e.side].team.abbr}</span><span>${e.kind === "timeout" ? "Timeout" : playText(e, names)}</span>${made ? `<span class="num">${e.score[1]}–${e.score[0]}</span>` : ""}</li>`; }).join("")}</ol>` : "<p>Nothing yet. Tip off when you’re ready.</p>");
  },
  box() {
    const r = LIVE.game.result(), f = LIVE.fixture;
    G = { career: true, live: true, m: { home: f.home, away: f.away }, r };
    const mineFirst = [LIVE.side, other(LIVE.side)];
    return tipped() ? `${mineFirst.map(boxHtml).join("")}${compareHtml()}` : card("Box score", "<p>Numbers appear after tip-off.</p>");
  },
};
function viewLive() {
  const g = LIVE.game, f = LIVE.fixture, t = careerTeam(C);
  return `<header class="mast" style="--club:${t.color}"><div class="wrap gut mast-in"><div><p class="eyebrow">${dateOf(C, f.day)}${f.round ? `, ${esc(cupName(C, f.cup ?? f.event))} ${f.round}` : f.kind === "conference" ? ", Conference" : ""}${f.neutral ? ", Neutral floor" : `, ${esc(g.home.team.arena.name)}, crowd ${LIVE.crowd.toLocaleString("en-US")} (${crowdWord(LIVE.edge).toLowerCase()})`}</p><h1 class="lh">${esc(g.away.team.school)} ${f.neutral ? "vs" : "at"} ${esc(g.home.team.school)}</h1></div></div></header>
    <main class="wrap gut page"><div id="live-top">${liveBoard()}</div>
      <div class="row between"><div class="row"><div class="seg" role="group" aria-label="Speed">${LIVE_SPEEDS.map(([l, v]) => `<button data-a="livespeed" data-v="${v}" aria-pressed="${LIVE.speed === v}">${l}</button>`).join("")}</div>
        <label class="chk"><input type="checkbox" id="stopmedia" data-c="stopmedia" ${C.stopAtMedia ?? true ? "checked" : ""}> Pause at media timeouts</label></div>${g.done ? "" : '<button class="btn sm" data-a="liveskip">Skip to the end</button>'}</div>
      <nav class="seg ltabs" aria-label="Game sections">${LIVE_TABS.map(([v, l]) => `<button data-a="livetab" data-v="${v}" aria-pressed="${LIVE.tab === v}">${l}</button>`).join("")}</nav>
      <div id="live-body" class="page flat">${LIVE_VIEWS[LIVE.tab]()}</div></main>`;
}
