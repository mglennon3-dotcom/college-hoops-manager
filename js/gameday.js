"use strict";
/* Big games. Every week a national pregame show goes to one campus: c.season.show is {week, game, home, away, day, kind, picks, why, done}.
   Recruits can visit for a home game you choose: b.visit on the board is {game, day, opp}. Other schools host them too: b.rivals is [{id, day}].
   No page access here. */
const SHOW = {
  name: 'The Tip-Off Tour', crowd: 1.2, cares: 1.5, bond: 2, win: 4, rest: 4, road: 4,
  /** Who's on the set: the old coach backs the home side, the numbers woman the favorite, and the third loves an upset. Each is how far he leans, in points. */
  panel: [{ name: 'Buck Tillery', was: 'the old coach', home: 4, upset: 0 }, { name: 'Dana Whitlock', was: 'the numbers', home: 0, upset: 0 }, { name: 'Rico Marsh', was: 'the gambler', home: 0, upset: 5 }],
};
const VISIT = {
  /** Bond from a visit: a win and a loss at an ordinary game, and how much a big one adds or takes away. A weekend without a game is the safe choice. */
  win: 9, bigWin: 15, loss: 6, bigLoss: -9, close: 2, rout: -3, quiet: 10, fans: 10, guests: 3, ahead: 18,
  /** Others: how many host him, how sure each is to, what it does for them, and the chance he commits there and then when they lead. */
  rivals: 3, hosts: 0.75, rival: [9, 16], pop: 0.3, yourPop: 0.12, bigPop: 0.3, last: 122,
};
const rankIndex = (c) => new Map(rankings(c).map((x, i) => [x.id, i + 1]));
const schoolOf = (c, id) => c.league.teams.find((t) => t.id === id);
/** Points the home team should win by, from the ratings now. */
function lineFor(c, f, list = rankings(c)) { const net = new Map(list.map((x) => [x.id, x.net])); return 0.69 * (net.get(f.home) - net.get(f.away)) + (f.neutral ? 0 : 3); }
/** The five strongest conferences. */
function powerConfs(c) { return new Set([...c.league.conferences].map((x) => [x.id, levelOfConf(c.league, x.id)]).sort((a, b) => b[1] - a[1]).slice(0, 5).map((x) => x[0])); }

