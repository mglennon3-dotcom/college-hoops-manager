"use strict";
/* Every team and player name on a career page is a way to his page. Tables know who they mean and use whoBtn. Names in running text are
   found after the page is drawn: schools are one of a kind, and players are matched to your own people first, then to anyone with a name nobody shares. */
/** Which page shows somebody: 'player', 'recruit', 'past', or null. Worked out again when people move. */
function peopleIndex() {
  const key = [C.id, C.teamId, C.startYear, C.season.day, C.spring?.stage, C.spring?.week, C.recruiting.class.length, !!C.recruiting.next, C.book.drafts.length, C.book.awards.length, C.news[0]?.text, Object.keys(C.recruiting.board).join()].join("|");
  if (peopleIndex.key === key) return peopleIndex.now;
  const kind = new Map(), names = new Map(), taken = new Set(), R = C.recruiting, offer = (name, id) => { if (!names.has(name)) names.set(name, id); };
  for (const p of Object.values(C.season.gone ?? {})) kind.set(p.id, "past");
  for (const id of Object.keys(C.book.players)) kind.set(id, "past"); for (const d of C.book.drafts) for (const x of d.picks) kind.set(x.id, "past"); for (const a of C.book.awards) for (const x of awardPeople(a)) kind.set(x.id, "past");
  const recruits = [...R.class, ...(R.next ?? [])], players = C.league.teams.flatMap(t => t.players); for (const r of recruits) kind.set(r.id, "recruit"); for (const p of players) kind.set(p.id, "player");
  // Yours first, then everybody whose name is his alone. Coaches and boosters aren't players, whatever they're called.
  for (const p of careerTeam(C).players) offer(p.name, p.id); for (const r of recruits) if (R.board[r.id] || r.commit === C.teamId) offer(r.name, r.id); for (const x of C.past ?? []) if (kind.has(x.id)) offer(x.name, x.id); for (const [id, x] of Object.entries(C.book.players)) offer(x.name, id);
  for (const t of C.league.teams) { for (const x of Object.values(t.staff)) taken.add(x.name); taken.add(rivalCoach(C.league, t.id).name); } for (const x of [...(C.market?.list ?? []), ...C.money.boosters, ...(C.tree ?? [])]) taken.add(x.name);
  const count = new Map(); for (const p of [...players, ...recruits]) count.set(p.name, (count.get(p.name) ?? 0) + 1); for (const p of [...players, ...recruits]) if (count.get(p.name) === 1 && !taken.has(p.name)) offer(p.name, p.id);
  const schools = new Map(C.league.teams.map(t => [t.school, t.id])); for (const t of C.league.teams) if (!schools.has(t.arena.name)) schools.set(t.arena.name, null);
  for (const c of C.league.conferences) if (!schools.has(c.name)) schools.set(c.name, null);
  Object.assign(peopleIndex, { key, now: { kind, names, schools } }); return peopleIndex.now;
}
const awardPeople = a => [...Object.keys(AWARD_NAMES).map(k => a[k]), ...Object.keys(AWARD_TEAMS).flatMap(k => a[k] ?? []), a.conf.player, ...a.conf.team].filter(Boolean);
/** A name that opens his page, for anybody the game still knows: {id, name}. */
const whoBtn = x => (peopleIndex().kind.has(x.id) ? `<button class="lnk" data-a="who" data-v="${x.id}">${esc(x.name)}</button>` : esc(x.name));

