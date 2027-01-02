"use strict";
/* The career screens: your careers, choosing a program, and every page inside a career. C is the career being played. */
let C = null;
const PAGES = [["home", "Home"], ["inbox", "Inbox"], ["roster", "Roster"], ["lineup", "Lineup"], ["tactics", "Tactics"], ["staff", "Staff"], ["facilities", "Facilities"], ["finances", "Finances"], ["recruiting", "Recruiting"], ["schedule", "Schedule"], ["standings", "Standings"], ["rankings", "Rankings"], ["tournaments", "Tournaments"], ["stats", "Stats"], ["history", "History"]];
const YEARS = ["", "Fr", "So", "Jr", "Sr"];
const seasonLabel = y => `${y}–${String(y + 1).slice(2)}`;
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/* Day 0 is the first Monday of November. */
const dateOf = (c, day) => { const d = new Date(Date.UTC(c.startYear, 10, 1)); d.setUTCDate(1 + (8 - d.getUTCDay()) % 7 + day); return `${DAY_NAMES[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; };
const height = n => `${Math.floor(n / 12)}′${n % 12}″`;
const rate = v => `<b class="rt ${v >= 68 ? "r4" : v >= 56 ? "r3" : v >= 44 ? "r2" : "r1"}">${v}</b>`;
const team = id => C.league.teams.find(t => t.id === id);
const confOf = t => C.league.conferences.find(c => c.id === t.conferenceId);
const rec = (id, conf) => { const r = C.season.records[id]; return conf ? `${r.confWins}-${r.confLosses}` : `${r.wins}-${r.losses}`; };
const fx = (x, d = 1) => (x === null || x === undefined || !Number.isFinite(x) ? "–" : x.toFixed(d));
const px = x => (x === null || x === undefined || !Number.isFinite(x) ? "–" : (100 * x).toFixed(1));
const teamBtn = (t, extra = "") => `<button class="lnk" data-a="team" data-v="${t.id}">${swatch(t)}${esc(t.school)}</button>${extra}`;
const playerBtn = p => `<button class="lnk" data-a="player" data-v="${p.id}">${esc(p.name)}</button>`;
const words = k => { const s = k.replace(/([A-Z])/g, " $1").toLowerCase(); return s[0].toUpperCase() + s.slice(1); };
const RATING_NAMES = { rim: "Finishing", mid: "Mid-range", three: "Three-point", ft: "Free throws", handle: "Ball handling", pass: "Passing", drawFoul: "Drawing fouls", usage: "Share of the offense", threeTendency: "Takes threes",
  perimeterD: "Perimeter defense", interiorD: "Interior defense", steal: "Steals", block: "Blocks", discipline: "Avoids fouls", offReb: "Offensive rebounds", defReb: "Defensive rebounds", stamina: "Stamina", durability: "Durability", leadership: "Leadership", strength: "Strength", athleticism: "Athleticism", speed: "Speed", iq: "Basketball IQ", versatility: "Versatility" };
const SHORT = { rim: "FIN", mid: "MID", three: "3PT", ft: "FT", handle: "HND", pass: "PAS", drawFoul: "DRW", perimeterD: "PER", interiorD: "INT", steal: "STL", block: "BLK", discipline: "DIS", offReb: "ORB", defReb: "DRB", stamina: "STA", durability: "DUR", leadership: "LED", strength: "STR", athleticism: "ATH", speed: "SPD", iq: "IQ", versatility: "VER", usage: "USE", threeTendency: "3TN" };
const RATING_GROUPS = { offense: ["rim", "mid", "three", "ft", "handle", "pass", "drawFoul"], defense: ["perimeterD", "interiorD", "steal", "block", "offReb", "defReb", "discipline"], physical: ["strength", "athleticism", "speed", "versatility", "stamina", "durability"], other: ["iq", "leadership", "usage", "threeTendency"] };
/* Tables: cols are [heading, title, class], rows are arrays of cells. Rows can carry a class through row.cls. */
const tbl = (cols, rows, cls = "") => `<div class="tbl-wrap tall ${cls}" tabindex="0"><table><thead><tr>${cols.map(([h, title, k]) => `<th scope="col" class="${/\bl\b/.test(k ?? "") ? "l" : ""}${/hide-sm/.test(k ?? "") ? " hide-sm" : ""}">${title ? `<abbr title="${esc(title)}">${h}</abbr>` : h}</th>`).join("")}</tr></thead>
  <tbody>${rows.map(r => `<tr class="${r.cls || ""}">${r.map((x, i) => (i ? `<td class="${cols[i][2] ?? "num"}">${x}</td>` : `<th scope="row">${x}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
const seg = (a, list, v, label) => `<div class="seg" role="group" aria-label="${esc(label)}">${list.map(([id, name]) => `<button data-a="${a}" data-v="${id}" aria-pressed="${id === v}">${name}</button>`).join("")}</div>`;
const card = (title, body, side = "") => `<section class="card"><div class="card-h"><h2>${title}</h2>${side}</div>${body}</section>`;

/* ---------- your careers ---------- */
function viewCareers() {
  return `${shellHead("Your careers", "")}<main class="wrap gut page">
    ${UI.notice ? `<p class="notice" role="status">${esc(UI.notice)}</p>` : ""}
    ${SAVES.length ? card("Your careers", SAVES.map(s => `<div class="save">${swatch(s)}<div><b>${esc(s.school)} ${esc(s.nickname)}</b><p class="small muted">Coach ${esc(s.coach)}, ${seasonLabel(s.year)}, ${s.record}${s.done ? ", season over" : ""}</p></div>
      ${UI.confirm === s.id ? `<div class="row"><span class="small">Delete this career for good?</span><button class="btn danger" data-a="delete" data-v="${s.id}">Delete</button><button class="btn" data-a="keep">Keep</button></div>`
      : `<div class="row"><button class="btn primary" data-a="continue" data-v="${s.id}">Continue</button><button class="btn" data-a="askdelete" data-v="${s.id}" aria-label="Delete ${esc(s.school)}">Delete</button></div>`}</div>`).join(""))
      : card("Coach a program", "<p>Pick any of 360 programs and take it through a season, from opening night to the national tournament.</p>")}
    <div class="row"><button class="btn primary" data-a="choose">New career</button><button class="btn" data-a="exhibition">Play an exhibition game</button>
      <label class="btn" for="import">Import a save</label><input type="file" id="import" data-c="import" accept=".json,application/json" class="vh"></div>
    ${DB.db ? "" : '<p class="notice">This browser isn’t letting the game store anything, so careers will be lost when you close the page.</p>'}</main>`;
}
/** Shown on the opening screens, to tell which version this is. Goes up by one with every push to main. */
const BUILD = 58;
const shellHead = (title, side) => `<header class="mast"><div class="wrap gut mast-in"><div class="ident"><img src="icon.svg" alt="" width="40" height="40"><div><h1>The Program</h1><p class="eyebrow">${title} · Build ${BUILD}</p></div></div>${side}</div></header>`;

/* ---------- choosing a program ---------- */
const PROGRAMS = programList(LEAGUE);
const styleWord = (v, lo, mid, hi) => (v <= -0.7 ? lo : v >= 0.7 ? hi : mid);
/* Conferences in three groups by how strong their schools are at the start. The five power conferences are well clear of the rest. */
const CONF_GROUPS = (() => {
  const list = LEAGUE.conferences.map(c => { const l = PROGRAMS.filter(p => p.conference.id === c.id); return { c, v: l.reduce((a, p) => a + p.strength, 0) / l.length }; }).sort((a, b) => b.v - a.v).map(x => x.c);
  return [["power", "Power conferences", list.slice(0, 5)], ["mid", "Mid-majors", list.slice(5, 18)], ["low", "Smaller conferences", list.slice(18)]];
})();
const CONF_GROUP = new Map(CONF_GROUPS.flatMap(([id, , l]) => l.map(c => [c.id, id])));
/** What kind of job it is: [name, what it means, which programs]. */
const JOBS = {
  title: ["Win now", "Top 25 teams", p => p.rank <= 25],
  tourney: ["Tournament hopefuls", "Ranked 26 to 80", p => p.rank > 25 && p.rank <= 80],
  fallen: ["Fallen giants", "Power conference schools near the bottom of their league", p => CONF_GROUP.get(p.conference.id) === "power" && p.confRank > PROGRAMS.filter(x => x.conference.id === p.conference.id).length * 0.7],
  underdog: ["Giant killers", "The best two in a conference outside the power five", p => CONF_GROUP.get(p.conference.id) !== "power" && p.confRank <= 2],
  rebuild: ["From the ground up", "The 60 weakest teams", p => p.rank > PROGRAMS.length - 60],
};
/** Ways to order the list: [name, value, how it's shown]. */
const PROGRAM_SORTS = {
  strength: ["Strongest team", p => p.strength, v => rate(Math.round(v))],
  weakest: ["Weakest team", p => -p.strength, v => rate(Math.round(-v))],
  reputation: ["Best reputation", p => reputation(p.team), v => rate(v)],
  budget: ["Biggest budget", p => (PROGRAM_SORTS.money ??= new Map(BUDGETS().map(x => [x.id, x.budget]))).get(p.team.id), v => `<span class="num">${money(v)}</span>`],
  academics: ["Best academics", p => academicsOf(p.team), v => rate(v)],
  arena: ["Biggest arena", p => p.team.arena.seats, v => `<span class="num">${v.toLocaleString("en-US")}</span>`],
};
function chosenPrograms() {
  const q = UI.find.trim().toLowerCase(), f = UI.choose, value = PROGRAM_SORTS[f.sort][1];
  return PROGRAMS.filter(p => (UI.conf === "all" || p.conference.id === UI.conf || CONF_GROUP.get(p.conference.id) === UI.conf) && (f.state === "all" || p.team.place.state === f.state) && (f.job === "all" || JOBS[f.job][2](p)) && (f.offense === "all" || p.team.packages.offense === f.offense) && (!q || `${p.team.school} ${p.team.nickname}`.toLowerCase().includes(q)))
    .map(p => [p, value(p)]).sort((a, b) => b[1] - a[1]);
}
const pickSelect = (key, name, list) => `<label class="f"><span class="eyebrow">${name}</span><select id="choose-${key}" data-c="choose" data-v="${key}">${opts(list, UI.choose[key])}</select></label>`;
function viewChoose() {
  const list = chosenPrograms(), states = [...new Set(PROGRAMS.map(p => p.team.place.state))].map(s => [s, STATES[s][0]]).sort((a, b) => a[1].localeCompare(b[1]));
  const pick = PROGRAMS.find(p => p.team.id === UI.pick);
  return `${shellHead("Choose your program", '<button class="btn dark" data-a="careers">Back</button>')}<main class="wrap gut page">
    <p>You’ll take over at the start of the season, before the first game.</p>
    <div class="choose ${pick ? "picked" : ""}">
      <section class="card"><div class="grid2 keep"><label class="f"><span class="eyebrow">Conference</span><select id="conf" data-c="conf">${opts([["all", "All conferences"]], UI.conf)}${CONF_GROUPS.map(([id, name, l]) => `<optgroup label="${name}">${opts([[id, `All ${name[0].toLowerCase()}${name.slice(1)}`], ...l.map(c => [c.id, c.name])], UI.conf)}</optgroup>`).join("")}</select></label>
        <label class="f"><span class="eyebrow">Find a school</span><input type="text" id="find" data-i="find" value="${esc(UI.find)}" autocomplete="off"></label>
        ${pickSelect("job", "Kind of job", [["all", "Any"], ...Object.entries(JOBS).map(([id, x]) => [id, x[0]])])}${pickSelect("state", "State", [["all", "Any state"], ...states])}
        ${pickSelect("offense", "Offense", [["all", "Any"], ...OFFENSE_IDS.map(id => [id, OFFENSES[id].name])])}${pickSelect("sort", "Sort by", Object.entries(PROGRAM_SORTS).map(([id, x]) => [id, x[0]]))}</div>
        <div id="program-list">${programRows(list)}</div></section>
      ${pick ? programHtml(pick) : '<section class="card"><p class="muted">Pick a program to see its roster, staff and style before you decide.</p><button class="btn" data-a="surprise">Surprise me</button></section>'}
    </div></main>`;
}
function programRows(list) {
  const filtered = UI.conf !== "all" || UI.find.trim() || ["state", "job", "offense"].some(k => UI.choose[k] !== "all"), show = PROGRAM_SORTS[UI.choose.sort][2];
  return `<p class="small muted">${plural(list.length, "program")}.${UI.choose.job !== "all" ? ` ${JOBS[UI.choose.job][1]}.` : ""}${filtered ? ' <button class="lnk" data-a="clearchoose">Clear filters</button>' : ""}</p><div class="pick-list">${list.map(([p, v]) =>
    `<button class="pick" data-a="pick" data-v="${p.team.id}" aria-pressed="${p.team.id === UI.pick}"><span class="num muted">${p.rank}</span><span>${swatch(p.team)}<b>${esc(p.team.school)}</b> <span class="small muted">${esc(p.conference.name)}</span></span>${show(v)}</button>`).join("") || '<p class="muted">No school matches.</p>'}</div>`;
}
function programHtml(p) {
  const t = p.team, best = rankPackages(t), st = t.style, peers = PROGRAMS.filter(x => x.conference.id === p.conference.id);
  const confRank = [...LEAGUE.conferences].map(c => { const l = PROGRAMS.filter(x => x.conference.id === c.id); return [c.id, l.reduce((a, x) => a + x.strength, 0) / l.length]; }).sort((a, b) => b[1] - a[1]).findIndex(x => x[0] === p.conference.id) + 1;
  return `<section class="card" id="program" style="--club:${t.color}"><div class="card-h"><div><h2>${swatch(t)}${esc(t.school)}</h2><p class="muted">${esc(t.nickname)}, ${esc(p.conference.name)} conference, ${STATES[t.place.state][0]}</p></div></div>
    <dl class="facts"><div><dt>Team rating</dt><dd>${rate(Math.round(p.strength))}</dd></div><div><dt>National rank</dt><dd>${p.rank} <small class="muted">of ${PROGRAMS.length}</small></dd></div>
      <div><dt>In conference</dt><dd>${p.confRank} <small class="muted">of ${peers.length}</small></dd></div><div><dt>Reputation</dt><dd>${rate(reputation(t))}</dd></div><div><dt>Academics</dt><dd>${rate(academicsOf(t))}</dd></div><div><dt>Conference strength</dt><dd>${confRank} <small class="muted">of ${LEAGUE.conferences.length}</small></dd></div></dl>
    <form class="row end" data-f="start"><label class="f grow"><span class="eyebrow">Your name</span><input type="text" id="coach" data-i="coach" maxlength="30" value="${esc(UI.coach)}" autocomplete="name"></label><button class="btn primary" type="submit">Coach ${esc(t.school)}</button></form>
    <h3>Style of play</h3>
    <p>${OFFENSES[t.packages.offense].name} offense: ${OFFENSES[t.packages.offense].idea.toLowerCase()}.<br>${DEFENSES[t.packages.defense].name} defense: ${DEFENSES[t.packages.defense].idea.toLowerCase()}.</p>
    <p class="small muted">${styleWord(st.pace, "Slow pace", "Average pace", "Fast pace")}, ${styleWord(st.threes, "few threes", "a normal share of threes", "many threes")}, ${styleWord(st.crashBoards, "gets back instead of crashing the boards", "balanced on the boards", "crashes the boards")}, ${styleWord(st.pressure, "soft pressure", "normal pressure", "heavy pressure")}. The roster best suits ${OFFENSES[best.offense[0]].name} and ${DEFENSES[best.defense[0]].name}.</p>
    <h3>Facilities</h3>${arenaFacts(t.arena, t.arena.support)}${roomFacts(t)}
    <h3>Rivals</h3><p>${Object.keys(RIVALS_AT_START()).filter(k => k.split("|").includes(t.id)).map(k => esc(LEAGUE.teams.find(x => x.id === k.split("|").find(y => y !== t.id)).school)).join(", ") || "None yet"}</p>
    <h3>Roster</h3>${ratingsTable(t, UI.group)}
    <h3>Staff</h3><div class="grid2">${STAFF_JOBS.map(j => coachHtml(t, j)).join("")}</div>
    <h3>Money</h3>${programMoney(t)}
    </section>`;
}
const RIVALS_AT_START = () => (RIVALS_AT_START.list ??= naturalRivals(LEAGUE));
/** Every program's ordinary budget, biggest first. Worked out once. */
const BUDGETS = () => (BUDGETS.list ??= LEAGUE.teams.map(t => ({ id: t.id, ...usualYear(LEAGUE, t) })).sort((a, b) => b.budget - a.budget));
function programMoney(t) {
  const list = BUDGETS(), i = list.findIndex(x => x.id === t.id), x = list[i], b = startBoosters(LEAGUE, t);
  return `<dl class="facts"><div><dt>Yearly budget</dt><dd>${money(x.budget)} <small class="muted">${ordinal(i + 1)} in the country</small></dd></div><div><dt>Player NIL deals</dt><dd>${money(x.nil)}</dd></div><div><dt>Boosters</dt><dd>${b.length}${b.some(y => y.rich) ? ' <small class="muted">one of them very rich</small>' : ""}</dd></div></dl><p class="small muted">${x.support > 0 ? `Tickets, TV and the rest don’t cover it, so the school adds about ${money(x.support)} a year.` : `The program earns more than it spends, and about ${money(-x.support)} a year goes to the school’s other sports.`}</p>`;
}
const coachHtml = (t, job) => { const c = t.staff[job]; return `<div class="coach"><p class="eyebrow">${STAFF_LABELS[job]}</p><p><b>${esc(c.name)}</b> <span class="small muted">${plural(c.experience, "year")}, $${Math.round(c.salary / 1000)}k</span></p><dl>${
  STAFF_RATINGS[job].map(k => `<div><dt>${words(k)}${ACTIVE_STAFF_RATINGS.has(`${job}.${k}`) ? "" : "*"}</dt><dd>${rate(c.ratings[k])}</dd></div>`).join("")}</dl></div>`; };
function ratingsTable(t, group) {
  const keys = RATING_GROUPS[group], list = [...t.players].sort((a, b) => b.overall - a.overall);
  return `${seg("group", [["offense", "Offense"], ["defense", "Defense"], ["physical", "Physical"], ["other", "Other"]], group, "Ratings to show")}
    ${tbl([["Player"], ["POS", "", ""], ["Archetype", "", "l nw"], ["YR", "Year", ""], ["HT", "Height", "num"], ["OVR", "Overall"], ["POT", "What scouts think he can reach", "num nw"], ["Stars", "How he was rated out of high school", "nw"], ...keys.map(k => [SHORT[k], RATING_NAMES[k]])],
      list.map(p => [C ? playerBtn(p) : esc(p.name), POSITION_NAMES[p.position], ARCHETYPES[p.archetype].name, yearHtml(p), height(p.heightInches), rate(p.overall), potentialHtml(p, C ? undefined : t), starsHtml(p.stars), ...keys.map(k => rate(p.ratings[k]))]))}`;
}

/* ---------- inside a career ---------- */
function rankMap() {  // worked out once per day: it reads every game
  const key = `${C.id}|${C.startYear}|${C.season.games.length}`;
  if (rankMap.key !== key) { rankMap.key = key; rankMap.list = rankings(C); rankMap.at = new Map(rankMap.list.map((x, i) => [x.id, i + 1])); }
  return rankMap;
}
const ranked = id => { const n = rankMap().at.get(id); return n <= 25 ? `<span class="rank">${n}</span> ` : ""; };
const simAct = id => (id === "coach" ? 'data-a="coach"' : `data-a="sim" data-v="${id}"`);
function viewCareer() {
  if (UI.page === "live") return viewLive();
  const t = careerTeam(C), s = C.season, conf = confOf(t), place = conferenceStandings(conf, s).indexOf(t.id) + 1, opt = simOptions(C);
  const phase = { nonconference: "Non-conference", conference: nextGame(C) ? "Conference play" : "Regular season over", conferenceTournament: "Conference tournament", national: "Tournament time", over: "Season over" }[phaseOf(C)];
  return `<header class="mast" style="--club:${t.color}"><div class="wrap gut"><div class="mast-in"><div class="ident"><span class="disc" style="background:${t.color}">${esc(t.abbr.slice(0, 2))}</span><div><p class="eyebrow">${seasonLabel(C.startYear)}, ${phase}${s.done ? "" : `, ${dateOf(C, s.day)}`}</p><h1>${esc(t.school)}</h1></div></div>
      <div class="mast-r"><dl class="kpis"><div><dt>Record</dt><dd>${rec(t.id)}</dd></div><div><dt>Conference</dt><dd>${rec(t.id, true)}${rec(t.id, true) === "0-0" ? "" : `, ${ordinal(place)}`}</dd></div><div><dt>National rank</dt><dd>${rankMap().at.get(t.id)}</dd></div></dl>
      ${s.done ? springButton() : `<div class="playbox"><div class="playbtn"><button ${simAct(opt[0][0])}>${opt[0][1]}</button><button data-a="menu" aria-expanded="${UI.menu}" aria-label="More ways to sim">▾</button></div>
        ${UI.menu ? `<div class="playmenu">${opt.slice(1).map(([id, l, d]) => `<button ${simAct(id)}><b>${l}</b><small>${d}</small></button>`).join("")}<label><input type="checkbox" id="stopinj" data-c="stopinj" ${C.stopForInjuries ? "checked" : ""}> Stop if a regular is hurt for 8 days or more</label></div>` : ""}</div>`}</div></div>
      <nav class="tabs" aria-label="Sections">${(s.done ? [["home", "Home"], ["spring", "Spring"], ...PAGES.slice(1)] : PAGES).map(([k, l]) => `<button data-a="go" data-v="${k}" ${UI.page === k ? 'aria-current="page"' : ""}>${l}${k === "inbox" && unread() ? `<span class="count">${unread()}</span>` : ""}</button>`).join("")}<button data-a="go" data-v="saves" ${UI.page === "saves" ? 'aria-current="page"' : ""}>Saves</button></nav></div></header>
    <main class="wrap gut page">${UI.notice ? `<p class="notice" role="status">${esc(UI.notice)}</p>` : ""}${VIEWS[UI.page]()}</main>`;
}
/* One game as a line from your side: result and link to the box score, or date and opponent. */
function gameRow(g, id = C.teamId) {
  const home = g.home === id, opp = team(home ? g.away : g.home), done = g.homeScore !== undefined, us = home ? g.homeScore : g.awayScore, them = home ? g.awayScore : g.homeScore;
  const where = home || g.neutral ? "vs" : "at", tag = g.round ? `${cupName(C, g.cup ?? g.event)}, ${g.round}` : g.kind === "conference" ? "Conference" : g.neutral ? "Neutral floor" : "", rival = id === C.teamId ? rivalChip(opp.id) : "";
  return [`<span class="nw">${dateOf(C, g.day)}</span>`, `${where}&nbsp;${ranked(opp.id)}${teamBtn(opp)}${rival}`, done ? `<button class="lnk nw" data-a="box" data-v="${g.id}"><b class="${us > them ? "good" : "bad"}">${us > them ? "W" : "L"}</b> ${us}–${them}${g.overtimes ? " OT" : ""}</button>` : `<span class="muted">${rec(opp.id)}</span>`, tag];
}
/* Hot and cold, worked out once per game played. */
function formHtml(p) {
  const key = `${C.id}|${C.startYear}|${myGames(C).length}`; if (formHtml.key !== key) { formHtml.key = key; formHtml.map = recentForm(C); }
  const f = formHtml.map.get(p.id); return !f ? '<span class="muted">–</span>' : f.change >= 4 ? '<span class="good">▲ Hot</span>' : f.change <= -4 ? '<span class="bad">▼ Cold</span>' : '<span class="muted">Steady</span>';
}
const rivalChip = id => { const w = rivalWord(heatOf(C.league, C.teamId, id)); return w ? ` <span class="chip">${w === "Rivals" ? "Rival" : `${w} rival`}</span>` : ""; };
/* Rivals of one school, with the series since you took over. */
function rivalsTable(id) {
  const l = rivalsOf(C.league, id); if (!l.length) return "<p>No real rivals right now.</p>";
  return tbl([["School"], ["", "", "l small"], ["Heat", "How heated it is, out of 100"], ["Series", "Since your career began", "num nw"]], l.map(r => [teamBtn(team(r.id)), rivalWord(r.heat) === "Rivals" ? "Rivalry" : rivalWord(r.heat), Math.round(r.heat), `${r.won}–${r.lost}`]));
}
const confName = id => C.league.conferences.find(x => x.id === id)?.name ?? "";
/* Only while the conferences are talking: how you'd fit elsewhere, and what you want. */
function movesCard() {
  if (!movesComing(C) || !C.moves) return "";
  const t = careerTeam(C), here = confOutlook(C, t.conferenceId), list = confOptions(C), over = C.moves.settled;
  const row = x => { const r = [esc(confName(x.id)), rate(clamp(Math.round(50 + GROWTH.reputation * x.level), 1, 99)), money(x.tv), Math.round(x.miles).toLocaleString("en-US"), x.kind === "here" ? (x.wants ? "Happy to have you" : '<b class="bad">Losing patience</b>') : x.wants ? '<b class="good">Would take you</b>' : '<span class="muted">Not yet</span>']; if (x.kind === "here") r.cls = "me"; return r; };
  return card("The conferences are talking", `<p class="small muted">Schools move next summer. Conferences look at your reputation against theirs, and how far away you are. Any that would still take you when the season ends will invite you, up to three.</p>${tbl([["Conference"], ["Strength", "Average reputation of its schools"], ["TV money", "A year, with you in it"], ["Trip", "Average miles to the other schools"], ["Today", "", "l small"]], [here, ...list].map(row))}
    ${over ? "<p>It’s decided. Any invitation is in your inbox.</p>" : `<label class="f"><span class="eyebrow">What you want</span><select id="movewish" data-c="movewish">${opts([["up", "Listen to offers from better conferences"], ["stay", "Tell everyone you’re staying"]], C.moves.wish)}</select></label>`}`);
}
const hotRivalries = () => card("Hottest rivalries in the country", tbl([["Schools"], ["", "", "l small"], ["Heat", "How heated it is, out of 100"]], Object.entries(C.league.rivalries).sort((a, b) => b[1].heat - a[1].heat).slice(0, 10).map(([k, r]) => { const [a, b] = k.split("|").map(team); return [`${teamBtn(a)} and ${teamBtn(b)}`, rivalWord(r.heat), Math.round(r.heat)]; })));
const GAME_COLS = [["Date"], ["Opponent", "", "l"], ["Result", "", "num"], ["", "", "small muted"]];

const VIEWS = {
  past() { return pastView(); },
  home() {
    const fresh = C.news.filter(n => n.day >= C.season.day - 7).length;
    return `${seg("homeview", [["today", "Today"], ["team", "Team"], ["news", `News${fresh ? ` (${fresh})` : ""}`], ["job", "Your job"]], UI.homeView, "Part of the home page")}${HOME_VIEWS[UI.homeView]()}`;
  },
  inbox() {
    return card("Inbox", C.inbox.length ? C.inbox.map(m => { const open = UI.message === m.id;
      return `<div class="msg ${m.read ? "" : "new"}"><button data-a="message" data-v="${m.id}" aria-expanded="${open}"><b>${esc(m.title)}</b><span class="small muted">${seasonLabel(m.year)}${m.kind === "summer" ? "" : `, ${messageDate(m)}`}</span></button>${open ? MESSAGES[m.kind](m) : ""}</div>`; }).join("") : "<p>Nothing yet. Reports on your players arrive here during the season and after each summer.</p>");
  },
  spring() {
    const sp = C.spring, t = careerTeam(C); if (!sp) return card("Spring", "<p>Nothing to decide until the season is over.</p>");
    if (sp.stage === "done") return `${card("Spring moves", MESSAGES.spring(sp.report))}${card("Travel ball season", `<p>Next year’s recruits are playing in July tournaments. Scout them before the season starts.</p><button class="btn" data-a="openrec" data-v="scouting">See the tournaments</button>`)}${outlookCard()}`;
    if (sp.stage === "portal") return `${card("The portal is open", `<p>Week ${sp.week + 1} of ${SPRING.weeks.length}. ${C.recruiting.staff ? "Your staff is handling it." : "Offer spots to transfers, then go to the next week."}</p><button class="btn" data-a="openrec" data-v="portal">See the transfers</button>`)}${outlookCard()}`;
    const going = sp.list.filter(x => x.choice !== "stay" || x.pitch), stay = sp.list.filter(x => x.choice === "stay" && !x.pitch), by = id => t.players.find(p => p.id === id);
    const row = x => { const p = by(x.id), kind = x.why === "draft" || x.why === "plan" ? "draft" : "transfer";
      const facts = `${yearHtml(p)}, ${starsHtml(p.stars)} ${rate(p.overall)} <span class="muted">Happiness</span> ${rate(x.happy)} <span class="muted">Cares about:</span> ${caresName(p).toLowerCase()}`;
      const end = x.worked ? `<p class="good"><b>He’s staying.</b>${x.pitch === "nil" ? ` It cost ${money(x.price)}.` : x.pitch === "minutes" || x.pitch === "role" ? " He’ll hold you to that promise next season." : ""}</p>` : x.pitch ? `<p class="bad"><b>${x.pitch === "go" ? "You wished him well." : "He’s made up his mind."}</b></p>`
        : `<div class="row">${PITCHES[kind].map(([id, l]) => { const poor = id === "nil" && x.price > nilLeft(C); return `<button class="btn sm" data-a="pitch" data-v="${x.id}:${id}" ${poor ? "disabled" : ""}>${l}${id === "nil" ? `, ${money(x.price)}` : ""}</button>`; }).join("")}</div>`;
      return `<div class="hurt"><p>${playerBtn(p)} ${POSITION_NAMES[p.position]} <span class="small">${facts}</span></p><p class="small"><b>${kind === "draft" ? "Leaning toward the draft" : "Leaning toward the transfer portal"}.</b> ${WHY[x.why]}.${x.projection && (kind === "draft" || x.projection <= 60) ? ` Projected around pick ${x.projection}.` : ""}${kind === "transfer" && p.transfers ? " He’d have to sit out a season." : ""}</p>${end}</div>`; };
    if (C.job.fired) return jobOffersCard();
    return `${jobOffersCard()}${card("Spring decisions", `<p class="small muted">You get one talk with each player who’s thinking of leaving. Then the portal opens, and you can sign transfers.</p>${going.map(row).join("") || "<p>Nobody is thinking of leaving.</p>"}`, `<span class="small">NIL left: <b class="${nilLeft(C) < 0 ? "bad" : ""}">${signed(nilLeft(C))}</b></span>`)}
      ${card("NIL for next season", nilPlanHtml(), '<button class="lnk small" data-a="openmoney" data-v="nil">All deals</button>')}
      ${stay.length ? card("Coming back", `<p>${stay.map(x => `${playerBtn(by(x.id))} <span class="small muted">${POSITION_NAMES[by(x.id).position]}</span> ${rate(by(x.id).overall)}`).join(", ")}</p>`) : ""}${outlookCard()}`;
  },
  roster() {
    const t = careerTeam(C), hurt = new Map(hurtList(C).map(h => [h.player.id, h]));
    const list = [...t.players].sort((a, b) => b.overall - a.overall);
    const stats = UI.rosterView === "stats" || UI.rosterView === "advanced";
    return card("Roster", `${seg("rview", [["stats", "Stats"], ["advanced", "Advanced"], ["ratings", "Ratings"], ["growth", "Growth"], ["happy", "Happiness"], ["school", "Classroom"]], UI.rosterView, "What to show")}
      ${stats ? tbl([["Player"], ["POS", "", ""], ["OVR", "Overall"], ...STAT_COLS[UI.rosterView].map(([h, n]) => [h, n])], list.map(p => { const x = playerStats(C.season, p, t.id);
        return [`${playerBtn(p)}${hurt.has(p.id) ? ` <span class="chip ${hurt.get(p.id).plays ? "" : "out"}">${hurt.get(p.id).plays ? "Hurt" : "Out"}</span>` : ""}`, POSITION_NAMES[p.position], rate(p.overall), ...STAT_COLS[UI.rosterView].map(([, , f]) => (x ? f(x) : "–"))]; }))
      : UI.rosterView === "growth" ? growthTable(t) : UI.rosterView === "happy" ? happyTable(t) : UI.rosterView === "school" ? classTable(t) : ratingsTable(t, UI.group)}`, `<span class="small muted">Tap a player for everything about him</span>`);
  },
  lineup() {
    const t = careerTeam(C), avail = availablePlayers(C), ids = new Set(avail.map(p => p.id)), starters = C.orders.starters;
    const five = starters.map(id => t.players.find(p => p.id === id)).filter(Boolean), auto = pickFive(avail, LINEUP_PRESETS[0][3], C.packages);
    const pins = five.length === 5 ? C.orders.spots : undefined, shown = five.length === 5 ? lineUp(five, pins) : auto;
    const spotRow = (pos) => { const p = shown[pos - 1], c = comfortAt(p, pos), list = [...avail].sort((a, b) => playsLike(b, pos) - playsLike(a, pos)); if (!list.includes(p)) list.unshift(p);
      return [POSITION_NAMES[pos], `<select class="slim wide" data-c="spot" data-v="${pos}" id="sp-${pos}" aria-label="${POSITION_NAMES[pos]}">${opts(list.map(x => [x.id, `${x.name}, ${playsLike(x, pos)}${x.position === pos ? "" : ` (${POSITION_NAMES[x.position]})`}, ${YEARS[x.year]}${(v => (v ? `, could be ${v.low === v.high ? v.low : `${v.low}–${v.high}`}` : ""))(potentialOf(C, x))}`]), p.id)}</select>${yearLine(p)}`, rate(playsLike(p, pos)), rate(c), yearHtml(p), potentialHtml(p), p.position === pos ? "" : `<span class="hide-sm">${POSITION_NAMES[p.position]} by nature, ${p.overall} there</span>`]; };
    const cells = f5 => [avgOf(f5, p => p.overall), avgOf(f5, p => p.ratings.three), avgOf(f5, p => (p.ratings.perimeterD + p.ratings.interiorD) / 2), avgOf(f5, p => (p.ratings.offReb + p.ratings.defReb) / 2), avgOf(f5, p => 0.6 * p.ratings.handle + 0.4 * p.ratings.pass)].map(v => rate(Math.round(v)));
    const row = (name, title, f5, btn) => [`<abbr title="${esc(title)}">${name}</abbr>`, f5.map(p => esc(p.name.split(" ").slice(1).join(" "))).join(", "), ...cells(f5), fx(avgOf(f5, p => p.heightInches) / 12, 2).replace(/\.(\d+)/, (_, d) => `′${Math.round(+`0.${d}` * 12)}″`), fx(10 * schemeFit(f5, C.packages), 1).replace("-", "−"), btn];
    const context = lineupContext(C);
    const rows = LINEUP_PRESETS.map(([id, name, what, f]) => { const f5 = pickFive(avail, f, context); return f5 && row(name, what, f5, `<button class="btn sm" data-a="preset" data-v="${id}">Use</button>`); }).filter(Boolean);
    if (five.length === 5) { const mineRow = row("Your starters", "The five you picked", five, ""); mineRow.cls = "me"; rows.unshift(mineRow); }
    const times = [[-2, "Don’t play"], [-1, "Less"], [0, "Normal"], [1, "More"], [2, "Max"]];
    const learning = Object.entries(C.learning).map(([id, pos]) => [t.players.find(p => p.id === id), pos]).filter(x => x[0]);
    return `${shown ? card("Who plays where", `${tbl([["", "", ""], ["Starter", "", "l"], ["Plays like", "His rating at this position"], ["Comfort", "How at home he is there, out of 99"], ["YR", "Year in school", "nw hide-sm"], ["POT", "What your scouts think he can reach", "num nw hide-sm"], ["", "", "l small muted"]], [1, 2, 3, 4, 5].map(spotRow))}<p class="small muted">${five.length === 5 ? "Your starters." : "The staff’s five. Change anyone to make it yours."} Anybody can play anywhere, but being out of position costs him on everything he does. Time there and practice make him more comfortable.</p>${learning.length ? `<p class="small">Learning a new position: ${learning.map(([p, pos]) => `${playerBtn(p)} at ${POSITION_NAMES[pos]} (comfort ${comfortAt(p, pos)})`).join(", ")}.</p>` : '<p class="small">Nobody is learning a new position. Open a player’s page to start him on one.</p>'}`) : ""}${card("Starters and playing time", `<p class="small muted">${five.length === 5 ? "Your starters start every game they can play. After tip-off the staff subs by fatigue, fouls and the playing time you set." : `${five.length ? `Pick ${5 - five.length} more.` : "The staff is picking the starters by overall rating. Check five players to choose your own."} ${auto ? `Staff’s five: ${auto.map(p => esc(p.name)).join(", ")}.` : ""}`}</p>
      ${tbl([["Player"], ["Start", "", ""], ["Playing time", "", ""], ["POS", "", ""], ["OVR", "Overall"], ["POT", "What your scouts think he can reach", "num nw hide-sm"], ["YR", "Year in school", "nw hide-sm"], ["Archetype", "", "l nw"], ["Form", "His last five games against his season", "nw"], ["MIN", "Minutes a game"], ["PTS", "Points a game"]], [...t.players].sort((a, b) => a.position - b.position || b.overall - a.overall).map(p => { const x = playerStats(C.season, p, t.id);
        return [`${playerBtn(p)}${ids.has(p.id) ? "" : ` ${outChip(p)}`}${yearLine(p)}`, `<input type="checkbox" data-c="starter" data-v="${p.id}" id="st-${p.id}" aria-label="Start ${esc(p.name)}" ${starters.includes(p.id) ? "checked" : ""}>`,
          `<select class="slim" data-c="time" data-v="${p.id}" id="tm-${p.id}" aria-label="Playing time for ${esc(p.name)}">${opts(times, C.orders.time[p.id] ?? 0)}</select>`, POSITION_NAMES[p.position], rate(p.overall), potentialHtml(p), yearHtml(p), ARCHETYPES[p.archetype].name, formHtml(p), x ? fx(x.min) : "–", x ? fx(x.pts) : "–"]; }))}<p class="small muted">Form compares his last five games with his season. Streaks come and go, so his ratings still say most about what he’ll do next.</p>
      <div class="row"><button class="btn" data-a="autolineup">Let the staff decide</button></div>`)}
      ${(five.length === 5 ? five : auto) ? card("Lineup chemistry", `<p class="small muted">How ${five.length === 5 ? "your starters" : "the staff’s five"} go together and suit the style you run. This is about the type of player, not how good he is. Fit: <b>${fx(10 * schemeFit(five.length === 5 ? five : auto, C.packages, pins), 1).replace("-", "−")}</b> (above 0 is better than average)</p>${chemistryHtml(fiveSkills(five.length === 5 ? five : auto, pins), C.packages)}<div class="row" style="margin-top:10px"><button class="btn sm" data-a="go" data-v="tactics">How each style works</button></div>`) : ""}
      ${card("Compare lineups", `<p class="small muted">The best five for each job among players who can go, by average rating. Fit is how well a five go together and suit your offense and defense; above 0 is better than your average group.</p>${tbl([["Lineup"], ["Players", "", "l small"], ["OVR", "Overall"], ["3PT", "Three-point"], ["DEF", "Defense"], ["REB", "Rebounding"], ["HND", "Ball security"], ["HT", "Average height"], ["FIT", "Scheme fit"], ["", "", ""]], rows)}`)}`;
  },
  tactics() {
    const t = careerTeam(C), best = rankPackages(t), next = nextGame(C), o = C.orders, opp = next && team(next.home === t.id ? next.away : next.home);
    const pack = (kind, ids, all) => `<label class="f"><span class="eyebrow">${kind === "offense" ? "Offense" : "Defense"}</span><select id="my-${kind}" data-c="package" data-v="${kind}">${opts(ids.map(id => [id, `${all[id].name}${best[kind][0] === id ? " (best fit)" : ""}, knows it ${Math.round(knows(t, kind, id, knownNow(C, t)))}`]), C.packages[kind])}</select><span class="small muted">${all[C.packages[kind]].idea}.</span>${knownLine(t, kind, C.packages[kind])}</label>`;
    const fits = (kind, ids, all, f) => tbl([[kind === "offense" ? "Offense" : "Defense"], ["Fit", "How your starters suit it"], ["Knows", "How well your team knows it, out of 100"], ["Made for", "", "l small"], ["Energy", "How fast it tires your players", "small"], ["Good against", "", "l small"], ["Struggles against", "", "l small"]], [...ids].sort((a, b) => best[kind].indexOf(a) - best[kind].indexOf(b)).map(id => {
      const r = [all[id].name, fx(10 * f(id), 1).replace("-", "−"), Math.round(knows(t, kind, id, knownNow(C, t))), all[id].suits.map(a => ARCHETYPES[a].name).join(", "), energyWord(all[id].energy), ...(kind === "offense" ? [all[id].goodAgainst.map(d => DEFENSES[d].name).join(", "), all[id].badAgainst.map(d => DEFENSES[d].name).join(", ")]
        : [OFFENSE_IDS.filter(x => matchup(x, id) < 0).map(x => OFFENSES[x].name).join(", ") || "–", OFFENSE_IDS.filter(x => matchup(x, id) > 0).map(x => OFFENSES[x].name).join(", ")])];
      if (C.packages[kind] === id) r.cls = "me"; return r; }));
    const fits5 = packageFits(startingSkills(t.players)), match = nextMatchup(), staffs = o.auto ? staffDials() : null, at = k => (staffs ? staffs[k] : k === "stars" ? o.stars : o.style[k]), one = (d, a) => dial(d, Math.round(at(d[0])) || 0, a, match ? dialHint(d, at(d[0]), match.us, match.them, o.auto) : "");
    return `${card("Packages", `<div class="grid2">${pack("offense", OFFENSE_IDS, OFFENSES)}${pack("defense", DEFENSE_IDS, DEFENSES)}</div>${opp ? matchupText(t, C.packages, opp, opp.packages) : ""}<p class="small muted">A team plays a style better the more it knows it. It learns in games, slowly forgets what it stops running, and loses some every summer with the players who leave.</p>`)}
      ${card("Settings", `<p class="small muted">What each setting is worth depends on the types of players on both teams. ${opp ? `The advice is for your next game, against ${esc(opp.school)}.` : ""}</p>${seg("autodials", [["1", "Staff adjusts each game"], ["", "I set them"]], o.auto ? "1" : "", "Who sets the sliders")}${o.auto ? `<p class="small muted" style="margin-bottom:12px">Your staff sets the first five for each opponent, without going to extremes. Move one and you’re in charge of them.</p>` : ""}<div class="dials">${STYLE_DIALS.map(d => one(d, "style")).join("")}${ORDER_DIALS.map(d => (d[0] === "stars" ? one(d, "order") : dial(d, o[d[0]], "order"))).join("")}
        <div class="dial"><div><b>Up three in the last seconds</b><p class="small muted">Fouling gives up two free throws to take away the tying three.</p></div>${seg("foul3", [["", "Staff decides"], ["1", "Foul"], ["0", "Defend"]], o.foulUpThree === null ? "" : String(o.foulUpThree), "Up three late")}</div></div>`)}
      ${styleGuideHtml(t)}
      ${archetypeGuideHtml(t)}
      <div class="grid2">${card("How offenses fit", fits("offense", OFFENSE_IDS, OFFENSES, fits5.offense))}${card("How defenses fit", fits("defense", DEFENSE_IDS, DEFENSES, fits5.defense))}</div>`;
  },
  schedule() {
    const s = C.season, list = [...myGames(C), ...s.fixtures.filter(f => mine(C, f))], plan = canPlan(C), e = (s.events ?? []).find(x => x.teams.includes(C.teamId));
    return `${plan ? seg("schedview", [["games", "Your games"], ["plan", "Choose opponents"]], UI.schedView, "Part of the schedule") : ""}${plan && UI.schedView === "plan" ? planHtml() : `${card("Schedule", tbl(GAME_COLS, list.map(g => gameRow(g))), `<span class="small muted">${rec(C.teamId)}, ${rec(C.teamId, true)} in conference</span>`)}${e ? card(esc(e.name), eventHtml(e)) : ""}`}`;
  },
  standings() {
    const id = UI.standConf || careerTeam(C).conferenceId, c = C.league.conferences.find(x => x.id === id);
    return card(esc(c.name), `${standingsTable(c)}`, `<label class="f"><span class="vh">Conference</span><select id="standconf" data-c="standconf">${opts(C.league.conferences.map(x => [x.id, x.name]), id)}</select></label>`) + movesCard() + hotRivalries();
  },
  rankings() {
    const { list, at } = rankMap(), n = UI.more.rank ? 360 : 25, full = UI.sorts.rank ? list.map((x, i) => [x, i + 1]) : null, by = { "#": x => x[1], Team: x => team(x[0].id).school.toLowerCase(), Record: x => textValue(rec(x[0].id)), "Conf.": x => textValue(rec(x[0].id, true)), Margin: x => x[0].net };
    const rows = full ? sortList("rank", full, by).slice(0, n).map(([x, i]) => rankRow(x, i)) : list.slice(0, n).map((x, i) => rankRow(x, i + 1));
    if (!full && !UI.more.rank && at.get(C.teamId) > n) rows.push(rankRow(list[at.get(C.teamId) - 1], at.get(C.teamId)));
    return card("National rankings", `<p class="small muted">Margin is points per 100 possessions better than an average team, adjusted for opponents. Early in the season it leans on the rosters.</p>${tbl([["#"], ["Team", "", "l"], ["Record"], ["Conf."], ["Margin"]], rows, "k-rank sorted")}<button class="btn" data-a="more" data-v="rank">${UI.more.rank ? "Show the top 25" : "Show all 360"}</button>`) + surpriseCards();
  },
  tournaments() {
    const cups = C.season.cups, ids = Object.keys(cups);
    if (!ids.length) return earlyCard() + card("Tournaments", "<p>Conference tournaments start once the regular season ends. Then 68 teams make the national tournament, and the next 32 split into the Founders and Pioneer tournaments.</p>");
    const order = ["national", "founders", "pioneer"].filter(x => cups[x]), mineFirst = careerTeam(C).conferenceId;
    const all = [...order, mineFirst, ...C.league.conferences.map(c => c.id).filter(x => x !== mineFirst)], cup = cups[UI.cup] ?? cups[myCup(C)?.id] ?? cups[all[0]];
    return card(esc(cup.name), `${cup.champion ? `<p class="champ">${swatch(team(cup.champion))}<b>${esc(team(cup.champion).school)}</b> are the champions</p>` : ""}
      ${cup.id === "national" ? seg("region", [["0", "Region A"], ["1", "Region B"], ["2", "Region C"], ["3", "Region D"], ["final", "Final rounds"], ["playin", "Play-in"]], UI.region, "Part of the bracket") : ""}${bracketHtml(cup)}`,
      `<label class="f"><span class="vh">Tournament</span><select id="cup" data-c="cup">${opts(all.map(x => [x, cups[x].name]), cup.id)}</select></label>`) + earlyCard();
  },
  stats() {
    const s = C.season, us = teamSeason(s, C.teamId), games = Math.max(1, s.records[C.teamId].wins + s.records[C.teamId].losses);
    if (!us) return card("Stats", "<p>Numbers appear once games have been played.</p>");
    const all = C.league.teams.map(t => [t.id, teamSeason(s, t.id)]).filter(x => x[1]);
    const where = (k, high) => 1 + all.filter(([, x]) => (high ? x[k] > us[k] : x[k] < us[k])).length;
    const lead = (k, name, f) => { const list = C.league.teams.flatMap(t => t.players.map(p => [t, p, s.stats[p.id]])).filter(([t, , x]) => x && x.gp >= 0.6 * (s.records[t.id].wins + s.records[t.id].losses)).map(([t, p, x]) => [t, p, k(x)]).sort((a, b) => b[2] - a[2]).slice(0, 5);
      return card(name, tbl([["Player"], ["Team", "", "l small"], [""]], list.map(([t, p, v]) => [playerBtn(p), teamBtn(t), f(v)]))); };
    const g = k => x => x[k] / x.gp;
    return `${card("Your team", tbl([["Stat"], ["You"], ["Rank"]], TEAM_STATS.map(([k, name, f, high]) => [name, f(us[k]), where(k, high)])), `<span class="small muted">Rank among ${all.length} teams, ${plural(games, "game")}</span>`)}
      <h2 class="sec">National leaders</h2><div class="grid3">${lead(g("pts"), "Points", v => fx(v))}${lead(x => (x.orb + x.drb) / x.gp, "Rebounds", v => fx(v))}${lead(g("ast"), "Assists", v => fx(v))}${lead(g("stl"), "Steals", v => fx(v))}${lead(g("blk"), "Blocks", v => fx(v))}${lead(x => x.sec / 60 / x.gp, "Minutes", v => fx(v))}</div>`;
  },
  finances() {
    const v = UI.moneyView, body = v === "nil" ? nilHtml() : v === "boosters" ? boostersHtml() : booksHtml();
    return `${seg("mview", [["books", "Books"], ["nil", "NIL"], ["boosters", "Boosters"]], v, "Part of the finances")}${body}`;
  },
  staff() { return staffHtml(); },
  facilities() {
    const x = arenaState(C), a = x.arena, s = C.season, now = s.crowds[C.teamId], p = a.project, f = arenaForecast(a, x.interest);
    const rank = now && 1 + C.league.teams.filter(t => averageCrowd(s, t.id) > averageCrowd(s, C.teamId)).length;
    const kinds = Object.entries(ARENA_PROJECTS), change = (was, is) => (is === was ? "" : `${was.toLocaleString("en-US")} → ${is.toLocaleString("en-US")}`);
    const can = spendable(C) + C.money.building;
    const offer = ([k, v]) => {
      const b = afterProject(a, k, x.interest), r = v.room, g = arenaForecast(b, x.interest), no = v.needs(x), cost = buildCost(C, k), poor = cost.yours > can;
      const facts = r ? [[FACILITY_NAMES[r], change(x.facilities[r], afterUpgrade(x.facilities[r]))], ...ROOM_EFFECTS[r].map(([n, f]) => [n, change(f(x.facilities[r]), f(afterUpgrade(x.facilities[r])))])] : [["Seats", change(a.seats, b.seats)], ["Atmosphere", change(a.atmosphere, b.atmosphere)], ["Condition", change(a.condition, b.condition)], ["Crowd", change(round50(f.crowd), round50(g.crowd))], ["Home edge", change(edgePoints(f.edge), edgePoints(g.edge))]].filter(y => y[1]);
      facts.unshift(["Your share", `<b>${money(cost.yours)}</b> of ${money(cost.full)}`]);
      if (!r) { const extra = ticketYear(b) - ticketYear(a); if (Math.abs(extra) >= 500) facts.push(["Tickets", `${extra < 0 ? "−" : "+"}${money(Math.abs(extra))} a year`]); }
      return `<div class="offer"><div><b>${v.name}</b> <span class="small muted">${plural(v.summers, "summer")}</span><p class="small muted">${v.what}</p>${no ? `<p class="small">${no}</p>` : `<dl class="small rates">${facts.map(([n, t]) => `<div><dt>${n}</dt><dd class="num">${t}</dd></div>`).join("")}</dl>`}</div>${no ? "" : `<button class="btn" data-a="build" data-v="${k}" aria-label="Start: ${v.name}" ${poor ? "disabled" : ""}>${poor ? "Can’t afford" : "Start"}</button>`}</div>`;
    };
    const ticketYear = y => 15 * Math.min(openSeats({ ...y, project: null }), demand(y, x.interest)) * fanPrice(careerTeam(C)) * (a.price ?? 1);
    const home = s.games.filter(g => g.home === C.teamId && g.crowd !== undefined).slice(-8).reverse();
    return `${card(esc(a.name), `${arenaFacts(a, x.interest, false)}${now ? `<dl class="facts"><div><dt>Average crowd</dt><dd>${averageCrowd(s, C.teamId).toLocaleString("en-US")} <small class="muted">${ordinal(rank)} in the country</small></dd></div><div><dt>Seats filled</dt><dd>${Math.round(100 * now.total / now.seats)}%</dd></div><div><dt>Sellouts</dt><dd>${now.full} <small class="muted">of ${plural(now.games, "home game")}</small></dd></div></dl>` : ""}
      <p class="small muted">Fan interest rises when you win more than your roster says you should, most of all in tournaments, and falls when you don’t. More interest means bigger crowds, and a full, loud building gives a bigger home edge. A big empty one is quiet.</p>`)}
      ${card("Team facilities", `<div class="grid2">${Object.keys(FACILITY_NAMES).map(k => `<div><dl class="facts">${[[FACILITY_NAMES[k], rate(x.facilities[k])], ...ROOM_EFFECTS[k].map(([n, f]) => [n, f(x.facilities[k])])].map(([n, v]) => `<div><dt>${n}</dt><dd>${v}</dd></div>`).join("")}</dl></div>`).join("")}</div><p class="small muted">Compared with an average school, which is 50. They wear down a little every year. The practice facility works over the summer.</p>`)}
      ${card("Building work", p ? `<p><b>${ARENA_PROJECTS[p.kind].name}</b>, ${p.started ? "under way" : "approved"}: ready after ${p.summers === 1 ? "this summer" : `${p.summers} more summers`}.${p.started && ARENA_PROJECTS[p.kind].closes ? ` ${openSeats(a).toLocaleString("en-US")} seats are open for now.` : ""}</p>${p.started ? "" : '<button class="btn" data-a="unbuild">Cancel it and get the money back</button>'}`
        : `<p class="small muted">One project at a time, and the work is done over the summer. Crowd and home edge are for an ordinary conference game at today’s fan interest. The school pays most of an arena project and half of a room, and your program finds the rest.</p><p>Your program can spend <b>${money(spendable(C))}</b>${C.money.building ? `, plus <b>${money(C.money.building)}</b> in gifts for building work` : ""}.</p>${kinds.map(offer).join("")}`)}
      ${home.length ? card("Last home games", tbl([["Date"], ["Opponent", "", "l"], ["Crowd"], ["Full"], ["", "", ""]], home.map(g => [`<span class="nw">${dateOf(C, g.day)}</span>`, teamBtn(team(g.away)), g.crowd.toLocaleString("en-US"), `${Math.min(100, Math.round(100 * g.crowd / openSeats(a)))}%`, crowdWord(g.edge)]))) : ""}`;
  },
  history() {
    return `${seg("bookview", [["program", "Your program"], ["draft", "Pro draft"], ["records", "Records"], ["awards", "Awards"]], UI.book.view, "Part of the history")}${BOOK_VIEWS[UI.book.view]()}`;
  },
  saves() {
    return `${card("This career", `<p>Saved on this device after every sim and every change. Export a file to back it up or move it to another device.</p><div class="row"><button class="btn" data-a="export">Export save</button><button class="btn" data-a="careers">All careers</button><button class="btn" data-a="exhibition">Exhibition game</button></div>`)}${C.history.length ? historyCard() : ""}`;
  },
  player() {
    const t = C.league.teams.find(x => x.players.some(p => p.id === UI.who)), p = t.players.find(x => x.id === UI.who), x = playerStats(C.season, p, t.id), h = t.id === C.teamId && hurtList(C).find(y => y.player.id === p.id);
    const block = (name, keys) => `<div><h3>${name}</h3><dl class="rates">${keys.map(k => `<div><dt>${RATING_NAMES[k]}${ARCHETYPE_KEYS[p.archetype].includes(k) ? ` <span class="key" role="img" aria-label="matters for his archetype">★</span>` : ""}</dt><dd>${rate(p.ratings[k])}</dd></div>`).join("")}</dl></div>`;
    return `<button class="btn back" data-a="back">Back</button>${card(esc(p.name), `<p>${teamBtn(t)}</p><dl class="facts"><div><dt>Overall</dt><dd>${rate(p.overall)}</dd></div><div><dt>Position</dt><dd>${POSITION_NAMES[p.position]}</dd></div><div><dt>Archetype</dt><dd>${ARCHETYPES[p.archetype].name}</dd></div><div><dt>Out of high school</dt><dd>${starsHtml(p.stars)}</dd></div><div><dt>Potential</dt><dd>${potentialHtml(p)}</dd></div><div><dt>Cares most about</dt><dd>${caresName(p)}</dd></div>${p.home ? `<div><dt>Home</dt><dd>${STATES[p.home][0]}</dd></div>` : ""}${p.mr ? `<div><dt>Honors</dt><dd>Mr. Basketball, ${STATES[p.mr][0]}</dd></div>` : ""}${t.id === C.teamId ? (m => `<div><dt>Happiness</dt><dd>${rate(m.score)} <small class="muted">${happyWord(m.score).toLowerCase()}</small></dd></div>`)(happyOf(C, p)) : ""}<div><dt>Height</dt><dd>${height(p.heightInches)}</dd></div><div><dt>Wingspan</dt><dd>${height(p.wingspan)}</dd></div><div><dt>Schoolwork</dt><dd>${rate(p.grades)}</dd></div><div><dt>Year</dt><dd>${p.redshirted ? "Redshirt " : ""}${["", "Freshman", "Sophomore", "Junior", "Senior"][p.year]}</dd></div></dl>
      ${p.oneAndDone && p.year === 1 ? "<p><b>Plans on one season, then the draft.</b></p>" : ""}${p.sits ? "<p><b>Sitting out this season after a second transfer.</b></p>" : p.transfers ? '<p class="small muted">Has used his one free transfer. Another would cost him a season.</p>' : ""}${archetypeHtml(p, t)}${p.past.length ? `<p class="small">Overall by year: ${[...p.past, p.overall].join(" → ")}</p>` : ""}${h ? hurtHtml(h) : ""}${t.id === C.teamId ? studentHtml(p) : ""}<p class="small muted"><span class="key">★</span> matters most for a ${ARCHETYPES[p.archetype].name}</p><div class="grid2 keep" style="margin-top:14px">${block("Offense", RATING_GROUPS.offense)}${block("Defense", RATING_GROUPS.defense)}${block("Physical", RATING_GROUPS.physical)}${block("Other", RATING_GROUPS.other)}</div>`)}
      ${positionsCard(p, t.id === C.teamId)}${x ? card("This season", `${["stats", "advanced"].map(v => tbl(STAT_COLS[v].map(([a, n]) => [a, n]), [STAT_COLS[v].map(([, , f]) => f(x))], "one")).join("")}`, `<span class="small muted">${plural(x.gp, "game")}, ${plural(x.gs, "start")}</span>`) : ""}`;
  },
  team() {
    const t = team(UI.who), s = C.season, x = teamSeason(s, t.id), games = s.games.filter(g => g.home === t.id || g.away === t.id);
    return `<button class="btn back" data-a="back">Back</button>${card(`${swatch(t)}${esc(t.school)}`, `<p class="muted">${esc(t.nickname)}, ${esc(confOf(t).name)}, ${STATES[t.place.state][0]}</p><p>Head coach: ${t.id === C.teamId ? `you, since ${C.job.since}` : esc(rivalCoach(C.league, t.id).name)}</p>${t.id === C.teamId ? "" : pastLine(t.id)}<dl class="facts"><div><dt>Record</dt><dd>${rec(t.id)}</dd></div><div><dt>Conference</dt><dd>${rec(t.id, true)}</dd></div><div><dt>National rank</dt><dd>${rankMap().at.get(t.id)} <small class="muted">was ${preseasonRank(t.id)} before the season</small></dd></div><div><dt>Reputation</dt><dd>${rate(reputation(t))}</dd></div>${t.id === C.teamId ? "" : `<div><dt>Coach</dt><dd>${esc(rivalCoach(C.league, t.id).name)} <small class="muted">${COACH_STYLES[rivalCoach(C.league, t.id).style].what}</small></dd></div>`}<div><dt>Momentum</dt><dd>${momentumHtml(t.id)}</dd></div>${x ? `<div><dt>Scoring</dt><dd>${fx(x.pts)}–${fx(x.opp)}</dd></div>` : ""}</dl>
      <p>${OFFENSES[t.packages.offense].name} offense, ${DEFENSES[t.packages.defense].name} defense.</p>${arenaFacts(t.arena, s.interest[t.id])}${roomFacts(t)}${ratingsTable(t, UI.group)}`)}${card("Rivals", rivalsTable(t.id))}${games.length ? card("Results", tbl(GAME_COLS, games.map(g => gameRow(g, t.id)))) : ""}`;
  },
  box() {
    const g = C.season.games.find(x => x.id === UI.who);
    if (G?.id !== g.id) G = { id: g.id, career: true, crowd: g.crowd, edge: g.edge, m: { home: g.home, away: g.away }, r: simulateGame(...teamsIn(C, g), { ...replayOptions(g), log: true }) };
    return `<button class="btn back" data-a="back">Back</button>${gameHtml()}`;
  },
};
/* A setting from −2 to 2, sent to action `a` as key:value. */
const dial = ([key, name, low, high, cost], v, a, extra = "") => `<div class="dial"><div><b>${name}</b><p class="small muted">${cost}</p></div><div class="seg" role="group" aria-label="${name}">${[-2, -1, 0, 1, 2].map(n => `<button data-a="${a}" data-v="${key}:${n}" aria-pressed="${n === v}" aria-label="${n < 0 ? low : n > 0 ? high : "Normal"}${Math.abs(n) === 2 ? ", a lot" : ""}">${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}</button>`).join("")}</div><p class="small muted ends"><span>${low}</span><span>${high}</span></p>${extra}</div>`;
/* ---------- arenas ---------- */
const edgePoints = e => `${(3 * e).toFixed(1)} pts`;  // an ordinary home edge is worth about 3 points
const crowdWord = e => (e >= 1.35 ? "Deafening" : e >= 1.1 ? "Loud" : e >= 0.9 ? "Lively" : "Quiet");
const round50 = n => Math.round(n / 50) * 50;
/* What a room is worth next to an average one. */
const against = (v, more, less) => { const n = Math.round(100 * Math.abs(v)); return n ? `${n}% ${v > 0 ? more : less}` : "average"; };
const ROOM_EFFECTS = {
  weight: [["Players tire", v => against(FACILITY_TUNING.stamina * dev(v), "slower", "faster")], ["Injuries", v => against(1 - exp(-FACILITY_TUNING.injuryRisk * dev(v)), "fewer", "more")]],
  practice: [["Players improve", v => against(GROWTH.practice * dev(v), "faster", "slower")]],
  medical: [["Recovery", v => against(FACILITY_TUNING.recovery * dev(v), "faster", "slower")], ["Setbacks", v => against(1 - exp(-FACILITY_TUNING.setback * dev(v)), "fewer", "more")]],
};
const roomFacts = t => `<dl class="facts">${Object.keys(FACILITY_NAMES).map(k => `<div><dt>${FACILITY_NAMES[k]}</dt><dd>${rate(t.facilities[k])}</dd></div>`).join("")}</dl>`;
function arenaFacts(a, interest, named = true) {
  const f = arenaForecast(a, interest);
  return `<dl class="facts">${named ? `<div><dt>Arena</dt><dd>${esc(a.name)}</dd></div>` : ""}<div><dt>Seats</dt><dd>${a.seats.toLocaleString("en-US")}</dd></div><div><dt>Opened</dt><dd>${a.opened}</dd></div><div><dt>Atmosphere</dt><dd>${rate(a.atmosphere)}</dd></div><div><dt>Condition</dt><dd>${rate(a.condition)}</dd></div><div><dt>Fan interest</dt><dd>${rate(Math.round(interest))}</dd></div>
    <div><dt>Usual crowd</dt><dd>${round50(f.crowd).toLocaleString("en-US")} <small class="muted">${Math.round(100 * f.fill)}% full, ${crowdWord(f.edge).toLowerCase()}</small></dd></div><div><dt>Home edge</dt><dd>${edgePoints(f.edge)}</dd></div></dl>`;
}
/* ---------- growth ---------- */
const starsHtml = n => `<span class="stars" role="img" aria-label="${plural(n, "star")}">${"★".repeat(n)}</span>`;
/* Your scouts' estimate, or the team's own before you have a job. Never the real number. */
function potentialHtml(p, scouts) {
  const v = scouts ? potentialView(scouts, p, true) : potentialOf(C, p);
  return v ? `<span class="num">${v.low === v.high ? v.low : `${v.low}–${v.high}`}</span>` : '<span class="muted">–</span>';
}
const changeHtml = d => (d > 0 ? `<b class="good">+${d}</b>` : d < 0 ? `<b class="bad">−${-d}</b>` : "0");
function growthTable(t) {
  const list = [...t.players].sort((a, b) => b.overall - a.overall), d = t.staff.development.ratings;
  return `<p class="small muted">Most growth comes over the summer, with a little during the season. Each player has his own pace: some early, some steadily, some late. Some summers he stands still or slips. Minutes help, and so do your development coach (teaching ${d.skillTeaching}, young players ${d.youngPlayers}) and practice facility (${t.facilities.practice}). Potential is your scouts’ estimate (potential rating ${t.staff.recruiting.ratings.potentialEvaluation}); a better scout gets closer. Seniors graduate, so there’s nothing left to train.</p>
    ${tbl([["Player"], ["POS", "", ""], ["YR", "Year", ""], ["Stars", "How he was rated out of high school", "nw"], ["OVR", "Overall"], ["POT", "What your scouts think he can reach", "num nw"], ["Last summer", "", ""], ["This season", "", ""], ["By year", "", "num nw"], ["Works on", "", ""], ["Redshirt", "Sit out the season and keep the year of school. Once per career.", ""]], list.map(p =>
      [playerBtn(p), POSITION_NAMES[p.position], yearHtml(p), starsHtml(p.stars), rate(p.overall), potentialHtml(p), p.summer === undefined ? "–" : changeHtml(p.summer), changeHtml(p.gain ?? 0), [...p.past, p.overall].join(" → "),
        p.year === 4 && !C.redshirts.includes(p.id) ? '<span class="muted">Senior</span>' : `<select class="slim" id="tr-${p.id}" data-c="training" data-v="${p.id}" aria-label="What ${esc(p.name)} works on">${opts(Object.entries(FOCUS).map(([id, f]) => [id, f.name]), C.training[p.id] ?? "balanced")}</select>`, redshirtHtml(p)]))}
    <p class="small muted">Working on one thing makes him better at it and a little worse elsewhere. Body work adds strength, athleticism, speed and stamina, and slows his skills. A redshirt practices but can’t play all season, keeps his year of school, and can only do it once, before his first game of the season or if he’s lost for the year within ${GROWTH.medicalGames} games.</p>`;
}
/* ---------- inbox ---------- */
const unread = () => C.inbox.filter(m => !m.read).length;
const messageDate = m => dateOf({ startYear: m.year }, m.day);
function inboxCard() {  // the newest unread message, on the home page
  const m = C.inbox.find(x => !x.read); if (!m) return "";
  return card("Inbox", `<p><button class="lnk" data-a="openmessage" data-v="${m.id}">${esc(m.title)}</button></p>`, unread() > 1 ? `<span class="small muted">${unread()} unread</span>` : "");
}
const nameOr = x => whoBtn(x);
const MESSAGES = {
  summer: m => `${m.reputation ? `<p>Program reputation: <b>${m.reputation[0]} → ${m.reputation[1]}</b> ${changeHtml(m.reputation[1] - m.reputation[0])} <span class="small muted">A better name brings better classes.</span></p>` : ""}<h3>How your players changed</h3>${tbl([["Player"], ["POS", "", ""], ["OVR", "Overall, before and after", "num nw"], ["", "", ""], ["Biggest changes", "", "l small"]], [...m.grew].sort((a, b) => (b.after - b.before) - (a.after - a.before)).map(x =>
      [`${nameOr(x)}${x.redshirt ? ' <span class="chip">Redshirted</span>' : ""}`, POSITION_NAMES[x.position], `${x.before} → ${x.after}`, changeHtml(x.after - x.before), x.changes.map(([k, a, b]) => `<span class="nw"><span class="hide-sm">${RATING_NAMES[k]}</span><span class="only-sm">${SHORT[k]}</span> ${a} → ${b}</span>`).join(", ") || "Nothing much"]))}
    ${m.staff?.length ? `<h3>Your staff</h3><p>${m.staff.map(x => `<span>${esc(x.name)} <span class="small muted">${STAFF_LABELS[x.job].toLowerCase()}</span> ${x.before} → ${x.after} ${changeHtml(x.after - x.before)}</span>`).join(", ")}</p>` : ""}
    ${learnedHtml(m.learned)}
    <div class="grid2"><div><h3>New players</h3>${[...m.arrived].sort((a, b) => b.stars - a.stars || b.overall - a.overall).map(x => `<p>${nameOr(x)} <span class="small muted">${POSITION_NAMES[x.position]}</span> ${starsHtml(x.stars)} ${rate(x.overall)}${x.movedUp ? ' <span class="small muted">up from a smaller college</span>' : x.oneAndDone ? ' <span class="small muted">plans on one year</span>' : ""}</p>`).join("") || "<p>Nobody this year.</p>"}</div>
    <div>${m.left.length ? "<h3>Graduated</h3>" : ""}${m.left.map(x => `<p>${esc(x.name)} <span class="small muted">${POSITION_NAMES[x.position]}</span> ${rate(x.overall)}</p>`).join("")}</div></div>
`,
  talk: m => { const t = TOPICS[m.topic], here = careerTeam(C).players.some(p => p.id === m.player);
    return `<p>${t.says(m.facts)}</p>${m.reply ? `<p class="${m.better ? "good" : "bad"}"><b>${esc(m.name)}:</b> ${m.reply}</p>` : m.answer === "ignored" ? '<p class="bad">You didn’t answer, and he noticed.</p>' : here ? `<div class="row">${t.options.map(([id, l]) => `<button class="btn sm" data-a="answer" data-v="${m.id}:${id}" ${id === "raise" && !canRaise(m.player) ? "disabled" : ""}>${l(m.facts)}</button>`).join("")}</div>` : "<p>He has left the program.</p>"}`; },
  promise: m => { const show = v => (m.about === "minutes" ? `${Math.round(v)} minutes a game` : `${Math.round(100 * v)}% of the offense`);
    return `<p>You promised ${esc(m.name)} ${show(m.target)}. He got ${show(m.now)}.</p><p class="${m.kept ? "good" : "bad"}">${m.kept ? "“Thanks for keeping your word, Coach.”" : "“You gave me your word.” He won’t forget it quickly."}</p>`; },
  shot: m => `<p>${esc(m.text)}. Fans love it, and recruits are sharing the clip.</p>${m.answer ? `<p><b>${m.answer === "enjoy" ? "You let him enjoy it." : "You sent him back to work."}</b></p>` : `<div class="row"><button class="btn sm" data-a="shotsay" data-v="${m.id}:enjoy">Let him enjoy it</button><button class="btn sm" data-a="shotsay" data-v="${m.id}:ground">Keep him grounded</button></div><p class="small muted">He’ll love the attention, and the other starters a little less. Or he’s back at work tomorrow, and people notice how you develop players.</p>`}<button class="lnk" data-a="box" data-v="${m.game}">Box score</button>`,
  storm: m => `<p>You beat No. ${m.rank} ${esc(team(m.opp).school)}, and the whole building ended up on the floor. Fan interest is up, and the conference has fined you <b>${money(m.fine)}</b>.</p><button class="lnk" data-a="box" data-v="${m.game}">Box score</button>`,
  seniors: m => `<p>${m.list.map(x => `<b>${nameOr(x)}</b>`).join(", ")} ${m.list.length === 1 ? "plays his" : "play their"} last regular-season home game on ${dateOf(C, m.on)}, against ${esc(team(m.opp).school)}.</p>${m.answer ? `<p><b>${m.answer === "start" ? "The seniors start." : "Your usual five start."}</b></p>` : m.year === C.startYear && C.season.seniors && !C.season.seniors.done ? `<div class="row"><button class="btn sm" data-a="seniorsay" data-v="${m.id}:start">Start the seniors</button><button class="btn sm" data-a="seniorsay" data-v="${m.id}:usual">Start your usual five</button></div><p class="small muted">Starting them means a lot to them, and less to the starters who sit. After tip-off the staff subs as usual.</p>` : ""}`,
  feud: m => `<p>It’s over ${m.over}, and the whole locker room knows.</p>${m.answer ? `<p><b>${m.answer === "talk" ? (m.worked ? "They shook hands. It’s behind them." : "You sat them down together, and it got worse.") : m.answer === "ignored" ? "You left it alone, and it festered." : `You took ${esc((m.answer === "a" ? m.a : m.b).name)}’s side.`}</b></p>` : m.year === C.startYear && !C.season.done ? `<div class="row"><button class="btn sm" data-a="feudsay" data-v="${m.id}:talk">Sit them down together</button><button class="btn sm" data-a="feudsay" data-v="${m.id}:a">Back ${esc(m.a.name)}</button><button class="btn sm" data-a="feudsay" data-v="${m.id}:b">Back ${esc(m.b.name)}</button></div><p class="small muted">A talk works about ${Math.round(100 * peaceChance(C))}% of the time. A captain they listen to helps. Leave it for two weeks and both will be unhappy.</p>` : ""}`,
  run: m => `<p>A No. ${m.seed} seed in ${m.where}. Strangers are buying your jerseys. Fan interest, your boosters, your name and your standing with recruits are all on the way up.</p>`,
  early: m => { const e = (m.year === C.startYear && C.season.events?.find(x => x.id === m.event.id)) || null; return e ? eventHtml(e) : `<p>${Object.entries(m.places).sort((a, b) => a[1] - b[1]).map(([id, n]) => `${ordinal(n)}: ${esc(team(id).school)}`).join(", ")}</p>`; },
  job: m => m.about === "hired" ? `<p>You take over after a ${m.record} season at ${esc(team(m.from).school)}. The school gives a new coach a couple of years before it judges him.</p>${m.came.length ? `<p class="good">Coming with you: ${m.came.map(x => `${whoBtn(x)} ${starsHtml(x.stars)}`).join(", ")}</p>` : ""}<p>Your old school is a heated rival now, and you’ll meet.</p>`
    : m.about === "warning" ? "<p>The athletic director expected more. Another season like this and your job is at risk.</p>"
    : `<p>${m.about === "fired" ? "The results weren’t good enough. Other schools still want you." : "You can take a new job before the transfer portal opens, or stay where you are."}</p>${C.job.offers && m.from === C.teamId && m.year === C.startYear ? '<button class="btn" data-a="go" data-v="spring">See the offers</button>' : ""}`,
  hotseat: m => `<p>You’re on pace for ${plural(m.pace, "win")}, and the school wanted ${m.goal}. Recruits are hearing that you might not be here next year.</p>${m.answer ? `<p><b>${m.answer === "deny" ? "You said you aren’t going anywhere." : "You said the results will speak for themselves."}</b></p>` : m.year === C.startYear && !C.season.done ? `<div class="row"><button class="btn sm" data-a="rumor" data-v="${m.id}:deny">“I’m not going anywhere”</button><button class="btn sm" data-a="rumor" data-v="${m.id}:honest">“Judge me after the season”</button></div><p class="small muted">The first calms recruits more. If you’re let go after all, your word won’t count for much.</p>` : ""}`,
  tree: m => `<p>${esc(m.name)}, your ${STAFF_LABELS[m.job].toLowerCase()}, is taking over at ${teamBtn(team(m.to))}. You’ll need someone new. Coaches notice where people get their start, and so do recruits.</p>`,
  show: m => { const w = C.season.show?.game === m.show.game && m.year === C.startYear ? C.season.show : m.show; return `${showBody(w)}<p class="small muted">More fans come, they care more about the result, and every recruit on your board is watching. A good week to have one on campus.</p>`; },
  awards: m => `${m.you?.length ? `<p class="good"><b>You:</b> ${m.you.join(", ")}</p>` : ""}${m.mine.length ? m.mine.map(x => `<p><b>${whoBtn(x)}:</b> ${x.won.join(", ")}</p>`).join("") : "<p>None of your players won anything this year.</p>"}${awardsHtml(m.award)}`,
  classes: m => `<p>Fall grades come out on ${dateOf(C, ACADEMICS.grades)}. Anyone who fails can’t play until he gets his grades up. You have ${ACADEMICS.tutors} tutors, and ${C.tutors.length} ${C.tutors.length === 1 ? "is" : "are"} taken.</p>${m.list.map(x => { const p = careerTeam(C).players.find(y => y.id === x.id); return `<div class="row"><span>${nameOr(x)} <span class="small ${x.danger ? "bad" : "muted"}">${x.danger ? "at risk of failing" : "shaky"}</span></span>${p && C.season.day <= ACADEMICS.grades && m.year === C.startYear ? tutorBtn(p) : ""}</div>`; }).join("")}`,
  grades: m => `${m.list.map(x => `<p>${nameOr(x)} can’t play ${x.until > 900 ? "for the rest of the season" : `until ${dateOf(C, x.until)}`}.</p>`).join("")}${m.back.length ? `<p class="good">${m.back.map(nameOr).join(", ")} passed and can play again.</p>` : ""}`,
  spring: m => { const line = (x, more) => `<p>${nameOr(x)} <span class="small muted">${POSITION_NAMES[x.position]}, ${YEARS[x.year]}</span> ${rate(x.overall)}${more ? ` <span class="small">${more}</span>` : ""}</p>`, none = "<p>Nobody.</p>", picked = x => (x.pick ? `Drafted, pick ${x.pick}` : "Not drafted");
    return `<div class="grid2"><div>${m.signed ? `<h3>Recruits signed</h3>${m.signed.map(x => `<p>${nameOr(x)} <span class="small muted">${POSITION_NAMES[x.position]}, ${STATES[x.home][0]}</span> ${starsHtml(x.stars)}</p>`).join("") || none}` : ""}<h3>Joined as transfers</h3>${m.joined.map(x => line(x, `from ${esc(x.school)}${x.sits ? ", sits out this season" : ""}`)).join("") || none}<h3>Transferred out</h3>${m.transferred.map(x => line(x, x.to ? `to ${esc(x.to)}` : "no school found")).join("") || none}</div>
      <div><h3>Left for the draft</h3>${m.drafted.map(x => line(x, picked(x))).join("") || none}<h3>Graduated</h3>${m.graduated.map(x => line(x, x.pick ? picked(x) : "")).join("") || none}</div></div>
      <p class="small muted">${m.portal.toLocaleString("en-US")} players entered the portal across the country, and ${m.lost.toLocaleString("en-US")} of them didn’t find a new school.</p>
      ${fold(`draft${m.id ?? ""}`, "First round of the draft", `<p><button class="btn sm" data-a="opendraft">See the whole draft</button></p>` + tbl([["Pick"], ["Player", "", "l"], ["School", "", "l small"], ["POS", "", ""], ["YR", "", ""], ["OVR", "", ""]], m.draft.filter(x => x.pick <= 30).map(x => [x.pick, whoBtn(x), esc(x.school), POSITION_NAMES[x.position], YEARS[x.year], rate(x.overall)])))}`; },
  budget: m => `<p>The school wants <b>${m.goal} regular-season wins</b> this year. Reach that and its support grows. Fall well short and it shrinks.</p>
    <dl class="facts"><div><dt>In the fund</dt><dd>${signed(m.fund)}</dd></div><div><dt>${m.support >= 0 ? "School support" : "Share for other sports"}</dt><dd>${money(Math.abs(m.support))}</dd></div><div><dt>NIL deals</dt><dd>${money(m.nil)}</dd></div></dl>
    ${m.short ? `<p class="bad">${m.short === "back" ? "The NIL budget didn’t cover what your players asked for, so everyone took a cut and the new players got nothing." : "The NIL budget ran short, so your new players got less than they’re worth."}</p>` : ""}
    ${m.ended ? `<p>The sponsorship deal with ${esc(m.ended.name)} ran out. Three companies want to replace it. <button class="lnk" data-a="openmoney" data-v="books">See the offers</button></p>` : ""}
    ${m.gone.map(x => `<p><b>${esc(x.name)}</b> has stopped giving: ${x.why === "had enough" ? "fed up with how things went" : "other interests came up"}.</p>`).join("")}${m.came.map(x => `<p class="good"><b>${esc(x.name)}</b> is a new booster: ${x.work}${x.rich ? ", and very rich" : ""}. Will help with: ${GIVES[x.gives].toLowerCase()}.</p>`).join("")}
    <p><button class="lnk" data-a="openmoney" data-v="boosters">See what each booster wants this season</button></p>`,
  books: m => `<p class="${m.result === "missed" ? "bad" : m.result === "close" ? "" : "good"}">You won ${m.won} regular-season games. The school wanted ${m.goal}. ${{ beat: "It’s delighted, and will add more next season.", met: "It’s satisfied, and will add a little more next season.", close: "Close enough: its support stays where it is.", missed: "It will give the program less next season." }[m.result]}</p>
    ${m.bonus ? `<p class="good">${esc(m.sponsor)} paid a bonus of ${money(m.bonus)}.</p>` : ""}<p>Your conference played ${plural(m.units, "national tournament game")} that count. Each one pays the league for the next six years.</p>
    <h3>Boosters</h3>${m.gifts.map(x => `<p><b>${esc(x.name)}</b> <span class="small muted">${esc(x.text)}:</span> <span class="${x.met ? "good" : "bad"}">${x.met ? "done" : "not done"}</span>. ${x.amount ? `Gave ${money(x.amount)}${x.gives === "anything" ? "" : ` for ${GIVES[x.gives].toLowerCase()}`}.` : "Gave nothing."}</p>`).join("") || "<p>You have no boosters.</p>"}`,
  rumors: m => `<p>This happens every seven to ten years. Conferences will add and drop schools next summer, based on how programs are doing and where they are.</p><p>${m.risk ? '<b class="bad">Your own conference isn’t happy with you.</b> A poor season could cost you your spot.' : m.near ? `<b class="good">${plural(m.near, "better conference")} would take you today.</b> If that’s still true when the season ends, you’ll be invited.` : "Your spot looks safe, but no better conference is ready to take you yet. A great season could change that."}</p><p><button class="lnk" data-a="go" data-v="standings">See the conferences and say what you want</button></p>`,
  invite: m => { const name = id => esc(confName(id)), t = m.terms, answer = m.answer;
    return `<p>${m.about === "down" ? "Results haven’t been good enough, and you have to leave. Choose where to go." : "They’ve watched what you’ve built. You can move next season or stay where you are."}</p>${tbl([["Conference"], ["Strength", "Average reputation of its schools"], ["TV money", "A year, with you in it"], ["Trip", "Average miles to the other schools"], ["", "", ""]], t.map(x => { const row = [name(x.id), rate(clamp(Math.round(50 + GROWTH.reputation * x.level), 1, 99)), money(x.tv), Math.round(x.miles).toLocaleString("en-US"), x.id === m.from ? (answer ? (answer === "stay" ? "<b>You stayed</b>" : "") : m.about === "down" ? "" : `<button class="btn sm" data-a="invite" data-v="${m.id}:stay">Stay</button>`) : answer ? (answer === x.id ? '<b class="good">You’re going</b>' : "") : `<button class="btn sm primary" data-a="invite" data-v="${m.id}:${x.id}">${m.about === "down" ? "Join them" : "Accept"}</button>`]; if (x.id === m.from) row.cls = "me"; return row; }))}
      <p class="small muted">${answer ? "" : m.about === "down" ? "If you don’t choose, you’ll go to the first one. " : "If you don’t answer, you stay. "}A stronger league means more money, bigger crowds and harder games. Its schools also spend more, so your own costs go up, and the school keeps some of the extra. Hot rivals you leave behind still play you once a year.</p>`; },
  moves: m => { const row = x => [`${teamBtn(team(x.id))}`, esc(confName(x.from)), esc(confName(x.to)), x.kind === "up" ? '<span class="good">Up</span>' : x.kind === "down" ? '<span class="bad">Down</span>' : "Closer to home"], cols = [["School"], ["From", "", "l small"], ["To", "", "l small"], ["", "", ""]], near = m.list.filter(x => x.from === m.home || x.to === m.home);
    return `${m.yours ? `<p><b>You’ve moved from the ${esc(confName(m.yours[0]))} to the ${esc(confName(m.yours[1]))}.</b></p>` : ""}<p>${plural(m.list.length, "school")} changed conferences. The next reshuffle is at least seven years away.</p>${near.length ? `<h3>In and out of the ${esc(confName(m.home))}</h3>${tbl(cols, near.map(row))}` : `<p>Nobody joined or left the ${esc(confName(m.home))}.</p>`}${fold(`moves${m.id}`, "Every move", tbl(cols, m.list.map(row)))}`; },
  staff: m => { const x = careerTeam(C).staff[m.job], job = STAFF_LABELS[m.job].toLowerCase(), btn = (o, l, k = "") => `<button class="btn sm ${k}" data-a="staffanswer" data-v="${m.id}:${o}">${l}</button>`, done = { kept: '<p class="good"><b>Staying with you.</b></p>', left: '<p class="bad"><b>Gone.</b> An interim has the job for now.</p>' }[m.answer] ?? "";
    const see = `<button class="lnk" data-a="hirefor" data-v="${m.job}">See who’s available</button>`, pct = o => `${Math.round(100 * keepChance(x, o))}%`;
    if (m.about === "contract") return `<p>Your ${job} is ready to talk about a new deal at ${m.answer === null ? money(newPay(C, m.job)) : "a fair price"} a year.</p>${m.answer === null ? `<div class="row">${btn(1, "One year")}${btn(3, "Three years")}${btn("go", "Move on")}</div><p class="small muted">If you don’t answer, it’s renewed for two years if there’s money for it. ${see}</p>` : done}`;
    if (m.about === "poach") return `<p>${esc(team(m.to).school)} offers your ${job} ${money(m.pay)} a year${m.answer === null ? `, and you pay ${money(x.salary)}` : ""}.</p>${m.answer === null ? `<div class="row">${btn("match", `Match it (${pct("match")})`)}${btn("ask", `Ask them to stay (${pct("ask")})`)}${btn("go", "Wish them well")}</div>` : done}`;
    return m.about === "retire" ? `<p>${esc(m.name)}, your ${job}, is calling it a career. An interim has the job for now. ${see}</p>` : m.about === "filled" ? `<p>You left the job of ${job} open, so the school filled it for a year.</p>` : `<p>${esc(m.name)} is only filling in as ${job}. ${see}</p>`; },
  progress: m => learnedHtml(m.learned) + tbl([["Player"], ["POS", "", ""], ["OVR", "Overall, before and after", "num nw"], ["", "", ""]], [...m.changes].sort((a, b) => (b.after - b.before) - (a.after - a.before)).map(x => [nameOr(x), POSITION_NAMES[x.position], `${x.before} → ${x.after}`, changeHtml(x.after - x.before)])),
};
/* ---------- happiness and spring ---------- */
const signed = n => `${n < 0 ? "−" : ""}${money(Math.abs(n))}`;
const canRaise = id => { const p = careerTeam(C).players.find(x => x.id === id); return !!p && nilPrice(p) - (C.money.deals[id] ?? 0) <= nilSpare(C); };
const money = n => (n < 999.5 ? `$${Math.round(n)}` : n >= 1e6 ? `$${(n / 1e6).toFixed(2).replace(/0$/, "")}M` : `$${Math.round(n / 1000)}K`);
const happyWord = h => (h >= 70 ? "Very happy" : h >= 58 ? "Happy" : h >= 46 ? "Content" : h >= 34 ? "Unhappy" : "Miserable");
const PART_WORDS = { minutes: "playing time", role: "his role", winning: "losing", growth: "not improving", money: "his NIL deal" };
function happyTable(t) {
  const missed = missedGames(C.season, t.id), list = t.players.map(p => [p, happyOf(C, p, missed)]).sort((a, b) => a[1].score - b[1].score), spirit = teamSpirit(C);
  return `<p class="small muted">Happiness comes from playing time against what he expects, his role, winning and whether he’s improving, and each player cares most about one thing. Promises and your decisions count too. Unhappy players come to see you, and are likelier to leave in the spring. Team spirit is worth ${spirit < 0 ? "−" : "+"}${Math.abs(spirit).toFixed(1)} points per 100 possessions right now.</p>
    ${tbl([["Player"], ["POS", "", ""], ["YR", "Year", "nw"], ["Happiness", "", "nw"], ["Cares most about", "", "l small"], ["MIN", "Minutes a game, when available"], ["Expects", "Minutes he thinks he should get"], ["Bothered by", "", "l small"], ["Promise", "", "l small"]], list.map(([p, h]) => { const b = complaint(h.parts), pr = C.promises.find(x => x.id === p.id);
      return [`${playerBtn(p)}${captainOf(C) === p.id ? ' <span class="chip">Captain</span>' : ""}`, POSITION_NAMES[p.position], yearHtml(p), `${rate(h.score)} <small class="muted">${happyWord(h.score).toLowerCase()}</small>`, caresName(p), h.out ? "–" : fx(h.minutes), fx(h.expects, 0), b ? PART_WORDS[b] : "–", pr ? promiseText(pr) : "–"]; }))}`;
}
const promiseText = pr => (pr.kind === "minutes" ? `${pr.target} minutes a game` : `${Math.round(100 * pr.target)}% of the offense`) + (pr.next ? ", from next season" : `, by ${dateOf(C, pr.due)}`);
/* ---------- school ---------- */
const studentWord = v => (v >= ACADEMICS.danger ? "at risk of failing" : v >= ACADEMICS.shaky ? "shaky" : "fine");
const tutorBtn = (p, short = false) => { const on = C.tutors.includes(p.id); return `<button class="btn sm" data-a="tutor" data-v="${p.id}:${on ? 0 : 1}" aria-label="${on ? "Stop tutoring" : "Tutor"} ${esc(p.name)}">${short ? (on ? "Stop" : "Tutor") : on ? "Stop tutoring" : "Give him a tutor"}</button>`; };
const untilText = day => (day > 900 ? "for the rest of the season" : `until ${dateOf(C, day)}`);
function studentHtml(p) {
  const day = sittingFor(C, p); if (day) return `<p class="bad"><b>Failed his classes.</b> Can’t play ${untilText(day)}.</p>`;
  const v = failChance(careerTeam(C), p, C.tutors.includes(p.id)); return v < ACADEMICS.shaky && !C.tutors.includes(p.id) ? "" : `<div class="row"><span>His grades are <b class="${v >= ACADEMICS.danger ? "bad" : ""}">${studentWord(v)}</b>${C.tutors.includes(p.id) ? " with a tutor" : ""}.</span>${tutorBtn(p)}</div>`;
}
function classTable(t) {
  const list = [...t.players.filter(p => sittingFor(C, p)).map(p => ({ player: p, day: sittingFor(C, p) })), ...classroom(C).filter(x => !sittingFor(C, x.player))];
  return `<p class="small muted">Your school’s academics are ${rate(academicsOf(t))}. A demanding school attracts players who care about their education, and makes it harder to stay eligible. Fall grades come out on ${dateOf(C, ACADEMICS.grades)}, and spring grades in the summer. Tutors: ${C.tutors.length} of ${ACADEMICS.tutors} used.</p>
    ${tbl([["Player"], ["Tutor", "", "l"], ["Grades", "", "l"], ["Work", "How good a student he is, 1 to 99"], ["YR", "Year", "nw"]], list.map(x => [playerBtn(x.player), x.day ? "–" : tutorBtn(x.player, true), x.day ? `<span class="bad">Can’t play ${untilText(x.day)}</span>` : `<span class="${x.chance >= ACADEMICS.danger ? "bad" : ""}">${studentWord(x.chance)[0].toUpperCase()}${studentWord(x.chance).slice(1)}</span>`, rate(x.player.grades), yearHtml(x.player)]))}`;
}
const ineligibleCard = () => { const l = careerTeam(C).players.filter(p => sittingFor(C, p)); return l.length ? card("Ineligible", l.map(p => `<p>${playerBtn(p)} failed his classes and can’t play ${untilText(sittingFor(C, p))}.</p>`).join("")) : ""; };
/* ---------- positions ---------- */
/* Where a player can play. For yours, buttons to practice a position or make it his own. */
function positionsCard(p, ours) {
  const at = C.season.stats[p.id]?.at ?? {}, left = p.year < 4 || C.redshirts.includes(p.id);
  const act = pos => { if (!ours || pos === p.position) return ""; const on = C.learning[p.id] === pos, ready = comfortAt(p, pos) >= SWITCH_AT, no = ready && switchProblem(C, p, pos);
    return `<span class="stack">${left || on ? `<button class="btn sm" data-a="learn" data-v="${p.id}:${on ? 0 : pos}" aria-label="${on ? "Stop practicing" : "Practice"} ${POSITION_NAMES[pos]}">${on ? "Stop" : "Practice"}</button>` : ""}${ready ? ` <button class="btn sm" data-a="switchpos" data-v="${p.id}:${pos}" ${no ? "disabled" : ""} title="${no}" aria-label="Make ${POSITION_NAMES[pos]} his position">Make his own</button>` : ""}</span>`; };
  return card("Positions", `${tbl([["Position"], ["Comfort", "How at home he is there, out of 99"], ["Plays like", "His rating at this position"], ["MIN", "Minutes there this season, when it isn’t his own position"], ...(ours ? [["", "", ""]] : [])], [1, 2, 3, 4, 5].map(pos => { const r = [POSITION_NAMES[pos], rate(comfortAt(p, pos)), rate(playsLike(p, pos)), at[pos] ? Math.round(at[pos] / 60) : "–", ...(ours ? [act(pos)] : [])]; if (pos === p.position) r.cls = "me"; return r; }))}
    <p class="small muted">Comfort comes from his size, wingspan, strength, speed, ball skills, range and what he can defend, and it grows with time there.${ours ? ` Up to ${SPOTS.practicing} players at a time can practice a new position. At a comfort of ${SWITCH_AT} you can make it his own, before a season starts.` : ""}</p>`);
}
const learnedHtml = l => (l?.length ? `<p>New positions: ${l.map(x => `${whoBtn(x)} at ${POSITION_NAMES[x.pos]}, comfort now ${rate(x.now)}`).join(", ")}.</p>` : "");
/* ---------- staff ---------- */
const payHtml = n => money(n);
function staffHtml() {
  const t = careerTeam(C), M = C.market, job = UI.hireJob, now = t.staff[job], spring = C.season.done, keys = STAFF_RATINGS[job], mail = C.inbox.filter(m => m.kind === "staff" && m.answer === null);
  const person = k => { const x = t.staff[k], ask = UI.fire === k, due = buyoutOf(x);
    return `<div class="coach"><p class="eyebrow">${STAFF_LABELS[k]}</p><p><b>${esc(x.name)}</b>${x.interim ? ' <span class="chip out">Interim</span>' : x.alum ? ' <span class="chip">Played for you</span>' : ""}</p><p class="small muted">${payHtml(x.salary)} a year, ${x.years > 0 ? `${plural(x.years, "season")} left` : "contract is up"}. ${plural(x.experience, "year")} in the job. ${x.interim ? "" : `<abbr title="${TRAITS[x.trait].what}">${TRAITS[x.trait].name}</abbr>, knows recruits in ${STATES[x.ties][0]}. ${promise(C, x)}.`}</p>
      <dl>${STAFF_RATINGS[k].map(r => `<div><dt>${words(r)}${ACTIVE_STAFF_RATINGS.has(`${k}.${r}`) ? "" : "*"}</dt><dd>${rate(x.ratings[r])}</dd></div>`).join("")}</dl>
      <div class="row">${ask ? `<span class="small">Let ${esc(x.name)} go${due ? ` and pay ${money(due)}` : ""}?</span><button class="btn sm danger" data-a="fire" data-v="${k}">Let go</button><button class="btn sm" data-a="askfire" data-v="">Keep</button>` : `<button class="btn sm" data-a="hirefor" data-v="${k}">${x.interim ? "Fill the job" : "See who’s available"}</button>${x.interim ? "" : `${x.years <= 1 ? `<button class="btn sm" data-a="extend" data-v="${k}">Extend two years, ${money(newPay(C, k))}</button>` : ""}<button class="btn sm" data-a="askfire" data-v="${k}">Let go</button>`}`}</div></div>`; };
  const cand = x => { const v = candidateView(C, x), o = { pay: 1, years: 2, ...UI.hire[x.id] }, no = hireProblem(C, x, o), from = x.from && team(x.from), salary = roundPay(o.pay * x.ask), nil = nilAfter(C, salary - now.salary);
    return `<div class="offer"><div><b>${esc(x.name)}</b>${x.alum ? ' <span class="chip">Played for you</span>' : ""} <span class="small muted">${from ? `${esc(from.school)}, ` : "Out of work, "}${plural(x.experience, "year")} in the job</span>
      <dl class="small rates">${keys.map(k => `<div><dt>${words(k)}</dt><dd>${rangeHtml(v[k])}</dd></div>`).join("")}</dl><p class="small muted">${x.met ? `${TRAITS[x.trait].name}: ${TRAITS[x.trait].what}. Knows recruits in ${STATES[x.ties][0]}. Your feel: ${promise(C, x).toLowerCase()}.` : "Interview to see the real ratings and what kind of person this is."}</p>
      <div class="row"><select class="slim" data-c="hirepay" data-v="${x.id}" id="hp-${x.id}" aria-label="Salary for ${esc(x.name)}">${opts(HIRING.offers.map(p => [p, `${money(roundPay(p * x.ask))}${p === 1 ? " (asks)" : ""}`]), o.pay)}</select><select class="slim" data-c="hireyears" data-v="${x.id}" id="hy-${x.id}" aria-label="Years for ${esc(x.name)}">${opts(HIRING.years.map(y => [y, plural(y, "year")]), o.years)}</select> <span class="small">Says yes: <b>${Math.round(100 * hireChance(C, x, o))}%</b></span></div>${no ? `<p class="small bad">${no}</p>` : `<p class="small muted">Leaves up to ${money(Math.max(0, nil))} for NIL next season.</p>`}</div>
      <div class="row">${x.met ? "" : `<button class="btn sm" data-a="interview" data-v="${x.id}" ${M.interviews ? "" : "disabled"}>Interview</button>`}<button class="btn sm primary" data-a="hire" data-v="${x.id}" ${no ? "disabled" : ""}>Offer the job</button></div></div>`; };
  const list = M.list.filter(x => x.job === job), due = buyoutOf(now);
  return `${mail.length ? card("Needs an answer", mail.map(m => `<div class="hurt"><p><b>${esc(m.title)}</b></p>${MESSAGES.staff(m)}</div>`).join("")) : ""}
    ${card("Your staff", `<div class="grid2">${STAFF_JOBS.map(person).join("")}</div><p class="small muted">Ratings run from 1 to 99, and 50 is average. Coaches can improve every summer, some far more than others, and your feel for it can be wrong. Together they cost ${money(staffSum(t))} a year.</p>`)}
    <div id="hiring">${card("Who’s available", `<label class="f"><span class="eyebrow">Job</span><select id="hirejob" data-c="hirejob">${opts(STAFF_JOBS.map(k => [k, STAFF_LABELS[k]]), job)}</select></label>
      <p class="small">Now: <b>${esc(now.name)}</b>, ${keys.map(k => `${words(k).toLowerCase()} ${rate(now.ratings[k])}`).join(", ")}, ${money(now.salary)}.${due ? ` Replacing ${esc(now.name)} also costs ${money(due)} to pay out the contract.` : ""}</p>
      <p class="small muted">${spring ? "Spring is when most people move, and new coaches arrive in time to work with your players over the summer." : "Few good people are looking during the season. More come free in the spring."} You get one offer each.</p>${list.map(cand).join("") || "<p>Nobody right now.</p>"}`, `<span class="small">Interviews left: <b>${M.interviews}</b></span>`)}</div>`;
}
/* ---------- finances ---------- */
const PRICE_WORDS = { 0.7: "Cheap", 0.85: "A little lower", 1: "Normal", 1.15: "A little higher", 1.3: "Expensive" };
function booksHtml() {
  const b = ledger(C), M = C.money, t = careerTeam(C), done = C.season.done, interest = C.season.interest[t.id], now = t.arena.price ?? 1, each = fanPrice(t), won = regularWins(C);
  const rows = (k, name) => { const list = b[k].map(([l, a, z]) => [l, money(a), money(z)]), sum = [`<b>${name}</b>`, `<b>${money(b[`${k}Total`][0])}</b>`, `<b>${money(b[`${k}Total`][1])}</b>`]; sum.cls = "me"; return [...list, sum]; };
  const cols = h => [[h], ["So far"], [done ? "Season" : "Expected", "For the whole season"]];
  const price = p => { const crowd = arenaForecast({ ...t.arena, price: p }, interest).crowd; return [PRICE_WORDS[p], `$${(each * p).toFixed(2)}`, crowd.toLocaleString("en-US"), money(crowd * each * p), p === now ? "<b>Now</b>" : `<button class="btn sm" data-a="price" data-v="${p}" aria-label="Use: ${PRICE_WORDS[p]}">Use</button>`]; };
  const deal = (d, i) => `<div class="offer"><div><b>${esc(d.name)}</b> <span class="small muted">${DEAL_KINDS[d.style].name}, ${plural(d.years, "season")}</span><dl class="small rates">${[["A year", money(d.amount)], ["National tournament bonus", money(d.bonus.cup)], ["Conference title bonus", money(d.bonus.title)]].map(([n, v]) => `<div><dt>${n}</dt><dd class="num">${v}</dd></div>`).join("")}</dl></div>${i === undefined ? "" : `<button class="btn" data-a="sponsor" data-v="${i}" aria-label="Sign with ${esc(d.name)}">Sign</button>`}</div>`;
  return `${card("This season", `<dl class="facts"><div><dt>In the fund</dt><dd class="${b.now < 0 ? "bad" : ""}">${signed(b.now)}</dd></div>${done ? "" : `<div><dt>Expected at the end</dt><dd class="${b.end < 0 ? "bad" : ""}">${signed(b.end)}</dd></div>`}${M.building ? `<div><dt>Building gifts</dt><dd>${money(M.building)}</dd></div>` : ""}${M.goal ? `<div><dt>School’s goal</dt><dd>${M.goal.wins} wins <small class="muted">${won} so far, regular season</small></dd></div>` : ""}</dl>
      <div class="grid2 keep-top">${tbl(cols("Money in"), rows("in", "Total in"))}${tbl(cols("Money out"), rows("out", "Total out"))}</div>
      <p class="small muted">What’s left over stays in the fund for building work, NIL or a bad year, up to ${money(carryMost(C))}. Anything above that goes back to the school when the season ends. Gifts only count once they’re given. Reach the school’s goal and its support grows next season.</p>`)}
    ${M.offers ? card("Sponsor offers", `<p class="small muted">The staff signed the first one for now. You can change it until the season is ten days old.</p>${M.offers.map(deal).join("")}`) : card("Sponsor", deal(M.sponsor))}
    ${card("Ticket prices", `${tbl([["Price"], ["Per fan", "The average, with student and free tickets in it"], ["Crowd", "An ordinary conference game at today’s fan interest"], ["Tickets", "Ticket money from that game"], ["", "", ""]], MONEY.prices.map(price))}<p class="small muted">Higher prices mean smaller crowds, a weaker home edge and a little less goodwill. They make most sense when you’re selling out.</p>`)}`;
}
function nilPlanHtml() {
  const M = C.money, planned = nilPlanned(C), left = nilLeft(C), list = nilChoices(C);
  return `<label class="f"><span class="eyebrow">Budget for next season</span><select id="nilnext" data-c="nilnext">${opts(list.map(v => [v, `${money(v)}${v === M.nil ? " (same as now)" : ""}`]), M.nilNext)}</select></label>
    ${planned < M.nilNext ? `<p class="bad">The school can only sign off on ${money(planned)} with what’s in the books now.</p>` : ""}
    <dl class="facts">${M.nilGift ? `<div><dt>Booster NIL money</dt><dd>+${money(M.nilGift)}</dd></div>` : ""}<div><dt>${C.spring ? "Players coming back want" : "Players with time left want"}</dt><dd>${money(nilCommitted(C))}</dd></div><div><dt>Left</dt><dd class="${left < 0 ? "bad" : ""}">${signed(left)}</dd></div></dl>
    <p class="small muted">What’s left pays to keep players who are leaning away, and then your new players. If it runs short, everyone takes a cut, and underpaid players are less happy.</p>`;
}
function nilHtml() {
  const t = careerTeam(C), M = C.money;
  const list = [...t.players].sort((a, b) => (M.deals[b.id] ?? 0) - (M.deals[a.id] ?? 0));
  return `${card("NIL for next season", nilPlanHtml())}
    ${card("This season’s deals", `<dl class="facts"><div><dt>Budget</dt><dd>${money(M.nil)}</dd></div><div><dt>Deals</dt><dd>${money(sumOf(M.deals))}</dd></div><div><dt>Free for raises</dt><dd>${money(nilSpare(C))}</dd></div></dl>
      ${tbl([["Player"], ["POS", "", ""], ["YR", "Year", "nw"], ["OVR", "Overall"], ["Deal"], ["Worth", "What he’d get on the open market"], ["Wants", "What he’d ask to come back next season"], ["Cares most about", "", "l small"]], list.map(p => { const d = M.deals[p.id] ?? 0, w = nilPrice(p); return [playerBtn(p), POSITION_NAMES[p.position], yearHtml(p), rate(p.overall), `<span class="${d < 0.8 * w ? "bad" : ""}">${money(d)}</span>`, money(w), p.year < 4 || C.redshirts.includes(p.id) ? money(C.spring?.list.find(x => x.id === p.id)?.ask ?? nilAsk(C, p)) : "–", caresName(p)]; }))}`)}`;
}
const boosterWord = m => (m >= 75 ? "Delighted" : m >= 58 ? "Happy" : m >= 42 ? "Content" : m >= 25 ? "Restless" : "Fed up");
function boostersHtml() {
  const M = C.money, s = C.season, wait = hostWait(C), cost = hostCost(C);
  const one = b => { const now = needNow(C, b), next = giftAt(b, clamp(b.mood + (b.need ? (now.met ? BOOSTERS.met : BOOSTERS.missed) : 0), 1, 99));
    return `<div class="offer"><div><b>${esc(b.name)}</b> ${rate(b.mood)} <small class="muted">${boosterWord(b.mood).toLowerCase()}</small>${b.rich ? ' <span class="chip">Very rich</span>' : ""}<p class="small muted">${b.work[0].toUpperCase() + b.work.slice(1)}. Cares about ${b.wants.map(w => WANTS[w].toLowerCase()).join(" and ")}.</p>
      ${s.done && M.settled ? "" : `<p><b>This season:</b> ${esc(needText(C, b))}${b.need ? ` <span class="small ${now.met ? "good" : "muted"}">(${now.text})</span>` : ""}</p>`}
      <dl class="small rates"><div><dt>Will help with</dt><dd>${GIVES[b.gives]}</dd></div>${s.done && M.settled ? "" : `<div><dt>As things stand, will give</dt><dd class="num">${next ? money(next) : "nothing"}</dd></div>`}</dl>
      ${b.asked ? `<p class="small ${b.asked === "yes" ? "good" : "bad"}">${b.asked === "yes" ? `Said yes to an extra ${money(extraGift(b))}.` : "Said no when you asked for more."}</p>` : ""}</div>
      <div class="row">${s.done ? "" : `<button class="btn sm" data-a="host" data-v="${b.id}" ${wait ? "disabled" : ""}>Host</button>`}${b.asked ? "" : `<button class="btn sm" data-a="askextra" data-v="${b.id}">Ask for ${money(extraGift(b))}</button>`}</div></div>`; };
  return card("Boosters", `<p class="small muted">Each booster gives at the end of the season, and how much depends on mood. Doing what they ask helps most, and pleasing one won’t satisfy the rest. You can host one every two weeks for ${money(cost)}${wait ? `, next in ${plural(wait, "day")}` : ""}. You can ask each for something extra once a season. They may say no, and asking costs goodwill either way.</p>
    ${M.boosters.map(one).join("") || "<p>Nobody is giving right now. Winning and excited fans bring new ones.</p>"}${M.building || M.nilGift ? `<dl class="facts">${M.building ? `<div><dt>Saved for building</dt><dd>${money(M.building)}</dd></div>` : ""}${M.nilGift ? `<div><dt>Saved for NIL</dt><dd>${money(M.nilGift)}</dd></div>` : ""}</dl>` : ""}`);
}
function springButton(big) {
  const sp = C.spring, cls = `btn primary${big ? "" : ""}`;
  return !sp || sp.stage === "done" ? `<button class="${cls}" data-a="nextseason">Start ${seasonLabel(C.startYear + 1)}</button>` : sp.stage === "portal" ? `<button class="${cls}" data-a="portalweek">${sp.week >= SPRING.weeks.length - 1 ? "Finish the spring" : "Next portal week"}</button>` : UI.page === "spring" ? (C.job.fired ? "" : `<button class="${cls}" data-a="openportal">Open the portal</button>`) : `<button class="${cls}" data-a="go" data-v="spring">Spring decisions</button>`;
}
function outlookCard() {
  const { players, open } = springOutlook(C), n = Object.values(open).reduce((a, b) => a + b, 0);
  return card("Next season’s roster", `${tbl([["Position"], ["Coming back", "", "l"], ["Open spots"]], [1, 2, 3, 4, 5].map(pos => [POSITION_NAMES[pos], players.filter(p => p.position === pos).sort((a, b) => b.overall - a.overall).map(p => (p.after ? `${recruitBtn(p)} ${starsHtml(p.stars)}` : `${playerBtn(p)} ${rate(p.overall)}${p.sits ? ' <span class="chip">Sits out</span>' : ""}`)).join(", ") || "–", open[pos]]))}
<p class="small muted">${C.spring.stage === "done" ? (n ? `Your staff fills the last ${plural(n, "spot")} over the summer with players nobody was chasing.` : "The roster is full.") : "Recruits who have signed are in this list. Their ratings stay hidden until they arrive."}</p>`);
}
/* Year in school, with RS for someone who has redshirted. */
const yearHtml = p => `${p.redshirted ? "RS " : ""}${YEARS[p.year]}`;
const outChip = p => (p.sits ? '<span class="chip">Sits out</span>' : C.redshirts.includes(p.id) ? '<span class="chip">Redshirt</span>' : sittingFor(C, p) ? '<span class="chip out">Ineligible</span>' : '<span class="chip out">Out</span>');
function redshirtHtml(p) {
  if (C.redshirts.includes(p.id)) return `<button class="btn sm" data-a="redshirt" data-v="${p.id}:0" aria-label="End ${esc(p.name)}’s redshirt">Sitting out</button>`;
  const no = redshirtProblem(C, p);
  return no ? `<span class="muted small" title="${esc(no)}">${p.redshirted ? "Used" : "No"}</span>` : `<button class="btn sm" data-a="redshirt" data-v="${p.id}:1" aria-label="Redshirt ${esc(p.name)}">Redshirt</button>`;
}
/* ---------- archetypes ---------- */
function archetypeHtml(p, t) {
  const a = ARCHETYPES[p.archetype], in_ = (ids, all) => ids.filter(id => all[id].suits.includes(p.archetype)), list = (ids, all, mine) => ids.map(id => (id === mine ? `<b>${all[id].name}</b>` : all[id].name)).join(", ") || "nothing in particular";
  const run = t.id === C.teamId ? C.packages : t.packages;
  return `<p>${a.what}.</p><p class="small muted">Best in ${list(in_(OFFENSE_IDS, OFFENSES), OFFENSES, run.offense)}; on defense, ${list(in_(DEFENSE_IDS, DEFENSES), DEFENSES, run.defense)}.</p>`;
}
/* What works and what doesn't about five players in the style you run, by their archetypes. `five` is in toSkills form. */
function chemistryHtml(five, run) {
  const notes = chemistry(five).notes, fits = packageFits(five), line = (good, text) => `<li class="${good ? "good" : "bad"}">${good ? "+" : "−"} <span>${text}</span></li>`;
  const who = s => { const name = s.who ?? s.p?.name; return name ? `${esc(name.split(" ").slice(1).join(" "))} (${ARCHETYPES[s.archetype].name})` : ARCHETYPES[s.archetype].name; };
  const side = (kind, title, ids, all) => {
    const plan = all[run[kind]], made = five.filter(s => plan.suits.includes(s.archetype)), best = [...ids].sort((a, b) => fits[kind](b) - fits[kind](a))[0];
    return `<h3 class="sub">${title}: ${plan.name}</h3><ul class="chem">${made.length ? line(true, `Made for this style: ${andList(made.map(who))}`) : line(false, `Nobody here is made for this style. It wants a ${andList(plan.suits.map(a => ARCHETYPES[a].name), "or")}`)}${notes.filter(n => n.side === kind).map(n => line(n.good, n.text)).join("")}</ul>
      <p class="small muted">${best === run[kind] ? "This is the best style for these five." : `These five would fit ${all[best].name} best.`}</p>`;
  };
  return side("offense", "Offense", OFFENSE_IDS, OFFENSES) + side("defense", "Defense", DEFENSE_IDS, DEFENSES);
}
/* ---------- who fits each style ---------- */
/* Why each archetype suits a style; the same archetypes as `suits` in packages.js. */
const STYLE_WHY = {
  motion: { floorGeneral: "keeps the ball moving and finds the cutter", threeAndD: "stands ready for the open three", pointForward: "gives you a second passer at forward" },
  pickAndRoll: { floorGeneral: "reads the defense off the screen", scoringGuard: "can shoot or drive when he comes off the screen", rimProtector: "sets the screen and dives to the rim" },
  fiveOut: { sharpshooter: "makes the open threes this creates", stretchFour: "pulls a big defender out of the paint", stretchBig: "pulls the center away from the rim" },
  postUp: { postScorer: "gets the ball on the block and goes to work", bruiser: "wins position down low and cleans up misses" },
  dribbleDrive: { slasher: "beats his man and gets to the rim", scoringGuard: "scores off the dribble", sharpshooter: "punishes the help when the ball is kicked out" },
  backdoor: { floorGeneral: "waits for the cut and hits it", pointForward: "passes over the top from the forward spot", sharpshooter: "keeps his defender honest, which opens the back door", stretchBig: "draws the center out so the lane is empty" },
  runAndGun: { slasher: "finishes before the defense is set", shotCreator: "can get a shot early in the clock", pest: "turns steals into fast breaks" },
  man: { twoWay: "can take the other team’s best guard", threeAndD: "locks up wings one-on-one" },
  packLine: { rimProtector: "erases drives at the basket", bruiser: "holds his ground in the paint", glassCleaner: "ends the possession with the rebound" },
  zone23: { rimProtector: "anchors the middle", sharpshooter: "can hide on defense, so his shooting stays on the floor" },
  zone131: { pest: "traps and jumps passing lanes", threeAndD: "covers ground on the wing", pointForward: "has the length and feel to play the middle" },
  switch: { twoWay: "holds up against bigger and smaller players", threeAndD: "can guard almost anyone", pointForward: "is big enough inside and mobile enough outside" },
  press122: { pest: "hounds the ball up the floor", threeAndD: "cuts off the sideline behind him" },
  press221: { pest: "leads the traps", twoWay: "traps and still gets back", rimProtector: "covers for everyone when the press is broken" },
};
/* How each style gets its shots, or what it does to theirs. */
const STYLE_HOW = {
  motion: "Everybody passes, cuts and screens until somebody is open. Shots come from anywhere and anyone, and most of them are set up by a pass.",
  pickAndRoll: "Your guard comes off a big man’s screen and reads the defense: pull up, drive, or hit the big man rolling to the rim. Two players create most of the offense.",
  fiveOut: "All five stand outside the three-point line, so the paint is empty. You get open threes, and a clear lane when somebody drives.",
  postUp: "Throw the ball to a big man on the block and let him score or draw a foul. Lots of shots at the rim and free throws, and few threes.",
  dribbleDrive: "Guards attack the gaps one after another. You get to the rim and the line, and kick out for threes when the defense helps. Few mid-range shots.",
  backdoor: "Hold the ball, pass through a big man up top, and cut behind anyone who overplays. You take your time for a layup or an open three.",
  runAndGun: "Push the ball and shoot before the defense is set. More shots, more fast breaks, and more mistakes.",
  man: "Everybody guards his own man. No big strength to lean on and no big hole to attack.",
  packLine: "Four defenders sag toward the paint. Drives and post-ups run into help, and the threes are left open.",
  zone23: "Two guard the top and three guard the baseline. It keeps big men near the rim and out of foul trouble, and gives up threes and offensive rebounds.",
  zone131: "Long arms across the middle and traps in the corners. It forces bad passes, but leaves corner threes and the boards open.",
  switch: "Trade men on every screen, so nobody comes open from three. The catch is mismatches inside.",
  press122: "Pick them up full court without gambling. They use up the shot clock getting over half court.",
  press221: "Trap them all over the court. You get steals and a fast game, and when they break it there’s a layup waiting.",
};
/* Shots out of 100 at the rim, from mid-range and from three, with that offense or against that defense: 2,500 simulated games each. */
const SHOT_MIX = { motion: [41, 25, 34], pickAndRoll: [42, 24, 34], fiveOut: [38, 20, 42], postUp: [48, 23, 29], dribbleDrive: [44, 19, 37], backdoor: [40, 23, 37], runAndGun: [41, 23, 36],
  man: [43, 23, 34], packLine: [39, 21, 40], zone23: [39, 20, 41], zone131: [40, 20, 40], switch: [45, 24, 31], press122: [43, 23, 34], press221: [44, 22, 34] };
const mixHtml = (id, ours) => `<p class="eyebrow">${ours ? "Your shots" : "Shots they take"}</p><div class="mix" role="img" aria-label="${ours ? "Your shots" : "Their shots"}: ${SHOT_MIX[id].map((n, i) => `${n}% ${["at the rim", "mid-range", "threes"][i]}`).join(", ")}">${SHOT_MIX[id].map((n, i) => `<span style="flex:${n}"><b>${n}%</b> ${["rim", "mid", "three"][i]}</span>`).join("")}</div>`;
/* The rest of what a style changes, from its numbers in packages.js. */
function styleNotes(id, all) {
  const x = all[id], ours = all === OFFENSES, say = (v, hi, more, lo, less) => (v >= hi ? more : v <= lo ? less : ""), list = ours
    ? [say(x.seconds, 0.5, "slower game", -0.6, "faster game"), say(x.turnovers, 0.05, "more turnovers", -0.05, "fewer turnovers"), say(x.offReb, 0.05, "more offensive rebounds", -0.05, "fewer offensive rebounds"), say(x.foulsDrawn, 1.05, "more free throws", 0, ""), say(x.fastBreaks, 1.2, "more fast breaks", 0, ""), say(x.energy, 1.08, "tiring", 0.96, "easy on the legs")]
    : [say(x.seconds, 0.5, "slows them down", -0.6, "speeds the game up"), say(x.turnovers, 0.1, "forces turnovers", -0.05, "forces few turnovers"), say(x.offReb, 0.1, "gives up offensive rebounds", -0.05, "strong on the boards"), say(x.fouls, 1.05, "more fouls", 0.9, "fewer fouls"), say(x.fastBreaks, 1.2, "more fast breaks both ways", 0, ""), say(x.energy, 1.08, "tiring", 0.95, "easy on the legs")];
  const text = list.filter(Boolean).join(", "), names = (ids, from) => ids.map(i => from[i].name).join(", "), good = ours ? names(x.goodAgainst, DEFENSES) : names(OFFENSE_IDS.filter(o => matchup(o, id) < 0), OFFENSES), bad = ours ? names(x.badAgainst, DEFENSES) : names(OFFENSE_IDS.filter(o => matchup(o, id) > 0), OFFENSES);
  return `${text ? `${text[0].toUpperCase()}${text.slice(1)}. ` : ""}${good ? `Good against ${good}. ` : ""}${bad ? `Struggles against ${bad}.` : ""}`;
}
/* How well a team knows a style, in words. */
const knownWord = k => (k < 35 ? "New to it" : k < 55 ? "Still learning it" : k < 75 ? "Comfortable with it" : k < 90 ? "Knows it well" : "Second nature");
const knownLine = (t, kind, id) => { const k = knows(t, kind, id, knownNow(C, t)), pts = TACTIC_POINTS.known * (k - KNOWING.usual) / 100; return `<span class="small"><span class="energy ${k < 55 ? "low" : k < 75 ? "mid" : ""}" aria-hidden="true"><i style="width:${k}%"></i></span>${knownWord(k)}: ${Math.round(k)} out of 100${Math.abs(pts) >= 0.25 ? ` <span class="${pts > 0 ? "good" : "bad"}">(${pts > 0 ? "+" : "−"}${fx(Math.abs(pts), 1)} points a game)</span>` : ""}</span>`; };
/* The best player at each position: who will probably start. */
const bestFive = t => [1, 2, 3, 4, 5].map(pos => t.players.filter(p => p.position === pos).sort((a, b) => b.overall - a.overall)[0]).filter(Boolean);
/* Your starters and the next team's, for the sliders; null with no game to come. */
function nextMatchup() {
  const t = careerTeam(C), next = nextGame(C); if (!next) return null; const mine = C.orders.starters.map(id => t.players.find(p => p.id === id)).filter(Boolean);
  return { us: mine.length === 5 ? mine : bestFive(t), them: bestFive(team(next.home === t.id ? next.away : next.home)) };
}
/* What your staff would set against the next team. */
const staffDials = () => { const m = nextMatchup(), fits = m && dialFits(m.us, m.them); return Object.fromEntries(DIAL_KEYS.map(k => [k, fits ? DIAL_LEAN[k] * fits[k] : 0])); };
/* You're setting them yourself from here, starting with what the staff had. */
function takeDials() {
  if (!C.orders.auto) return; const { stars, ...style } = Object.fromEntries(Object.entries(staffDials()).map(([k, v]) => [k, Math.round(v) || 0]));
  Object.assign(C.orders, { auto: false, stars, style: { ...C.orders.style, ...style } });
}
/* Which way a slider should go in this matchup, why, and what the setting is worth. */
function dialHint([k, , low, high], v, us, them, staff = false) {
  const fit = dialFits(us, them)[k], up = fit > 0; if (Math.abs(fit) < 0.3) return '<p class="small muted">Doesn’t matter much in this matchup.</p>';
  const pts = TACTIC_POINTS.dial * v * fit, why = dialReasons(k, us, them, up), because = [why.own.length ? `your ${andList(why.own)}` : "", why.theirs.length ? `their ${andList(why.theirs)}` : ""].filter(Boolean).join(", and ");
  return `<p class="small"><b>${up ? high : low}</b> suits this matchup${because ? `: ${because}` : ""}. <span class="${Math.abs(pts) < 0.05 ? "muted" : pts > 0 ? "good" : "bad"}">${staff ? "Your staff’s setting" : "Your setting"}: ${Math.abs(pts) < 0.05 ? "even" : `${pts > 0 ? "+" : "−"}${fx(Math.abs(pts), 1)} points`}</span></p>`;
}
/* What a style asks of your lineup, from `fit` in packages.js. */
const TRAIT_NAMES = { spacing: "three-point shooting", bigSpacing: "big men who shoot threes", post: "big men who score inside", drive: "guards and wings who finish and handle the ball", finishing: "finishing", playmaking: "guards who pass and handle the ball", passing: "passing",
  perimeter: "perimeter defense", interior: "interior defense", rimProtection: "big men who block shots", steals: "steals", defRebounding: "defensive rebounding", bigsOnPerimeter: "big men who can guard the perimeter", guardsInside: "guards who can defend inside" };
const styleGuide = (t, id, all) => `<p>${STYLE_HOW[id]}</p>${mixHtml(id, all === OFFENSES)}<p class="small">${styleNotes(id, all)}</p><p class="small muted">What helps most: ${andList(Object.entries(all[id].fit).sort((a, b) => b[1] - a[1]).map(([k]) => TRAIT_NAMES[k]))}.</p><ul class="fits">${all[id].suits.map(a => {
  const mine = t.players.filter(p => p.archetype === a).sort((x, y) => y.overall - x.overall);
  return `<li><b>${ARCHETYPES[a].name}</b> ${STYLE_WHY[id][a]}.<br><small class="muted">${mine.length ? `You have: ${mine.map(p => `${playerBtn(p)} ${p.overall}`).join(", ")}` : "You don’t have one"}</small></li>`; }).join("")}</ul>`;
function styleGuideHtml(t) {
  const now = (title, id, all) => `<div><h3 class="sub">${title}: ${all[id].name}</h3>${styleGuide(t, id, all)}</div>`, rest = (ids, all, mine) => ids.filter(id => id !== mine).map(id => fold(`style-${id}`, all[id].name, styleGuide(t, id, all))).join("");
  return card("How each style works, and who fits it", `<div class="grid2">${now("Offense", C.packages.offense, OFFENSES)}${now("Defense", C.packages.defense, DEFENSES)}</div>
    <div class="grid2"><div><h3 class="sub">Other offenses</h3>${rest(OFFENSE_IDS, OFFENSES, C.packages.offense)}</div><div><h3 class="sub">Other defenses</h3>${rest(DEFENSE_IDS, DEFENSES, C.packages.defense)}</div></div>`);
}
/* What makes each archetype: the ratings he is usually strongest and weakest in for his position. */
function archetypeGuideHtml(t) {
  const rows = ARCHETYPE_IDS.map(id => {
    const a = ARCHETYPES[id], all = Object.entries({ ...a.shift, ...a.body }).filter(([k]) => k !== "usage" && k !== "threeTendency").sort((x, y) => y[1] - x[1]), named = list => andList(list.map(([k]) => RATING_NAMES[k].toLowerCase().replace("iq", "IQ").replace("three-point", "three-point shooting")));
    const styles = (ids, from) => ids.filter(x => from[x].suits.includes(id)).map(x => from[x].name), fits = [...styles(OFFENSE_IDS, OFFENSES), ...styles(DEFENSE_IDS, DEFENSES)], mine = t.players.filter(p => p.archetype === id).sort((x, y) => y.overall - x.overall);
    return `<li><b>${a.name}</b> <span class="small muted">${Object.keys(a.at).map(x => POSITION_NAMES[x]).join(", ")}</span><br>${a.what}.<br><small>Ratings that matter: ${named(ARCHETYPE_KEYS[id].map(k => [k]))}. Weaker: ${named(all.filter(x => x[1] < 0).slice(-2).reverse())}.</small><br><small>Fits: ${fits.join(", ")}.</small><br><small class="muted">${mine.length ? `You have: ${mine.map(p => `${playerBtn(p)} ${p.overall}`).join(", ")}` : "You don’t have one"}</small></li>`; });
  return fold("archetypes", "What makes each archetype", `<p class="small muted">The ratings that matter have a ★ on each player’s page. Weaker means lower than usual for his position.</p><ul class="fits cols">${rows.join("")}</ul>`, "card");
}
/* ---------- momentum ---------- */
const momentumWord = m => (m >= 65 ? "Rolling" : m >= 55 ? "Building" : m > 45 ? "Steady" : m > 35 ? "Wobbling" : "Slumping");
const momentumHtml = id => { const m = C.season.momentum[id] ?? 50; return `${rate(Math.round(m))} <small class="muted">${momentumWord(m).toLowerCase()}</small>`; };
const preseasonRank = id => PRESEASON().get(id);
function PRESEASON() {
  const key = `${C.id}|${C.startYear}`;
  if (PRESEASON.key !== key) { PRESEASON.key = key; PRESEASON.at = preseasonRanks(C); }
  return PRESEASON.at;
}
function formCard() {
  const t = careerTeam(C), cap = t.players.find(p => p.id === captainOf(C)), before = preseasonRank(t.id), now = rankMap().at.get(t.id), games = myGames(C).length;
  const list = [...t.players].sort((a, b) => b.ratings.leadership - a.ratings.leadership);
  const read = games < 8 ? "Too early to say how this team measures up." : before - now >= 25 ? "You’re doing far better than the roster said you would." : before - now >= 10 ? "You’re ahead of expectations." : now - before >= 25 ? "You’re well short of what the roster promised." : now - before >= 10 ? "You’re behind expectations." : "You’re about where the roster said you’d be.";
  return card("Momentum and captain", `<div class="grid2"><div><dl class="facts"><div><dt>Momentum</dt><dd>${momentumHtml(t.id)}</dd></div><div><dt>Reputation</dt><dd>${rate(reputation(t))}</dd></div><div><dt>Before the season</dt><dd>${ordinal(before)}</dd></div><div><dt>Now</dt><dd>${ordinal(now)}</dd></div></dl><p class="small">${read}</p></div>
    <div><label class="f"><span class="eyebrow">Captain</span><select id="captain" data-c="captain">${opts([["", "Let the staff pick"], ...list.map(p => [p.id, `${p.name}, leadership ${p.ratings.leadership}`])], C.captain ?? "")}</select></label><p class="small muted">${C.captain || !cap ? "" : `The staff picked ${esc(cap.name)} (${cap.ratings.leadership}). `}A good captain keeps a hot streak going and ends a slump sooner. He has to play 20 minutes a game to lead at his best.</p></div></div>`);
}
function surpriseCards() {
  if (C.season.games.length < 1800) return "";  // about ten games each
  const list = surprises(C).filter(x => Math.min(x.before, x.now) <= 150).sort((a, b) => b.moved - a.moved);
  const show = (title, rows) => card(title, tbl([["Team", "", "l"], ["Record"], ["Before"], ["Now"]], rows.map(x => [teamBtn(team(x.id)), rec(x.id), x.before, x.now])));
  return `<div class="grid2">${show("Surprise teams", list.slice(0, 6))}${show("Falling short", list.slice(-6).reverse())}</div>`;
}
function venueLine(g) {  // for a game still to come
  if (g.neutral) return "";
  const t = team(g.home), f = arenaForecast(t.arena, C.season.interest[t.id]);
  return `<p class="small">${esc(t.arena.name)}, ${t.arena.seats.toLocaleString("en-US")} seats. Expect about ${round50(f.crowd).toLocaleString("en-US")} and a ${crowdWord(f.edge).toLowerCase()} building.</p>`;
}
const energyWord = e => (e >= 1.12 ? "Exhausting" : e > 1.02 ? "Tiring" : e < 0.98 ? "Easy" : "Normal");
const STYLE_DIALS = [["pace", "Pace", "Slower", "Faster", "More possessions help the better team; fewer keep an underdog close. Playing fast is tiring."], ["pressure", "Defensive aggression", "Sit back", "Pressure", "Forces turnovers, but commits fouls, leaves openings at the rim and tires your players."],
  ["crashBoards", "Crash the boards", "Get back", "Crash", "More second chances, more fast breaks against you."], ["threes", "Three-point volume", "Fewer", "More", "Threes make results swing more."]];
const ORDER_DIALS = [["stars", "Lean on your stars", "Share it", "Feed them", "Best scorers shoot more, but the defense can key on them."], ["depth", "Rotation", "Short bench", "Go deep", "Deeper rotations stay fresh but give minutes to lesser players."],
  ["foulCaution", "Foul trouble", "Trust them", "Sit them", "Sitting players early saves them for the end."]];
const STAT_COLS = {
  stats: [["GP", "Games", x => x.gp], ["MIN", "Minutes", x => fx(x.min)], ["PTS", "Points", x => `<b>${fx(x.pts)}</b>`], ["REB", "Rebounds", x => fx(x.reb)], ["AST", "Assists", x => fx(x.ast)], ["STL", "Steals", x => fx(x.stl)], ["BLK", "Blocks", x => fx(x.blk)], ["TO", "Turnovers", x => fx(x.tov)], ["PF", "Fouls", x => fx(x.pf)], ["FG%", "Field goal %", x => px(x.fg)], ["3P%", "Three-point %", x => px(x.tp)], ["FT%", "Free throw %", x => px(x.ft)]],
  advanced: [["TS%", "True shooting: points per shooting chance, free throws included", x => px(x.ts)], ["eFG%", "Effective field goal %: threes count half again", x => px(x.efg)], ["USG%", "Usage: share of the team’s plays he finished while playing", x => px(x.usg)], ["OR%", "Share of available offensive rebounds", x => px(x.orbp)], ["DR%", "Share of available defensive rebounds", x => px(x.drbp)],
    ["AST%", "Share of teammates’ baskets he assisted", x => px(x.astp)], ["STL%", "Steals per 100 possessions", x => px(x.stlp)], ["BLK%", "Share of opponents’ two-pointers blocked", x => px(x.blkp)], ["TO%", "Turnovers per 100 plays", x => px(x.tovp)], ["+/−", "Team margin with him on the floor, per game", x => (x.pm > 0 ? "+" : "") + fx(x.pm).replace("-", "−")],
    ["LATE", "Points this season in the last five minutes, or overtime, of games within five", x => x.late], ["L-FG", "Field goals at those times", x => x.lateShots]],
};
const TEAM_STATS = [["pts", "Points", fx, true], ["opp", "Points allowed", fx, false], ["pace", "Possessions", fx, true], ["ortg", "Points per 100 possessions", fx, true], ["drtg", "Allowed per 100 possessions", fx, false], ["efg", "Effective field goal %", px, true], ["oppEfg", "Opponents’ effective field goal %", px, false],
  ["tov", "Turnover rate", px, false], ["oppTov", "Turnovers forced", px, true], ["orb", "Offensive rebound %", px, true], ["drb", "Defensive rebound %", px, true], ["ftr", "Free throws per 100 shots", px, true], ["threes", "Share of shots that are threes", px, true], ["tp", "Three-point %", px, true], ["ft", "Free throw %", px, true]];
const rankRow = (x, n) => { const t = team(x.id), r = [n, teamBtn(t), rec(t.id), rec(t.id, true), (x.net > 0 ? "+" : "") + fx(x.net).replace("-", "−")]; if (t.id === C.teamId) r.cls = "me"; return r; };
function matchupText(us, mineP, them, theirs) {
  const line = (a, o, b, d) => { const [cls, word] = [["bad", "a bad matchup"], ["muted", "an even matchup"], ["good", "a good matchup"]][matchup(o, d) + 1]; return `<p class="small">${a} ${OFFENSES[o].name} against ${b} ${DEFENSES[d].name}: <b class="${cls}">${word}</b> for the offense</p>`; };
  return `<div class="match">${line("Your", mineP.offense, `${esc(them.school)}’s`, theirs.defense)}${line(`${esc(them.school)}’s`, theirs.offense, "your", mineP.defense)}</div>`;
}
/* ---------- planning the schedule ---------- */
const TIER_WORDS = ["", "the best teams in the country", "good teams", "teams from everywhere"];
/** A November tournament: where everybody finished, or who's in it. */
function eventHtml(e) {
  const done = Object.keys(e.places).length, games = C.season.games.filter(g => g.event === e.id), order = done ? [...e.teams].sort((a, b) => e.places[a] - e.places[b]) : e.teams;
  const mark = (rows, ids) => rows.map((r, i) => { if (ids[i].includes(C.teamId)) r.cls = "me"; return r; });
  return `<p class="small muted">${STATES[e.state][0]}, ${dateOf(C, e.day)} to ${dateOf(C, e.day + 2)}. Everyone plays three games.</p>${tbl([[done ? "Place" : "Seed"], ["Team", "", "l"], ["Record"]], mark(order.map((id, i) => [i + 1, ranked(id) + teamBtn(team(id)), rec(id)]), order.map(id => [id])))}
    ${games.length ? tbl([["Round"], ["Winner", "", "l"], ["Loser", "", "l"], ["Score", "", "nw"]], mark(games.map(g => { const w = g.homeScore > g.awayScore; return [g.round, teamBtn(team(w ? g.home : g.away)), teamBtn(team(w ? g.away : g.home)), `<button class="lnk" data-a="box" data-v="${g.id}">${Math.max(g.homeScore, g.awayScore)}–${Math.min(g.homeScore, g.awayScore)}</button>`]; }), games.map(g => [g.home, g.away]))) : ""}`;
}
/* All of November's tournaments, one at a time. */
function earlyCard() {
  const list = C.season.events ?? []; if (!list.length) return ""; const e = list.find(x => x.id === UI.early) ?? list.find(x => x.teams.includes(C.teamId)) ?? list[0];
  return card("November tournaments", `<h3>${esc(e.name)}</h3>${e.champion ? `<p class="champ">${swatch(team(e.champion))}<b>${esc(team(e.champion).school)}</b> won it</p>` : ""}${eventHtml(e)}`, `<label class="f"><span class="vh">November tournament</span><select id="early" data-c="early">${opts(list.map(x => [x.id, `${x.name}${x.teams.includes(C.teamId) ? " (yours)" : ""}`]), e.id)}</select></label>`);
}
const feeText = v => (v > 0 ? `+${money(v)}` : v < 0 ? `−${money(-v)}` : "");
const PLAN_LISTS = {
  rivals: ["Rivals and old schools", () => new Set([...rivalsOf(C.league, C.teamId).map(r => r.id), ...C.job.was.map(w => w.teamId)])], near: ["Near you", t => milesBetween(t.place, careerTeam(C).place) < 200],
  top: ["Top 25", (t, n) => n <= 25], good: ["26 to 100", (t, n) => n > 25 && n <= 100], middle: ["101 to 200", (t, n) => n > 100 && n <= 200], low: ["201 to 300", (t, n) => n > 200 && n <= 300], last: ["301 and below", (t, n) => n > 300],
};
function planHtml() {
  const w = wishesOf(C), me = careerTeam(C), ranks = preseasonRanks(C), room = planRoom(C), e = C.season.events.find(x => x.teams.includes(C.teamId)), [, pick] = PLAN_LISTS[UI.planList], set = UI.planList === "rivals" ? pick() : null, q = UI.planFind.trim().toLowerCase();
  const list = C.league.teams.filter(t => t !== me && t.conferenceId !== me.conferenceId && (q ? t.school.toLowerCase().includes(q) : set ? set.has(t.id) : pick(t, ranks.get(t.id)))).sort((a, b) => ranks.get(a.id) - ranks.get(b.id)), asked = new Map(w.games.map(g => [g.opp, g.site])), SITES = { home: "Home", away: "Away", neutral: "Neutral" };
  const ask = (t, site) => { const a = askGame(C, t.id, site); return `<button class="btn sm" data-a="wish" data-v="${t.id}:${site}" ${a.yes && room ? "" : "disabled"} title="${esc(a.why || (room ? "" : "Your schedule is full."))}" aria-label="${SITES[site]} game with ${esc(t.school)}">${SITES[site]}${a.yes && a.fee ? ` <small>${feeText(a.fee)}</small>` : ""}</button>`; };
  return `${card("Your non-conference schedule", `<p>Choose a November tournament and who you play, until your first game. The staff fills the rest. Harder schedules impress the selection committee, and the school expects fewer wins. Right now it wants <b>${C.money.goal.wins}</b>.</p>
      <label class="f"><span class="eyebrow">November tournament</span><select id="planevent" data-c="wishevent">${opts([["any", e && w.event === "any" ? `Let the organizers decide (${e.name})` : w.event === "any" ? "Let the organizers decide (nobody asked)" : "Let the organizers decide"], ["", "Stay home"], ...eventChoices(C).filter(x => x.wants).map(x => [x.id, `${x.name}, ${STATES[x.state][0]}: ${TIER_WORDS[x.tier]}`])], w.event ?? "")}</select></label>
      ${w.games.length ? `<h3>Games you’ve set</h3>${w.games.map(g => { const t = team(g.opp); return `<div class="row"><span>${teamBtn(t)} <span class="small muted">${SITES[g.site].toLowerCase()}, No. ${ranks.get(t.id)}</span></span><button class="btn sm" data-a="unwish" data-v="${t.id}" aria-label="Cancel ${esc(t.school)}">Cancel</button></div>`; }).join("")}` : ""}<p class="small muted">${room ? `Room for ${plural(room, "more game")}.` : "Your schedule is full."}</p>`)}
    ${card("Find opponents", `<div class="grid2 keep"><label class="f"><span class="eyebrow">Show</span><select id="planlist" data-c="planlist">${opts(Object.entries(PLAN_LISTS).map(([k, x]) => [k, x[0]]), UI.planList)}</select></label><label class="f"><span class="eyebrow">Or find a school</span><input type="text" id="planfind" data-c="planfind" value="${esc(UI.planFind)}" autocomplete="off"></label></div>
      ${list.length ? tbl([["School"], ["Game", "Money shown is what you’d be paid, or pay them", "l"]], list.map(t => [`${teamBtn(t)}<br><small class="muted">No. ${ranks.get(t.id)}, ${esc(confOf(t).name)}, ${(10 * Math.round(milesBetween(t.place, me.place) / 10)).toLocaleString("en-US")} miles</small>`, asked.has(t.id) ? `<span class="good">Set, ${SITES[asked.get(t.id)].toLowerCase()}</span>` : `<span class="stack left sites">${Object.keys(SITES).map(x => ask(t, x)).join("")}</span>`])) : "<p>No school matches.</p>"}<p class="small muted">${list.length ? `${plural(list.length, "school")}. ` : ""}A plus is money they pay you to visit. A minus is what you’d pay them.</p>`)}`;
}
const planCard = () => (canPlan(C) ? card("Before the season", `<p>You can still choose a November tournament and your non-conference opponents.</p><button class="btn" data-a="openplan">Choose opponents</button>`) : "");
/* Year and potential under a name, where a phone has no room for the columns. */
const yearLine = p => { const v = potentialOf(C, p); return `<small class="only-sm muted yearline">${yearHtml(p)}${v ? `, could be ${v.low === v.high ? v.low : `${v.low}–${v.high}`}` : ""}</small>`; };
/* ---------- home ---------- */
/** News knows who it's about when his name alone wouldn't say. */
const newsText = n => (n.who ? esc(n.text).replace(esc(n.who.name), () => whoBtn(n.who)) : esc(n.text));
const HOME_VIEWS = {
  today() {
    const s = C.season, next = nextGame(C), hurt = hurtList(C);
    return `${s.done ? seasonOver() : next ? nextCard(next) : card("Next game", `<p>${s.selection ? "Your season is over, but the tournaments play on." : s.standings ? "You’re out of the conference tournament. The national brackets come out once every league has a champion." : "Your regular season is over. Conference tournaments start soon."}</p>`)}
      ${C.news.length || C.history.length ? "" : card("Welcome", `<p>Welcome, Coach ${esc(C.coach)}. Set your lineup and tactics, then play your first game.</p>`)}${inboxCard()}${planCard()}${showCard()}${hurt.length ? card("Injuries", hurt.map(hurtHtml).join("")) : ""}${ineligibleCard()}`;
  },
  team() {
    const t = careerTeam(C), last = myGames(C).slice(-5).reverse();
    return `${formCard()}<div class="grid2"><div>${last.length ? card("Last games", tbl(GAME_COLS, last.map(g => gameRow(g)))) : ""}${card("Rivals", `${rivalsTable(C.teamId)}<p class="small muted">Close games, tournament meetings and fights over recruits heat a rivalry up. Time cools it. Rival games draw bigger crowds, and fans and boosters care more who wins.</p>`)}</div>
      ${card(esc(confOf(t).name), standingsTable(confOf(t), 8), '<button class="lnk small" data-a="go" data-v="standings">All standings</button>')}</div>`;
  },
  news() {
    return card("News", C.news.length ? `<ul class="news">${C.news.map(n => `<li><span class="num muted">${dateOf(C, n.day)}</span><span class="${n.good === true ? "good" : n.good === false ? "bad" : ""}">${newsText(n)}${n.game !== undefined ? ` <button class="lnk small nw" data-a="box" data-v="${n.game}">Box score</button>` : ""}</span></li>`).join("")}</ul>` : "<p>Nothing yet. News starts with the season.</p>");
  },
  job() { return jobCard(); },
};
/* ---------- your job ---------- */
function jobCard() {
  const x = C.job, p = jobPace(C), done = C.season.done; return card("Your job", `<dl class="facts"><div><dt>Job security</dt><dd>${rate(x.security)} <small class="muted">${jobWord(x.security).toLowerCase()}</small></dd></div><div><dt>Your name</dt><dd><abbr title="What other schools think of you as a coach">${rate(x.name)}</abbr></dd></div>${p.goal ? `<div><dt>The school’s goal</dt><dd>${plural(p.goal, "win")}</dd></div><div><dt>${done ? "You won" : "On pace for"}</dt><dd>${done ? p.won : p.pace}</dd></div>` : ""}</dl>
    <p class="small muted">The school judges you after every season: regular-season wins against its goal, your conference tournament and the national one. New coaches get two years.</p>`);
}
function jobOffersCard() {
  const x = C.job, sp = C.spring; if (!x.offers || sp?.stage !== "talks") return "";
  return card(x.fired ? "You’ve been let go" : "Other schools want you", `<p>${x.fired ? "Pick your next job. The spring goes on once you have." : "Take one now, or stay here. Offers end when the portal opens."}</p>${x.offers.map(o => { const t = team(o.id), sure = UI.confirmJob === o.id, l = [["Conference", esc(confOf(t).name)], ["Reputation", rate(reputation(t))], ["Record", rec(t.id)], ["Team rating", rate(Math.round(rosterStrength(t)))], ["Academics", rate(academicsOf(t))], ["Arena", `${t.arena.seats.toLocaleString("en-US")} seats`], ["Budget", money(BUDGET_OF(t))], ["Your salary", money(o.pay)]];
    return `<div class="hurt"><p class="big">${teamBtn(t)}</p><dl class="facts">${l.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl><div class="row">${sure ? `<b>Leave ${esc(careerTeam(C).school)} for good?</b><button class="btn primary" data-a="takejob" data-v="${o.id}">Yes, take the job</button><button class="btn" data-a="askjob" data-v="">No</button>` : `<button class="btn" data-a="askjob" data-v="${o.id}">Take this job</button>`}</div></div>`; }).join("")}<p class="small muted">You bring your name and what recruits think of you. Your players and staff stay, though recruits who know you well may follow.</p>`);
}
const grudgeLine = id => grudges(C, id).slice(0, 3).map(x => `<p><b>${playerBtn(x.player)}</b> ${x.how === "left" ? "left you for them" : "turned you down to play there"}.</p>`).join("");
const BUDGET_OF = t => usualYear(C.league, t).budget;
/** Something extra about an opponent: your old school, or an old assistant of yours. */
function pastLine(id) {
  const w = C.job.was.find(y => y.teamId === id), t = treeAt(C, id); return `${w ? `<p><b>Your old school.</b> You coached there ${w.from === w.to ? `in ${seasonLabel(w.from)}` : `from ${w.from} to ${w.to + 1}`}${w.fired ? ", and they let you go" : ", and they haven’t forgiven you"}.</p>` : ""}${t ? `<p><b>${esc(t.name)}</b> coaches them now. He was your ${STAFF_LABELS[t.was].toLowerCase()}.</p>` : ""}`;
}
/* The pregame show: where it is this week, who they pick, and how they did. */
function showBody(w) {
  const d = w.done, home = team(w.home), away = team(w.away); return `<p class="big">${ranked(w.away)}${teamBtn(away)} at ${ranked(w.home)}${teamBtn(home)}</p><p class="muted">${dateOf(C, w.day)}, live from ${esc(home.school)}${d ? `. ${esc(team(d.won).school)} won ${Math.max(d.home, d.away)}–${Math.min(d.home, d.away)}` : ""}</p>
    <ul class="plain">${w.why.map(x => `<li>${esc(x)}</li>`).join("")}</ul><p class="eyebrow">The picks</p><p>${w.picks.map(p => `<span><b>${p.name}</b> <span class="small muted">${p.was}</span>: ${esc(team(p.pick).school)}${d ? (p.pick === d.won ? ' <span class="good">✓</span>' : ' <span class="bad">✗</span>') : ""}</span>`).join("<br>")}</p>`;
}
function showCard() {
  const w = C.season.show; if (!w || C.season.standings) return ""; const n = C.season.panel, ours = w.home === C.teamId || w.away === C.teamId;
  const body = `${showBody(w)}${n ? `<p class="small muted">The panel is ${n.right}–${n.wrong} this season.</p>` : ""}`; return ours ? card(SHOW.name, body, '<span class="chip">Your game</span>') : `<section class="card">${fold("showcard", `${SHOW.name}: ${esc(team(w.away).school)} at ${esc(team(w.home).school)}`, body)}</section>`;
}
const guestsLine = g => { const l = Object.entries(C.recruiting.board).filter(([, b]) => b.visit?.game === g.id).map(([id]) => findRecruit(C, id)).filter(Boolean); return l.length ? `<p><b>On campus:</b> ${l.map(r => `${recruitBtn(r)} ${starsHtml(r.stars)}`).join(", ")}</p>` : ""; };
function nextCard(g) {
  const t = careerTeam(C), home = g.home === t.id, opp = team(home ? g.away : g.home), x = teamSeason(C.season, opp.id), best = [...opp.players].sort((a, b) => b.overall - a.overall).slice(0, 3);
  return card("Next game", `<div class="grid2"><div><p class="big">${g.neutral ? "vs" : home ? "vs" : "at"} ${ranked(opp.id)}${teamBtn(opp)}</p><p class="muted">${dateOf(C, g.day)}, ${g.neutral ? "neutral floor" : home ? "at home" : "away"}${g.round ? `, ${esc(cupName(C, g.cup ?? g.event))} ${g.round}` : ""}</p>
    ${C.season.show?.game === g.id ? `<p><span class="chip">${SHOW.name}</span> The whole country is watching.</p>` : ""}${pastLine(opp.id)}${grudgeLine(opp.id)}${C.season.seniors?.game === g.id && seniorsOf(C).length ? `<p><span class="chip">Senior night</span> ${seniorsOf(C).map(p => esc(p.name)).join(", ")}</p>` : ""}${guestsLine(g)}${venueLine(g)}<dl class="facts"><div><dt>Record</dt><dd>${rec(opp.id)}</dd></div><div><dt>National rank</dt><dd>${rankMap().at.get(opp.id)}</dd></div><div><dt>Momentum</dt><dd>${momentumHtml(opp.id)}</dd></div>${x ? `<div><dt>Scoring</dt><dd>${fx(x.pts, 0)}–${fx(x.opp, 0)}</dd></div>` : ""}</dl></div>
    <div><p class="eyebrow">Watch out for</p>${best.map(p => `<p>${playerBtn(p)} <span class="small muted">${POSITION_NAMES[p.position]}</span> ${rate(p.overall)}</p>`).join("")}</div></div>${matchupText(t, C.packages, opp, opp.packages)}`, '<button class="lnk small" data-a="go" data-v="tactics">Change tactics</button>');
}
function hurtHtml({ player: p, status: s, advice: a, plays, choice }) {
  const left = s.lingering ? "back, but it could flare up" : s.injury.severity === "season" ? "out for the season" : s.daysLeft > 10 ? `about ${Math.round(s.daysLeft / 7)} weeks left` : `${plural(s.daysLeft, "day")} left`;
  return `<div class="hurt"><p>${playerBtn(p)} ${POSITION_NAMES[p.position]} ${rate(p.overall)} <span class="muted">${esc(s.injury.kind)}, ${left}</span></p>${s.canPlay ? `<p class="small">Playing costs him ${plural(s.penalty, "point")} off every skill. The trainer puts the chance of hurting it again at ${a.risk < 0.01 ? "under 1%" : `about ${Math.round(100 * a.risk)}%`} and says: <b>${a.play ? "play him" : "sit him"}</b>.${choice ? "" : " He’ll do that unless you decide."}</p>
    ${seg("callhurt", [[`${p.id}:1`, "Play"], [`${p.id}:0`, "Sit"]], `${p.id}:${plays ? 1 : 0}`, `${p.name}: play or sit`)}` : '<p class="small bad">Can’t play.</p>'}</div>`;
}
function standingsTable(c, n = 99) {
  const order = conferenceStandings(c, C.season), at = order.indexOf(C.teamId), rows = order.map((id, i) => { const r = [String(i + 1), ranked(id) + teamBtn(team(id)), rec(id, true), rec(id)]; if (id === C.teamId) r.cls = "me"; return r; });
  return tbl([["#"], ["Team", "", "l"], ["Conf."], ["All"]], at >= n ? [...rows.slice(0, n - 1), rows[at]] : rows.slice(0, n));
}
function bracketHtml(cup) {
  const line = (e, won, score) => `<div class="bt ${won ? "won" : ""} ${e?.teamId === C.teamId ? "me" : ""}">${e ? `<span class="num muted">${e.seed}</span>${teamBtn(team(e.teamId))}` : '<span class="muted">To be decided</span>'}<span class="num">${score ?? ""}</span></div>`;
  const games = new Map(C.season.games.filter(g => g.cup === cup.id).map(g => [g.id, g]));
  const show = g => { const r = games.get(g.game), sc = id => (r.home === id ? r.homeScore : r.awayScore); return `<div class="bm">${line(g.a, g.winner === g.a.teamId, sc(g.a.teamId))}${line(g.b, g.winner === g.b.teamId, sc(g.b.teamId))}<button class="lnk tiny" data-a="box" data-v="${g.game}">Box score${r.overtimes ? " (OT)" : ""}</button></div>`; };
  const due = cup.champion ? [] : cupPairs(cup), dueRound = cup.champion ? null : cupRound(cup).name, pend = ([a, b]) => `<div class="bm">${line(a)}${line(b)}<span class="tiny muted">${dateOf(C, cupRound(cup).day)}</span></div>`;
  const inPart = g => cup.id !== "national" ? true : UI.region === "playin" ? g.round === "Play-In" : UI.region === "final" ? g.region === null : g.region === +UI.region && g.round !== "Play-In";
  // Before the play-in games, the first round shows each open place as "one team or the other".
  const side = slot => slot.length === 1 ? line(slot[0]) : `<div class="bt ${slot.some(e => e.teamId === C.teamId) ? "me" : ""}"><span class="num muted">${slot[0].seed}</span><span>${slot.map(e => teamBtn(team(e.teamId))).join(" or ")}</span><span></span></div>`;
  const opening = dueRound === "Play-In" ? cup.slots.flatMap((slot, i) => i % 2 || slot[0].region !== +UI.region ? [] : [`<div class="bm">${side(slot)}${side(cup.slots[i + 1])}<span class="tiny muted">${dateOf(C, cup.rounds[0].day)}</span></div>`]) : [];
  const names = cup.id !== "national" ? cup.rounds.map(r => r.name) : UI.region === "playin" ? ["Play-In"] : UI.region === "final" ? ["National Semifinal", "National Championship"] : cup.rounds.slice(0, 4).map(r => r.name);
  const cols = names.map((name, i) => { const list = cup.games.filter(g => g.round === name && inPart(g)).map(show), wait = dueRound === name && (cup.id !== "national" || dueRound === "Play-In" || cup.rounds[cup.round].name === name)
      ? due.filter(([a, b]) => inPart({ round: name, region: a.region === b.region ? a.region : null })).map(pend) : i === 0 && names.length === 4 ? opening : [];
    return `<div class="bcol"><h3>${name}</h3><div>${[...list, ...wait].join("") || '<p class="small muted" style="margin:0 0 auto">Not set yet</p>'}</div></div>`; });
  return `<div class="bracket" tabindex="0">${cols.join("")}</div>`;
}
function seasonOver() {
  const cup = myCup(C), s = C.season, conf = careerTeam(C).conferenceId, champ = team(s.cups.national.champion);
  return card("Season over", `<p class="big">${rec(C.teamId)}</p><p>${ordinal(s.standings[conf].indexOf(C.teamId) + 1)} in the ${esc(confOf(careerTeam(C)).name)}${s.cups[conf].champion === C.teamId ? ", and conference tournament champions" : ""}. ${cup ? `${esc(cup.name)}: ${cupResult(cup, C.teamId).toLowerCase()}.` : "No postseason tournament."}</p>
    <p>${teamBtn(champ)} won the national title.</p><p class="small muted">Spring comes first: players decide whether to stay, enter the draft or transfer. Then an offseason to improve, and a new class.</p>${springButton(true)}`);
}
/* ---------- history ---------- */
const bookTeam = id => (team(id) ? teamBtn(team(id)) : "–");
const bookWho = x => whoBtn(x);
const LEADERS = { pts: ["Points", "PTS"], reb: ["Rebounds", "REB"], ast: ["Assists", "AST"], stl: ["Steals", "STL"], blk: ["Blocks", "BLK"], tpm: ["Threes made", "3PM"], gp: ["Games", "GP"] };
const awardRows = a => [...Object.keys(AWARD_NAMES).filter(k => a[k]).map(k => [AWARD_NAMES[k], a[k]]), ...(a.conf.player ? [[`${confName(a.conf.id)} Player of the Year`, a.conf.player]] : [])];
const awardLine = x => `${fx(x.pts)} pts, ${fx(x.reb)} reb, ${fx(x.ast)} ast`;
const markMine = (rows, list, id = C.teamId) => rows.map((r, i) => { if (list[i].teamId === id) r.cls = "me"; return r; });
const awardsHtml = a => { const us = myTeamIn(C, a.year), five = (name, l) => `<div><h3>${name}</h3>${tbl([["Player"], ["School", "", "l small"], ["PTS", "Points a game"], ["REB", "Rebounds a game"], ["AST", "Assists a game"]], markMine(l.map(x => [bookWho(x), bookTeam(x.teamId), fx(x.pts), fx(x.reb), fx(x.ast)]), l, us))}</div>`, top = awardRows(a);
  const coaches = [["National Coach of the Year", a.coach], [`${confName(a.conf.id)} Coach of the Year`, a.conf.coach]].filter(x => x[1]);
  return `${tbl([["Award"], ["Player", "", "l"], ["School", "", "l small"], ["A game", "", "l small"]], markMine([...top.map(([name, x]) => [name, bookWho(x), bookTeam(x.teamId), `${awardLine(x)}${x === a.mop ? " in the tournament" : ""}`]), ...coaches.map(([name, x]) => [name, esc(x.name), bookTeam(x.teamId), `Ranked ${ordinal(x.before)} before the season, ${ordinal(x.now)} at the end`])], [...top, ...coaches].map(x => x[1]), us))}<div class="grid2">${Object.keys(AWARD_TEAMS).filter(k => a[k]).map(k => five(AWARD_TEAMS[k], a[k])).join("")}${five(`All-${esc(confName(a.conf.id))} team`, a.conf.team)}</div>`; };
const yearSelect = (list, name = seasonLabel) => `<label class="f"><span class="vh">Year</span><select id="bookyear" data-c="bookpick" data-v="year">${opts(list.map(x => [String(x.year), name(x.year)]), UI.book.year ?? String(list[0].year))}</select></label>`;
const pickYear = list => list.find(x => String(x.year) === UI.book.year) ?? list[0];
const BOOK_VIEWS = {
  program() {
    const t = coachTotals(C), f = (name, v, more = "") => `<div><dt>${name}</dt><dd>${v}${more}</dd></div>`;
    return `${card(`Coach ${esc(C.coach)}`, `<p>${C.job.was.length ? [...C.job.was].reverse().map(w => `${esc(team(w.teamId).school)} ${w.from}–${String(w.to + 1).slice(2)}${w.fired ? ' <span class="small muted">let go</span>' : ""}`).join(", ") + ", " : ""}<b>${esc(careerTeam(C).school)}</b> since ${C.job.since}</p><dl class="facts">${f("Seasons", t.seasons)}${f("Record", `${t.wins}-${t.losses}`, t.wins + t.losses ? ` <small class="muted">${Math.round(100 * t.wins / (t.wins + t.losses))}% won</small>` : "")}${f("National titles", t.titles)}${f("National tournaments", t.trips)}${f("Conference tournaments won", t.conf)}${f("Players drafted", t.picks, t.picks ? ` <small class="muted">(first round: ${t.first})</small>` : "")}</dl>`)}
      ${C.history.length ? historyCard() : card("Past seasons", "<p>Your first season goes here when it’s over.</p>")}`;
  },
  draft() {
    const list = C.book.drafts; if (!list.length) return card("Pro draft", "<p>The pro draft is held each spring, when players have decided whether to leave. Every pick will be listed here, with the schools that produce the most pros.</p>");
    const d = pickYear(list), by = new Map(d.picks.map(x => [x.pick, x])), table = draftTable(C), at = table.findIndex(x => x.id === C.teamId), own = list.flatMap(y => y.picks.filter(x => x.teamId === myTeamIn(C, y.year)).map(x => ({ ...x, drafted: y.year })));
    const rows = Array.from({ length: d.first ? Math.max(...by.keys()) : SPRING.picks }, (_, i) => i + 1).filter(n => !d.first || by.has(n)).map(n => { const x = by.get(n), r = x ? [n, bookWho(x), bookTeam(x.teamId), POSITION_NAMES[x.position], YEARS[x.year], rate(x.overall), x.stars ? starsHtml(x.stars) : "–"] : [n, '<span class="muted">Player from abroad</span>', "", "", "", "", ""]; if (x && x.teamId === myTeamIn(C, d.year)) r.cls = "me"; return r; });
    const schools = table.slice(0, 15).map((x, i) => [i + 1, x]); if (at >= 15) schools.push([at + 1, table[at]]);
    return `<div class="grid2 wide">${card("Pro draft", `${d.first ? '<p class="small muted">Only the first round and your own players were kept for this draft.</p>' : `<p class="small muted">Two rounds of ${ROUND} picks. Your players are highlighted.</p>`}${tbl([["Pick"], ["Player", "", "l"], ["School", "", "l small"], ["POS", "", ""], ["YR", "Year in school", ""], ["OVR", "Overall when he left"], ["Recruit", "Stars out of high school", "nw"]], rows)}`, yearSelect(list, y => `${y + 1} draft`))}
      <div>${card("Your pros", `<p>Recruits see you at <b>${Math.round(C.standing.pros)}</b> of 99 for sending players to the draft. Every pick raises it, and it matters most to players with their eye on the pros.</p>${own.length ? tbl([["Player"], ["Draft", "", ""], ["Pick", "", "num"], ["POS", "", ""], ["Recruit", "Stars out of high school", "nw"]], own.map(x => [whoBtn(x), x.drafted + 1, x.pick, POSITION_NAMES[x.position], x.stars ? starsHtml(x.stars) : "–"])) : "<p>Nobody from your program has been drafted yet.</p>"}`)}
      ${card("Where pros come from", tbl([["#"], ["School", "", "l"], ["Picks", "Players drafted"], ["1st round", "First-round picks", "num nw"], ["Best", "Highest pick"]], schools.map(([i, x]) => { const r = [i, bookTeam(x.id), x.picks, x.first, x.best]; if (x.id === C.teamId) r.cls = "me"; return r; })) + `<p class="small muted">${list.length === 1 ? "From one draft." : `From the last ${list.length} drafts.`}</p>`)}</div></div>`;
  },
  records() {
    const all = bookPlayers(C), k = UI.book.stat, [name, short] = LEADERS[k], i = BOOK_STATS.indexOf(k) + 1, span = x => (x.from === x.to ? seasonLabel(x.from) : `${x.from}–${String(x.to + 1).slice(2)}`); if (!all.length) return card("Records", "<p>Your players’ totals start with your first game.</p>");
    const who = whoBtn, best = all.flatMap(x => x.seasons.filter(s => s[1] >= 10).map(s => ({ x, s, v: k === "gp" ? s[1] : s[i] / s[1] }))).sort((a, b) => b.v - a.v).slice(0, 15);
    const pick = `<label class="f"><span class="vh">Number</span><select id="bookstat" data-c="bookpick" data-v="stat">${opts(Object.entries(LEADERS).map(([id, x]) => [id, x[0]]), k)}</select></label>`;
    return `<div class="grid2">${card("Career leaders", tbl([["#"], ["Player", "", "l"], ["Seasons", "", "nw"], ["GP", "Games"], [short, name]], all.sort((a, b) => b.totals[k] - a.totals[k]).slice(0, 15).map((x, n) => [n + 1, who(x), span(x), x.totals.gp, x.totals[k].toLocaleString("en-US")])) + '<p class="small muted">Games for your school, since you took over.</p>', pick)}
      ${card("Best seasons", best.length ? tbl([["#"], ["Player", "", "l"], ["Season", "", "nw"], [k === "gp" ? "GP" : `${short}/G`, k === "gp" ? name : `${name} a game`]], best.map((b, n) => [n + 1, who(b.x), seasonLabel(b.s[0]), k === "gp" ? b.v : fx(b.v)])) + '<p class="small muted">Ten games or more.</p>' : "<p>These start once somebody has played ten games.</p>")}</div>`;
  },
  awards() {
    const list = C.book.awards; if (!list.length) return card("Awards", "<p>Awards are handed out when the season ends.</p>");
    const mine = list.flatMap(a => [...new Map([...awardRows(a).map(x => x[1]), ...Object.keys(AWARD_TEAMS).flatMap(k => a[k] ?? []), ...a.conf.team].filter(x => x.teamId === myTeamIn(C, a.year)).map(x => [x.id, x])).values()].map(x => [seasonLabel(a.year), whoBtn(x), awardsWon(a, x.id).join(", ")]).concat(coachWon(a, myTeamIn(C, a.year)).length ? [[seasonLabel(a.year), `Coach ${esc(C.coach)}`, coachWon(a, myTeamIn(C, a.year)).join(", ")]] : []));
    return `${card("Season awards", awardsHtml(pickYear(list)), yearSelect(list))}${card("Won by your program", mine.length ? tbl([["Season"], ["Player", "", "l"], ["Award", "", "l small"]], mine) : "<p>Nobody yet.</p>")}`;
  },
};
const historyCard = () => card("Past seasons", tbl([["Season"], ...(C.job.was.length ? [["School", "", "l small"]] : []), ["Record"], ["Conference", "", "l small"], ["Conf."], ["Finish"], ["REP", "Program reputation that season"], ["Fund", "Money left at the end of the season"], ["Postseason", "", "l small"], ["National champion", "", "l small"]], C.history.map(h => [seasonLabel(h.year), ...(C.job.was.length ? [esc(team(h.teamId ?? C.teamId).school)] : []), `${h.wins}-${h.losses}`, esc(confName(h.conf ?? careerTeam(C).conferenceId)), `${h.confWins}-${h.confLosses}`, `${ordinal(h.place)}${h.confChampion ? ", won tournament" : ""}`, h.reputation ?? "–", h.books ? signed(h.books.fund) : "–", h.tournament ? `${h.tournament.name}, No. ${h.tournament.seed} seed: ${h.tournament.result.toLowerCase()}` : "None", esc(team(h.champion).school)])));
