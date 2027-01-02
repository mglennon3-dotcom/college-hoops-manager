"use strict";
/* Rendering. Every page is a function returning HTML; actions are wired by data-a attributes in main.js. */
const UI = {
  away: "", home: "", neutral: false, seed: "", offense: { away: "", home: "" }, defense: { away: "", home: "" },
  report: "", decisions: {}, open: { nextseason: true }, notice: "",
  screen: "careers", page: "home", who: null, stack: [], menu: false, confirm: null, conf: "all", find: "", choose: { state: "all", job: "all", offense: "all", sort: "strength" }, pick: null, coach: "",
  group: "offense", rosterView: "stats", moneyView: "books", hireJob: "offense", hire: {}, fire: null, recruitTab: "hs", recruitView: "board", portalView: "portal", scout: { pos: "all", level: "mine" }, recfind: "", sorts: {}, homeView: "today", schedView: "games", planList: "rivals", planFind: "", book: { view: "program", year: null, stat: "pts" }, rec: { sort: "stars", stars: "all", pos: "all", state: "all", cares: "all", arch: "all", open: "open" }, port: { pos: "all", show: "real" }, standConf: null, cup: null, region: "0", more: {},
};
const LEAGUE = generateLeague("1");  // one fixed league for now, so links only need team names and a game seed
const TEAMS = new Map(LEAGUE.teams.map(t => [t.id, t]));
const TEAM_IDS = new Set(TEAMS.keys());
let G = null;  // the game on show: { m: matchup, r: result }

/* ---------- atoms ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const other = side => (side === "home" ? "away" : "home");
const sideWord = (side, neutral) => (neutral ? (side === "away" ? "Team A" : "Team B") : side === "away" ? "Away" : "Home");
const periodName = i => (i < 2 ? ["1st", "2nd"][i] : i === 2 ? "OT" : `OT${i - 1}`);
const clockStr = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const pct1 = x => (Number.isFinite(x) ? `${(100 * x).toFixed(1)}%` : "–");
const swatch = t => `<i class="sw" style="background:${t.color}" aria-hidden="true"></i>`;
/* A section the user can fold; UI.open remembers it between renders. */
const fold = (key, title, body, cls = "") => `<details class="${cls}" data-fold="${key}" ${UI.open[key] ? "open" : ""}><summary>${title}</summary>${body}</details>`;
const opts = (list, v) => list.map(([id, name]) => `<option value="${id}" ${id === v ? "selected" : ""}>${esc(name)}</option>`).join("");