/* ---------- the show ---------- */
/** Monday: where the show is going. Every fourth week it leaves the power conferences. */
function chooseShow(c) {
  const s = c.season, day = s.day, week = Math.floor(day / 7), list = rankings(c), at = new Map(list.map((x, i) => [x.id, i + 1])), road = week % SHOW.road === 2, power = road ? powerConfs(c) : null, recent = new Set((s.shown ?? []).filter((x) => x.week > week - SHOW.rest).map((x) => x.home));
  const conf = new Map(c.league.teams.map((t) => [t.id, t.conferenceId])), score = (f) => heatOf(c.league, f.home, f.away) * (road ? 0.5 : 0.3) - at.get(f.home) - at.get(f.away);
  const games = s.fixtures.filter((f) => f.day >= day && f.day < day + 7 && !f.cup && !f.neutral && !recent.has(f.home) && (!road || (!power.has(conf.get(f.home)) && !power.has(conf.get(f.away)))));
  const f = games.reduce((a, b) => (!a || score(b) > score(a) ? b : a), null); if (!f) { s.show = null; return; }
  const line = lineFor(c, f, list), rng = new Rng(`show|${s.seed}|${f.id}`);
  const picks = SHOW.panel.map((p) => ({ name: p.name, was: p.was, pick: line + p.home + (p.upset ? -Math.sign(line) * p.upset : 0) + rng.normal(0, 3) >= 0 ? f.home : f.away }));
  s.show = { week, game: f.id, home: f.home, away: f.away, day: f.day, kind: road ? 'road' : 'top', picks, why: showStories(c, f, at), done: null }; (s.shown ??= []).push({ week, home: f.home });
  const name = (id) => schoolOf(c, id).school;
  if (mine(c, f)) send(c, { kind: 'show', title: f.home === c.teamId ? `${SHOW.name} is coming to your campus` : `${SHOW.name} is covering your game at ${name(f.home)}`, show: { ...s.show } });
  else addNews(c, `${SHOW.name} goes to ${name(f.home)} this week for ${name(f.away)}`);
}
/** What they'll talk about. */
function showStories(c, f, at = rankIndex(c)) {
  const s = c.season, out = [], name = (id) => schoolOf(c, id).school, r = rivalryOf(c.league, f.home, f.away), rec = (id) => `${s.records[id].wins}–${s.records[id].losses}`;
  const pair = [f.home, f.away]; if (at.get(f.home) <= 25 && at.get(f.away) <= 25) out.push(`No. ${at.get(f.away)} ${name(f.away)} at No. ${at.get(f.home)} ${name(f.home)}`); else for (const id of pair) if (at.get(id) <= 25) out.push(`${name(id)} is No. ${at.get(id)} in the country`);
  if (r && r.heat >= RIVALRY.shows) { const a = r.wins[f.home] ?? 0, b = r.wins[f.away] ?? 0; out.push(`${rivalWord(r.heat)} rivals${a + b ? `: the series is ${Math.max(a, b)}–${Math.min(a, b)}${a === b ? '' : ` to ${name(a > b ? f.home : f.away)}`}` : ''}`); }
  const star = (id) => schoolOf(c, id).players.map((p) => [p, s.stats[p.id]]).filter(([, x]) => x?.gp >= 3).map(([p, x]) => [p.name, x.pts / x.gp]).sort((a, b) => b[1] - a[1])[0], stars = pair.map(star);
  if (stars[0] && stars[1]) out.push(`${stars[0][0]} (${stars[0][1].toFixed(1)} a game) against ${stars[1][0]} (${stars[1][1].toFixed(1)})`);
  for (const id of pair) { let n = 0; for (const g of s.games.filter((x) => x.home === id || x.away === id).reverse()) { if ((g.home === id) !== (g.homeScore > g.awayScore)) break; n++; } if (n >= 5) out.push(`${name(id)} has won ${n} in a row`); }
  const old = (id) => s.strength && Object.values(s.strength).filter((v) => v > s.strength[id]).length + 1; for (const id of pair) if (old(id) - at.get(id) >= 40) out.push(`Nobody expected this from ${name(id)}, ranked ${old(id)} before the season`);
  if (!out.length) out.push(`${name(f.away)} (${rec(f.away)}) at ${name(f.home)} (${rec(f.home)})`); return out.slice(0, 4);
}
/** What the show does to a game's crowd and to how much fans care: a multiplier. */
const showPull = (c, f, most) => (c.season.show?.game === f.id ? most : 1);
/** After the game: how the panel did, and what it did for you. */
function afterShow(c, games) {
  const w = c.season.show, g = w && !w.done && games.find((x) => x.id === w.game); if (!g) return;
  const won = g.homeScore > g.awayScore ? g.home : g.away, right = w.picks.filter((p) => p.pick === won).length, ours = mine(c, g); w.done = { home: g.homeScore, away: g.awayScore, won, right };
  (c.season.panel ??= { right: 0, wrong: 0 }); c.season.panel.right += right; c.season.panel.wrong += w.picks.length - right;
  if (!ours) return; const us = won === c.teamId, by = us ? SHOW.win : SHOW.bond;
  if (!c.recruiting.staff) for (const [id, b] of Object.entries(c.recruiting.board)) if (!findRecruit(c, id)?.commit) b.bond = Math.min(100, b.bond + by);
  addNews(c, us ? `The whole country saw you beat ${schoolOf(c, g.home === c.teamId ? g.away : g.home).school}. Recruits noticed` : `You lost with the whole country watching, but recruits saw the crowd`, { game: g.id, good: us });
}

