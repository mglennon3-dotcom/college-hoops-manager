"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { CARES, PEOPLE, SPRING, TALK, TOPICS, GROWTH, happiness, springMoves, draftBoard, newCareer, openSeason, simulation, nextSeason, careerTeam, loadCareer, happyOf, answerTalk, checkPlayers, pitch, closeSpring, openSpring, springOutlook, teamSpirit, changeMood, nilLeft, makePromise } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), all = league.teams.flatMap(t => t.players), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const begin = (id, n = 120) => { const c = newCareer({ id, coach: "T", teamId: league.teams[n].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false; return c; };
const go = (c, to) => { const s = simulation(c, to); while (!s.step()); };
// One season shared by the spring tests.
const ended = begin("spring"); go(ended, "end");

test("everyone cares about something, and one-and-done players are mostly the top recruits", () => {
  for (const k in CARES) expect(Math.abs(all.filter(p => p.cares === k).length / all.length - CARES[k].chance), k).toBeLessThan(0.03);
  const plan = all.filter(p => p.oneAndDone), five = all.filter(p => p.year === 1 && p.stars === 5);
  expect(plan.every(p => p.year === 1 && p.stars >= 3)).toBe(true); expect(plan.filter(p => p.stars === 5).length / five.length).toBeGreaterThan(0.25); expect(plan.length).toBeLessThan(70);
});
test("happiness follows minutes, role and winning, and weighs what he cares about", () => {
  const team = copy(league.teams[120]), p = [...team.players].sort((a, b) => b.overall - a.overall)[1];
  const at = (min, wins, cares, used = 0.2) => { p.cares = cares; const share = min / 40; return happiness(team, { games: [], records: { [team.id]: { wins, losses: 20 - wins } }, teamStats: { [team.id]: { us: { fga: 1200, fta: 400, tov: 220 } } }, stats: { [p.id]: { sec: min * 60 * 20, fga: 1200 * share * used, fta: 400 * share * used, tov: 220 * share * used } } }, p).score; };
  expect(at(32, 10, "growth")).toBeGreaterThan(at(12, 10, "growth")); expect(at(30, 17, "title")).toBeGreaterThan(at(30, 5, "title")); expect(at(30, 10, "role", 0.28)).toBeGreaterThan(at(30, 10, "role", 0.14));
  expect(at(32, 10, "minutes") - at(12, 10, "minutes")).toBeGreaterThan(at(32, 10, "growth") - at(12, 10, "growth"));
  expect(at(32, 17, "title") - at(32, 5, "title")).toBeGreaterThan(at(32, 17, "minutes") - at(32, 5, "minutes"));
});
test("the spring moves about as many players as it does in real life, and nobody is lost or doubled", () => {
  const l = copy(ended.league), before = l.teams.flatMap(t => t.players).length, m = springMoves(l, copy(ended.season)), after = l.teams.flatMap(t => t.players);
  expect(m.portal.length / before).toBeGreaterThan(0.3); expect(m.portal.length / before).toBeLessThan(0.5); expect(m.lost.length / m.portal.length).toBeGreaterThan(0.2); expect(m.lost.length / m.portal.length).toBeLessThan(0.42);
  expect(m.early.length).toBeGreaterThan(12); expect(m.early.length).toBeLessThan(60); expect(m.picks.length).toBe(SPRING.picks - SPRING.abroad);
  expect(after.length).toBe(before - m.graduated.length - m.early.length - m.lost.length); expect(new Set(after.map(p => p.id)).size).toBe(after.length);
  for (const t of l.teams) for (const k of [1, 2, 3, 4, 5]) expect(t.players.filter(p => p.position === k).length).toBeLessThanOrEqual(GROWTH.positions[k]);
  for (const p of after) if (p.transfers > 1) expect(p.sits).toBe(true);
});
test("a sure first-rounder leaves however happy he is, but happiness keeps the doubtful ones", () => {
  const l = copy(league), t = l.teams[120], p = t.players.find(x => x.year === 2); p.cares = "growth"; p.stars = 3; delete p.oneAndDone;
  const s = { games: [], records: { [t.id]: { wins: 15, losses: 15 } }, teamStats: {}, stats: {} }, leaves = (pick, mood) => { let n = 0; for (let i = 0; i < 1500; i++) n += sim.springChoice(`d${i}`, t, s, p, new Map([[p.id, pick]]), { missed: new Map(), mood }).choice === "draft"; return n / 1500; };
  expect(leaves(5, 30)).toBeGreaterThan(0.85); expect(Math.abs(leaves(5, 30) - leaves(5, -30))).toBeLessThan(0.03); expect(leaves(52, -5)).toBeGreaterThan(1.5 * leaves(52, 20));
});
test("one free transfer, then a season out", () => {
  const l = copy(ended.league), s = copy(ended.season); for (const t of l.teams) for (const p of t.players) p.transfers = 1;
  const m = springMoves(l, s), moved = new Set(m.joined.map(x => x.id)); expect(moved.size).toBeGreaterThan(50);
  for (const t of l.teams) { expect(t.players.filter(p => p.sits).length).toBeLessThanOrEqual(SPRING.mostSitting); for (const p of t.players) expect(!!p.sits).toBe(moved.has(p.id)); }
  const c = copy(ended); sim.summerRosters(l, s, 2027, undefined, null, null, true); c.league = l; c.season = sim.Season.start(l, "sits"); openSeason(c); const sitter = l.teams.flatMap(t => t.players).find(p => p.sits); go(c, "week"); expect(c.season.stats[sitter.id]).toBeUndefined();
});
test("the spring: talks, one try each, and last season's games still show as played", () => {
  const c = copy(ended); expect(c.spring.stage).toBe("talks"); const seniors = careerTeam(c).players.filter(p => p.year === 4).length; expect(c.spring.list).toHaveLength(13 - seniors);
  for (const x of c.spring.list.slice(0, 3)) Object.assign(x, { choice: "transfer", why: "minutes" });
  const [a, b] = c.spring.list; expect(pitch(c, a.id, "go")).toBe(false); expect(pitch(c, a.id, "minutes")).toBe(false); expect(a.choice).toBe("transfer");
  const worked = pitch(c, b.id, "minutes"); expect(b.pitch).toBe("minutes"); expect(c.promises.some(p => p.id === b.id && p.next)).toBe(worked);
  const g = c.season.games.filter(x => x.home === c.teamId).slice(-1)[0], out = springOutlook(c), r = closeSpring(c);
  expect(r.transferred.some(x => x.id === a.id)).toBe(true); expect(careerTeam(c).players.some(p => p.id === a.id)).toBe(false); expect(careerTeam(c).players.length).toBe(out.players.length + r.joined.length);
  const q = sim.simulateGame(...sim.teamsIn(c, g), sim.replayOptions(g)); expect([q.home.score, q.away.score]).toEqual([g.homeScore, g.awayScore]);
  const again = loadCareer(copy(c)); nextSeason(c); nextSeason(again); expect(careerTeam(c).players).toEqual(careerTeam(again).players); expect(careerTeam(c).players).toHaveLength(13); expect(c.spring).toBeNull();
});
test("NIL money persuades, costs what it says, and runs out", () => {
  let yes = 0, n = 0; const c = copy(ended), free = copy(ended); for (const x of c.spring.list) x.choice = "transfer"; const pot = nilLeft(c); expect(pot).toBe(sim.nilTotal(c)); expect(nilLeft(free)).toBeLessThan(pot);
  for (const x of c.spring.list) { Object.assign(x, { choice: "transfer", why: "money", price: 1000 }); n++; yes += pitch(c, x.id, "nil"); }
  expect(yes / n).toBeGreaterThan(0.3); expect(nilLeft(c)).toBe(pot - 1000 * yes);
  const d = copy(ended), y = d.spring.list[0]; Object.assign(y, { choice: "transfer", why: "money", price: nilLeft(d) + 1e6 }); expect(pitch(d, y.id, "nil")).toBe(false); expect(y.pitch).toBeNull();
});
test("unhappy players come to talk, answers matter, and promises are checked", () => {
  const c = begin("talk"), p = [...careerTeam(c).players].sort((a, b) => b.overall - a.overall)[2]; c.orders.time[p.id] = -2; p.cares = "minutes"; go(c, "month"); go(c, "week"); go(c, "week");
  const m = c.inbox.find(x => x.kind === "talk" && x.player === p.id); expect(m.topic).toBe("minutes"); expect(happyOf(c, p).score).toBeLessThan(50);
  const before = happyOf(c, p).score; answerTalk(c, m.id, "promise"); expect(happyOf(c, p).score).toBeGreaterThan(before); expect(c.promises).toHaveLength(1); expect(answerTalk(c, m.id, "honest")).toBe("");
  const kept = copy(c), high = happyOf(c, p).score; kept.orders.time[p.id] = 2; for (const x of [c, kept]) { go(x, "month"); go(x, "week"); go(x, "week"); }
  const note = x => x.inbox.find(y => y.kind === "promise" && y.player === p.id); expect(note(c).kept).toBe(false); expect(note(kept).kept).toBe(true);
  expect(c.moods[p.id].v).toBeLessThan(0); expect(kept.moods[p.id].v).toBeGreaterThan(c.moods[p.id].v + 10); expect(high).toBeGreaterThan(0);
  for (const t in TOPICS) for (const [id, label] of TOPICS[t].options) { expect(typeof id).toBe("string"); expect(label({ target: 5, worth: "$5K" }).length).toBeGreaterThan(3); }
});
test("a happy team plays a little better, never by much", () => {
  const c = begin("spirit"); for (const p of careerTeam(c).players) changeMood(c, p.id, 30); const up = teamSpirit(c); for (const p of careerTeam(c).players) changeMood(c, p.id, -60);
  expect(up).toBeGreaterThan(0.3); expect(teamSpirit(c)).toBeLessThan(0); expect(Math.abs(up)).toBeLessThanOrEqual(PEOPLE.mostSpirit);
});
test("an older save opens, even one whose season is over", () => {
  const old = copy(ended); old.v = 6; for (const k of ["moods", "promises", "plan", "spring"]) delete old[k]; for (const t of old.league.teams) for (const p of t.players) { delete p.cares; delete p.oneAndDone; }
  const d = loadCareer(old); expect(d.v).toBe(sim.SAVE_VERSION); for (const p of careerTeam(d).players) expect(Object.keys(CARES)).toContain(p.cares);
  nextSeason(d); expect(careerTeam(d).players).toHaveLength(13); go(d, "week"); expect(d.season.games.length).toBeGreaterThan(0);
});
test("truly happy players rarely transfer, and unhappy ones usually do", () => {
  const s = ended.season, board = draftBoard(league, "h"), rate = (lo, hi) => { let n = 0, go = 0; for (const t of ended.league.teams) { const missed = sim.missedGames0(s, t.id); for (const p of t.players) { if (p.year > 3 || p.transfers) continue; const c = sim.springChoice("h", t, s, p, board, { missed }); if (c.happy >= lo && c.happy < hi) { n++; go += c.choice === "transfer"; } } } return go / n; };
  expect(rate(68, 100)).toBeLessThan(0.08); expect(rate(58, 68)).toBeLessThan(0.35); expect(rate(0, 40)).toBeGreaterThan(0.85);
});