/* Words that could be part of a name, and up to three in a row. */
const NAME_WORD = /[A-Z][A-Za-z]*(?:&[A-Z]+)?/g, NAME_SKIP = "button,a,select,summary,label,textarea,.nolink";
function linkNames(root) {
  if (!root) return; const { names, schools, kind } = peopleIndex(), box = new Map(), self = UI.page === "team" || UI.page === "player" || UI.page === "recruit" || UI.page === "past" ? UI.who : null;
  // On a box score, a name means somebody in that game.
  if (UI.page === "box" && G) for (const side of ["home", "away"]) for (const p of G.r[side].players) box.set(p.name, p.playerId);
  const find = text => { if (schools.has(text)) return ["team", schools.get(text)]; const id = box.get(text) ?? names.get(text); return id !== undefined && kind.has(id) ? ["who", id] : null; };
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = []; while (walk.nextNode()) if (/[A-Z]/.test(walk.currentNode.data) && !walk.currentNode.parentElement.closest(NAME_SKIP)) nodes.push(walk.currentNode);
  for (const node of nodes) {
    const text = node.data, words = [...text.matchAll(NAME_WORD)], out = []; let done = 0;
    for (let i = 0; i < words.length; i++) {
      for (let n = Math.min(3, words.length - i); n > 0; n--) {
        const from = words[i].index, last = words[i + n - 1], to = last.index + last[0].length, hit = find(text.slice(from, to)); if (!hit || /[A-Za-z0-9]/.test(text[to] ?? "") || /[A-Za-z0-9]/.test(text[from - 1] ?? "")) continue;
        if (hit[1] && hit[1] !== self) { const b = document.createElement("button"); b.className = "lnk auto"; b.dataset.a = hit[0]; b.dataset.v = hit[1]; b.textContent = text.slice(from, to); out.push(text.slice(done, from), b); done = to; }
        i += n - 1; break;
      }
    }
    if (out.length) node.replaceWith(...out, text.slice(done));
  }
}

/* ---------- people who have moved on ---------- */
/** What's known about somebody who isn't on a roster any more. */
function pastPlayer(id) {
  const g = C.season.gone?.[id], b = C.book.players[id], picks = C.book.drafts.flatMap(d => d.picks.filter(x => x.id === id).map(x => ({ ...x, drafted: d.year }))), prizes = C.book.awards.flatMap(a => awardPeople(a).filter(x => x.id === id).slice(0, 1).map(x => ({ ...x, season: a.year, won: awardsWon(a, id) }))), any = g ?? b ?? picks[0] ?? prizes[0];
  const school = picks[0]?.teamId ?? prizes[0]?.teamId ?? [...(C.spring?.out?.portal ?? []), ...(C.spring?.out?.graduated ?? []), ...(C.spring?.out?.early ?? [])].find(x => x.id === id)?.teamId ?? null;
  return any && { id, name: any.name, position: any.position, stars: any.stars ?? picks[0]?.stars, overall: g?.overall ?? picks[0]?.overall ?? b?.seasons.at(-1)?.at(-1), year: g?.year, school, book: b, pick: picks[0], prizes, portal: !!C.spring?.out?.portal?.some(x => x.id === id) };
}
function pastView() {
  const x = pastPlayer(UI.who), back = '<button class="btn back" data-a="back">Back</button>'; if (!x) return `${back}${card("Player", "<p>The game has no record of him any more.</p>")}`;
  const f = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`, per = (s, i) => fx(s[i] / s[1]), K = BOOK_STATS, at = k => K.indexOf(k) + 1;
  return `${back}${card(esc(x.name), `<p class="muted">${x.portal ? "In the transfer portal" : x.pick ? "Playing professionally" : "No longer playing college basketball here"}</p><dl class="facts">${x.school ? f(x.portal ? "Leaving" : "Last school", teamBtn(team(x.school))) : ""}${f("Position", POSITION_NAMES[x.position])}${x.overall ? f("Overall when he left", rate(x.overall)) : ""}${x.stars ? f("Out of high school", starsHtml(x.stars)) : ""}${x.pick ? f("Pro draft", `${x.pick.drafted + 1}, pick ${x.pick.pick}`) : ""}</dl>`)}
    ${x.book ? card("Seasons with you", tbl([["Season"], ["GP", "Games"], ["MIN", "Minutes a game"], ["PTS", "Points a game"], ["REB", "Rebounds a game"], ["AST", "Assists a game"], ["STL", "Steals a game"], ["BLK", "Blocks a game"], ["OVR", "Overall"]], x.book.seasons.map(s => [seasonLabel(s[0]), s[1], fx(s[at("sec")] / 60 / s[1]), per(s, at("pts")), per(s, at("reb")), per(s, at("ast")), per(s, at("stl")), per(s, at("blk")), rate(s[at("overall")])]))) : ""}
    ${x.prizes.length ? card("Awards", tbl([["Season"], ["Award", "", "l"]], x.prizes.map(a => [seasonLabel(a.season), a.won.join(", ")]))) : ""}`;
}