/* ---------- setting up a game ---------- */
const TEAM_GROUPS = LEAGUE.conferences.map(c => ({ name: c.name, teams: c.teamIds.map(id => TEAMS.get(id)).sort((a, b) => a.school.localeCompare(b.school)) }));
function teamPicker(side) {
  return `<label class="f"><span class="eyebrow">${sideWord(side, UI.neutral)}</span><select data-c="team" data-v="${side}" id="pick-${side}">${TEAM_GROUPS.map(g =>
    `<optgroup label="${esc(g.name)}">${opts(g.teams.map(t => [t.id, `${t.school} ${t.nickname}`]), UI[side])}</optgroup>`).join("")}</select></label>`;
}
const chosen = side => ({ ...(UI.offense[side] && { offense: UI.offense[side] }), ...(UI.defense[side] && { defense: UI.defense[side] }) });
function packagePicker(side) {
  const t = TEAMS.get(UI[side]), best = rankPackages(t);
  const pick = (kind, ids, all) => `<label class="f"><span>${kind === "offense" ? "Offense" : "Defense"}</span><select data-c="${kind}" data-v="${side}" id="${kind}-${side}">${
    opts([["", `Usual: ${all[t.packages[kind]].name}`], ...ids.map(id => [id, all[id].name])], UI[kind][side])}</select></label>`;
  return `<div class="sub"><h3>${esc(t.school)}</h3>${pick("offense", OFFENSE_IDS, OFFENSES)}${pick("defense", DEFENSE_IDS, DEFENSES)}
    <p class="small muted">Roster best suited to ${OFFENSES[best.offense[0]].name} and ${DEFENSES[best.defense[0]].name}.</p></div>`;
}
function matchupLine(side) {
  const us = TEAMS.get(UI[side]), them = TEAMS.get(UI[other(side)]);
  const o = chosen(side).offense || us.packages.offense, d = chosen(other(side)).defense || them.packages.defense;
  const [cls, word] = [["bad", "a bad matchup"], ["muted", "an even matchup"], ["good", "a good matchup"]][matchup(o, d) + 1];
  return `<p class="small">${esc(us.school)}’s ${OFFENSES[o].name} against ${DEFENSES[d].name}: <b class="${cls}">${word}</b></p>`;
}
function injuryList(side) {
  const t = TEAMS.get(UI[side]), health = midseasonReport(t, UI.report);
  const rows = t.players.map(p => [p, health.status(p.id, 0)]).filter(x => x[1]);
  const left = d => (d > 150 ? "out for the season" : d > 10 ? `about ${Math.round(d / 7)} weeks left` : `${plural(d, "day")} left`);
  return `<div class="sub"><h3>${esc(t.school)}</h3>${rows.length ? "" : '<p class="small muted">Nobody is hurt.</p>'}${rows.map(([p, s]) => {
    const head = `<p><b>${esc(p.name)}</b> ${POSITION_NAMES[p.position]}, ${p.overall} overall</p><p class="small muted">${esc(s.injury.kind)}, ${s.lingering ? "back, but it could flare up" : left(s.daysLeft)}</p>`;
    if (!s.canPlay) return `<div class="hurt">${head}<p class="small bad">Can’t play.</p></div>`;
    const a = trainerAdvice(t, p, s, 0), plays = UI.decisions[p.id] ?? a.play;
    return `<div class="hurt">${head}<p class="small">Playing costs him ${plural(s.penalty, "point")} off every skill. The trainer puts the chance of hurting it again at ${
      a.risk < 0.01 ? "under 1%" : `about ${Math.round(100 * a.risk)}%`} and says: <b>${a.play ? "play him" : "sit him"}</b>.</p>
      <div class="seg" role="group" aria-label="${esc(p.name)}: play or sit"><button data-a="hurt" data-v="${p.id}:1" aria-pressed="${plays}">Play</button><button data-a="hurt" data-v="${p.id}:0" aria-pressed="${!plays}">Sit</button></div></div>`;
  }).join("")}</div>`;
}
function setupHtml() {
  const same = UI.home === UI.away;
  return `<section class="card setup">
    <div class="grid2">${teamPicker("away")}${teamPicker("home")}</div>
    <div class="row between">
      <div class="row"><label class="chk"><input type="checkbox" data-c="neutral" id="neutral" ${UI.neutral ? "checked" : ""}> Neutral floor</label>
        <button class="btn" data-a="swap">Swap</button><button class="btn" data-a="random">Random teams</button></div>
      <button class="btn primary" data-a="play" ${same ? "disabled" : ""}>Play game</button>
    </div>
    ${same ? '<p class="bad" role="alert">Pick two different teams.</p>' : `
    ${fold("packages", "Offense and defense", `<div class="grid2">${packagePicker("away")}${packagePicker("home")}</div>${matchupLine("away")}${matchupLine("home")}`)}
    ${fold("injuries", "Injury report", `${UI.report ? `<div class="grid2">${injuryList("away")}${injuryList("home")}</div>` : '<p class="small muted">Both teams are healthy.</p>'}
      <div class="row"><button class="btn" data-a="report">${UI.report ? "New injury report" : "Bring in midseason injuries"}</button>${UI.report ? '<button class="btn" data-a="healthy">Everyone healthy</button>' : ""}</div>`)}
    ${fold("seed", "Replay a seed", `<div class="row end"><label class="f"><span>Seed</span><input type="text" id="seed" data-i="seed" maxlength="40" autocomplete="off" value="${esc(UI.seed)}"></label>
      <button class="btn" data-a="replay">Play this seed</button></div><p class="small muted">The same teams, packages, injuries, floor and seed always give the same game.</p>`)}`}
  </section>`;
}

/* ---------- the game on show ---------- */
const gameTeam = id => (G.career ? team(id) : TEAMS.get(id));
function scoreHtml() {
  const { r, m } = G;
  const row = side => { const t = gameTeam(m[side]), b = r[side], won = b.score > r[other(side)].score;
    return `<tr class="${won ? "won" : ""}"><th scope="row">${swatch(t)}${esc(t.school)} <span class="hide-sm">${esc(t.nickname)}</span></th>${b.byPeriod.map(p => `<td class="num">${p}</td>`).join("")}<td class="num tot">${b.score}</td></tr>`; };
  return `<section class="board" aria-label="Final score"><table><thead><tr><th scope="col">Final${r.overtimes ? ` (${r.overtimes > 1 ? r.overtimes : ""}OT)` : ""}</th>${
    r.home.byPeriod.map((_, i) => `<th scope="col">${periodName(i)}</th>`).join("")}<th scope="col">Total</th></tr></thead><tbody>${row("away")}${row("home")}</tbody></table>
    ${G.crowd !== undefined ? `<p class="small">Crowd: ${G.crowd.toLocaleString("en-US")} at ${esc(gameTeam(m.home).arena.name)}. ${crowdWord(G.edge)}.</p>` : ""}${G.career ? "" : '<button class="btn" data-a="copy">Copy link to this game</button>'}</section>`;
}
const BOX_COLS = [["MIN", "Minutes"], ["PTS", "Points"], ["FG", "Field goals"], ["3PT", "Three-pointers"], ["FT", "Free throws"], ["OR", "Offensive rebounds"], ["REB", "Rebounds"],
  ["AST", "Assists"], ["STL", "Steals"], ["BLK", "Blocks"], ["TO", "Turnovers"], ["PF", "Personal fouls"], ["+/−", "Team scoring margin while on the floor"]];