test("a team always has enough players to take the floor", () => {
  const c = begin("short", 60), t = careerTeam(c); for (const p of t.players.slice(0, 4)) p.sits = true; c.redshirts = t.players.slice(4, 7).map(p => p.id);
  for (const p of t.players.slice(7)) c.season.cases[p.id] = { injury: { teamId: t.id, playerId: p.id, name: p.name, severity: "serious", kind: "broken hand", days: 60, playThrough: false, penalty: 0, lingerDays: 0 }, since: 0, backOn: 60 };
  go(c, "month"); const g = c.season.games.filter(x => x.home === t.id || x.away === t.id); expect(g.length).toBeGreaterThan(3);
  for (const x of g) expect(t.players.filter(p => !x.out.includes(p.id)).length).toBeGreaterThanOrEqual(7); expect(t.players.slice(0, 4).every(p => !c.season.stats[p.id]) || g.length > 0).toBe(true);
});
test("what winning means depends on how good he is, and so does the school it points him to", () => {
  const { goalOf, caresName, winningAt, fitParts, appeal, transferLikes } = sim, c = begin("goals"), l = c.league, kid = stars => ({ ...c.recruiting.class[0], stars, cares: "title", second: "home" });
  expect([1, 2, 3, 4, 5].map(stars => goalOf({ stars }))).toEqual(["conference", "conference", "tournament", "national", "national"]); expect(caresName(kid(2))).toBe("Winning the conference"); expect(caresName({ ...kid(2), cares: "money" })).toBe("Money");
  for (const conf of l.conferences) expect(Math.abs(l.teams.filter(t => t.conferenceId === conf.id).reduce((a, t) => a + t.edge, 0))).toBeLessThan(0.02);
  // The best of a small league against a school near the bottom of a strong one.
  const small = [...l.teams].filter(t => t.level < 0).sort((a, b) => b.edge - a.edge)[0], big = [...l.teams].filter(t => t.edge < 0).sort((a, b) => b.level - a.level)[0]; expect(big.level).toBeGreaterThan(small.level);
  const gap = stars => winningAt({ stars }, small) - winningAt({ stars }, big); expect(gap(2)).toBeGreaterThan(0); expect(gap(5)).toBeLessThan(0); expect(gap(3)).toBeLessThan(gap(2)); expect(gap(3)).toBeGreaterThan(gap(5));
  const like = (x, t) => appeal(x, t, fitParts(x, t, []), 50), pull = stars => like(kid(stars), small) - like(kid(stars), big); expect(pull(2)).toBeGreaterThan(pull(5) + 1);
  const p = stars => ({ ...l.teams[5].players[0], stars, cares: "title" }); expect(transferLikes(p(2), small) - transferLikes(p(2), big)).toBeGreaterThan(transferLikes(p(5), small) - transferLikes(p(5), big));
  const old = copy(c); for (const t of old.league.teams) delete t.edge; expect(sim.loadCareer(old).league.teams[9].edge).toBe(l.teams[9].edge);
});