/* ---------- visits ---------- */
/** How big a game is for you, 0 to 1: who's coming, the rivalry, and the show. */
function gameSize(c, f, at = rankIndex(c)) {
  const opp = at.get(f.home === c.teamId ? f.away : f.home), me = at.get(c.teamId);
  return clamp(0.75 * Math.max(0, 1 - opp / 110, 0.8 * (0.45 + (me - opp) / 180)) + 0.3 * heatOf(c.league, f.home, f.away) / 100 + (c.season.show?.game === f.id ? 0.2 : 0), 0, 1);
}
const sizeWord = (v) => (v >= 0.7 ? 'Huge' : v >= 0.45 ? 'Big' : v >= 0.22 ? 'Solid' : 'Quiet');
/** Home games he could come to, before he decides: [{f, size}]. */
function visitGames(c, r) {
  const at = rankIndex(c), booked = (id) => Object.values(c.recruiting.board).filter((b) => b.visit?.game === id).length;
  return c.season.fixtures.filter((f) => f.home === c.teamId && !f.cup && !f.neutral && f.day >= c.season.day && f.day <= r.day).filter((f) => booked(f.id) < VISIT.guests).slice(0, VISIT.ahead).map((f) => ({ f, size: gameSize(c, f, at) }));
}
const quietVisit = (c) => VISIT.quiet + clamp((c.season.interest[c.teamId] - 50) / VISIT.fans, -2, 3);
/** What a visit did, in bond. */
function visitBond(c, g, size) {
  const margin = (g.home === c.teamId ? 1 : -1) * (g.homeScore - g.awayScore), V = VISIT, fans = clamp((c.season.interest[c.teamId] - 50) / V.fans, -3, 4);
  return Math.round(fans + (margin > 0 ? V.win + V.bigWin * size : V.loss + V.bigLoss * size + (margin >= -4 ? V.close : margin <= -15 ? V.rout : 0)));
}
/** Invites him to a home game. Returns why not, or "". */
function bookVisit(c, id, game) {
  const r = findRecruit(c, id), b = onBoard(c, id), x = visitGames(c, r).find((y) => y.f.id === game); if (!x) return 'He can’t come to that one.';
  b.visit = { game: x.f.id, day: x.f.day, opp: x.f.away }; return '';
}
/** Other schools plan their own weekends with him. Worked out once, when he goes on your board. */
function planRivals(c, r, b) {
  if (b.rivals) return; const rng = new Rng(`visits|${c.season.seed}|${r.id}`), from = Math.max(c.season.day + 7, 12), to = Math.min(r.day - 2, VISIT.last);
  b.rivals = to < from ? [] : [...r.after].filter(([id]) => id !== c.teamId).sort((x, y) => y[1] - x[1]).slice(0, VISIT.rivals).filter(() => rng.chance(VISIT.hosts)).map(([id]) => ({ id, day: rng.int(from, to) })).sort((x, y) => x.day - y.day);
}
/** Where he'd go if he had to choose now: [{id, score}], best first, you among them if you've offered. */
function standings0(c, r, places) {
  const teams = new Map(c.league.teams.map((t) => [t.id, t])), b = onBoard(c, r.id), list = r.after.filter(([id]) => id !== c.teamId && hasPlace(places, id, r)).map(([id, bond]) => ({ id, score: rivalScore(r, teams.get(id), bond, c.recruiting.class) + taste(r, id) }));
  if (b?.offer && !placeProblem(c, r.position)) list.push({ id: c.teamId, score: myScore(c, r, b) + taste(r, c.teamId) }); return list.sort((x, y) => y.score - x.score);
}
/** One day's visits, yours and theirs. Somebody swept off his feet decides that very day. */
function visitDay(c, day, games) {
  const R = c.recruiting; if (R.staff || seasonPart(c) !== 'season') return; let open = null; const places = () => (open ??= openPlaces(c.league, R.class, c.teamId));
  for (const [id, b] of Object.entries(R.board)) {
    const r = findRecruit(c, id); if (!r || r.commit) { delete b.visit; continue; } planRivals(c, r, b); const rng = new Rng(`visitday|${c.season.seed}|${id}|${day}`);
    for (const x of b.rivals) if (x.day === day && !x.done) {
      const a = r.after.find((y) => y[0] === x.id); x.done = true; if (!a) continue; a[1] = Math.min(98, a[1] + rng.int(...VISIT.rival));
      if (standings0(c, r, places())[0]?.id === x.id && r.day > day && rng.chance(VISIT.pop)) { r.day = day; r.popped = x.id; }
      addNews(c, `${r.name} visited ${schoolOf(c, x.id).school}`);
    }
    const v = b.visit, g = v && games.find((y) => y.id === v.game); if (!v || (!g && v.day > day)) continue;
    delete b.visit; if (!g) continue;
    const size = v.size ?? gameSize(c, g), by = visitBond(c, g, size), us = g.homeScore > g.awayScore; b.bond = Math.round(clamp(b.bond + by, 0, 100)); b.done = { ...b.done, official: true }; learn(c, id, MOVES.official.learn);
    if (r.ear && EARS[r.ear].by === 'official') { b.ear = true; b.bond = Math.min(100, b.bond + EAR.bond); }
    const lead = standings0(c, r, places())[0]?.id === c.teamId, pop = us && lead && r.day > day && rng.chance(VISIT.yourPop + VISIT.bigPop * size); if (pop) { r.day = day; r.popped = c.teamId; }
    send(c, { kind: 'visit', title: pop ? `${r.name} loved his visit and wants to commit` : `${r.name} came to your ${us ? 'win' : 'loss'}`, recruit: id, name: r.name, game: g.id, opp: g.away, won: us, home: g.homeScore, away: g.awayScore, size, by, pop });
  }
}