function boxHtml(side) {
  const t = gameTeam(G.m[side]), b = G.r[side], s = b.totals;
  const rows = b.players.filter(p => p.seconds > 0).sort((x, y) => y.started - x.started || (x.started ? x.position - y.position : y.seconds - x.seconds));
  const signed = n => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0"), share = (x, y) => (y ? `<br><small class="muted">${Math.round(100 * x / y)}%</small>` : "");
  const line = p => [p.seconds < 30 ? "&lt;1" : Math.round(p.seconds / 60), `<b>${p.pts}</b>`, `${p.fgm}-${p.fga}`, `${p.tpm}-${p.tpa}`, `${p.ftm}-${p.fta}`, p.orb, p.orb + p.drb, p.ast, p.stl, p.blk, p.tov, p.pf, signed(p.plusMinus)];
  const tot = ["", `<b>${s.pts}</b>`, `${s.fgm}-${s.fga}${share(s.fgm, s.fga)}`, `${s.tpm}-${s.tpa}${share(s.tpm, s.tpa)}`, `${s.ftm}-${s.fta}${share(s.ftm, s.fta)}`, s.orb, s.orb + s.drb, s.ast, s.stl, s.blk, s.tov, s.pf, ""];
  const tds = a => a.map(x => `<td class="num">${x}</td>`).join("");
  const sat = b.players.length - rows.length;
  return `<section class="card"><div class="card-h"><h2>${swatch(t)}${esc(t.school)}</h2><span class="muted small">${esc(t.nickname)}</span></div>
    <div class="tbl-wrap tall" role="region" aria-label="${esc(t.school)} box score" tabindex="0"><table class="boxs"><thead><tr><th scope="col">Player</th>${BOX_COLS.map(([k, n]) => `<th scope="col"><abbr title="${n}">${k}</abbr></th>`).join("")}</tr></thead>
    <tbody>${rows.map((p, i) => `<tr class="${!p.started && rows[i - 1]?.started ? "bench" : ""}"><th scope="row">${esc(p.name)} <small class="muted">${POSITION_NAMES[p.position]}</small></th>${tds(line(p))}</tr>`).join("")}</tbody>
    <tfoot><tr><th scope="row">Team</th>${tds(tot)}</tr></tfoot></table></div>${sat ? `<p class="small muted">${sat} did not play.</p>` : ""}</section>`;
}
function gameInjuriesHtml() {
  if (!G.r.injuries.length) return "";
  const out = i => (i.severity === "knock" ? "only a knock" : i.severity === "season" ? "out for the season" : i.days > 10 ? `out about ${Math.round(i.days / 7)} weeks` : `out ${plural(i.days, "day")}`);
  return `<section class="card"><div class="card-h"><h2>Injuries in this game</h2></div>${G.r.injuries.map(i =>
    `<p><b>${esc(i.name)}</b>, ${esc(gameTeam(i.teamId).school)}: ${esc(i.kind)}, ${out(i)} <span class="muted small">(${periodName(i.period - 1)}, ${clockStr(i.clock)})</span></p>`).join("")}</section>`;
}
const COMPARE = [
  ["Possessions", u => u.possessions], ["Points per possession", u => (u.score / u.possessions).toFixed(2)],
  ["Effective field goal %", u => pct1((u.totals.fgm + 0.5 * u.totals.tpm) / u.totals.fga)], ["Turnover rate", u => pct1(u.totals.tov / u.possessions)],
  ["Offensive rebound rate", (u, o) => pct1(u.totals.orb / (u.totals.orb + o.totals.drb))], ["Free throws per shot", u => (u.totals.fta / u.totals.fga).toFixed(2)],
];
function compareHtml() {
  const { r, m } = G, name = side => esc(gameTeam(m[side]).school);
  return `<section class="card"><div class="card-h"><h2>Team comparison</h2></div><table><thead><tr><td></td><th scope="col">${name("away")}</th><th scope="col">${name("home")}</th></tr></thead><tbody>${
    COMPARE.map(([label, f]) => `<tr><th scope="row">${label}</th><td class="num">${f(r.away, r.home)}</td><td class="num">${f(r.home, r.away)}</td></tr>`).join("")}</tbody></table></section>`;
}
function staffHtml() {
  const col = side => `<div><h3>${esc(gameTeam(G.m[side]).school)}</h3>${STAFF_JOBS.map(j => coachHtml(gameTeam(G.m[side]), j)).join("")}</div>`;
  return fold("staff", "Coaching staffs", `<p class="small muted">Ratings run from 1 to 99, and 50 is average. Ratings marked * don’t do anything yet.</p><div class="grid2 keep">${col("away")}${col("home")}</div>`, "card");
}
function playText(e, names) {
  const who = esc(names.get(e.playerId)), by = e.otherId ? esc(names.get(e.otherId)) : "";
  switch (e.kind) {
    case "made2": return `${who} scores${by ? `, assist ${by}` : ""}`;
    case "made3": return `${who} hits a three${by ? `, assist ${by}` : ""}`;
    case "miss2": return by ? `${who} blocked by ${by}` : `${who} misses`;
    case "miss3": return by ? `${who} three blocked by ${by}` : `${who} misses a three`;
    case "madeFt": return `${who} makes a free throw`;
    case "missFt": return `${who} misses a free throw`;
    case "offReb": return `${who} offensive rebound`;
    case "defReb": return `${who} rebound`;
    case "turnover": return `${who} turnover${by ? `, stolen by ${by}` : ""}`;
    case "foul": return `Foul on ${who}${by ? ` (fouled ${by})` : ""}`;
    case "offFoul": return `Offensive foul on ${who}`;
    case "timeout": return "Timeout";
    case "injury": return `${who} is hurt and leaves the game`;
  }
}
function playsHtml() {
  const { r, m } = G, t = { home: gameTeam(m.home), away: gameTeam(m.away) };
  const names = new Map([...t.home.players, ...t.away.players].map(p => [p.id, p.name]));
  return fold("plays", "Play-by-play", UI.open.plays ? r.home.byPeriod.map((_, i) => `<h3>${periodName(i)}</h3><ol class="feed">${r.events.filter(e => e.period === i + 1).map(e => {
    const made = e.kind.startsWith("made");
    return `<li class="${made ? "made" : ""}"><span class="num muted">${clockStr(e.clock)}</span><span class="num muted">${t[e.side].abbr}</span><span>${playText(e, names)}</span>${made ? `<span class="num">${e.score[1]}–${e.score[0]}</span>` : ""}</li>`;
  }).join("")}</ol>`).join("") : "", "card");
}

/* ---------- the page ---------- */
const gameHtml = () => scoreHtml() + gameInjuriesHtml() + boxHtml("away") + boxHtml("home") + `<div class="grid2">${compareHtml()}<div>${staffHtml()}${playsHtml()}</div></div>`;
const viewExhibition = () => `${shellHead("Exhibition game", `<button class="btn dark" data-a="careers">Careers</button>`)}<main class="wrap gut page">${setupHtml()}${
  UI.notice ? `<p class="notice" role="status">${esc(UI.notice)}</p>` : ""}${G && !G.career ? gameHtml() : ""}</main>`;
function render() {
  // A phone opens a dropdown or the keyboard again when the page gives it back the cursor, so there it's left alone.
  const touch = matchMedia("(pointer:coarse)").matches && /^(SELECT|INPUT)$/.test(document.activeElement?.tagName), at = touch ? null : document.activeElement, keep = at?.id, sel = at?.dataset?.a ? `[data-a="${CSS.escape(at.dataset.a)}"][data-v="${CSS.escape(at.dataset.v ?? "")}"]` : null;
  const old = document.querySelector("nav.tabs")?.scrollLeft, list = document.querySelector(".pick-list")?.scrollTop, place = `${UI.screen}|${UI.page}|${UI.who}`, sides = render.place === place ? [...document.querySelectorAll(".tbl-wrap")].map(w => w.scrollLeft) : []; render.place = place;
  document.getElementById("app").innerHTML = { careers: viewCareers, choose: viewChoose, exhibition: viewExhibition, career: viewCareer }[UI.screen]();
  if (UI.screen === "career" && !LIVE) { linkNames(document.querySelector("main")); linkNames(document.querySelector(".mast h1")); }
  if (!LIVE) sortTables(document.getElementById("app")); document.querySelectorAll(".tbl-wrap").forEach((w, i) => { if (sides[i]) w.scrollLeft = sides[i]; });
  (keep ? document.getElementById(keep) : sel && document.querySelector(sel))?.focus({ preventScroll: true });
  const nav = document.querySelector("nav.tabs");
  if (nav) { nav.scrollLeft = old ?? 0; const cur = nav.querySelector("[aria-current]"); if (cur && (cur.offsetLeft < nav.scrollLeft || cur.offsetLeft + cur.offsetWidth > nav.scrollLeft + nav.clientWidth)) nav.scrollLeft = cur.offsetLeft - 16; }
  const now = document.querySelector(".pick-list");
  if (list && now) now.scrollTop = list;
}
