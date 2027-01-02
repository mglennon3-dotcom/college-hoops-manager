"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { SHOW, VISIT, newCareer, openSeason, simulation, nextSeason, loadCareer, careerTeam, chooseShow, rankings, powerConfs, addToBoard, onBoard, visitGames, makeMove, visitBond, gameSize, simulateGame, replayOptions, teamAt, findRecruit } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const play = (c, to) => { c.stopForInjuries = false; const s = simulation(c, to); while (!s.step()); };
const sameGames = c => c.season.games.every(g => { const at = id => teamAt(c.league.teams.find(t => t.id === id), c.season, g.day), r = simulateGame(at(g.home), at(g.away), replayOptions(g)); return r.home.score === g.homeScore && r.away.score === g.awayScore; });
const begun = newCareer({ id: "gd", coach: "T", teamId: league.teams[30].id, league: copy(league) }); openSeason(begun); begun.money.fund = 1e7;
const chase = (c, n) => { const l = c.recruiting.class.filter(r => !r.commit && r.day > 60 && r.day < 126 && r.after.length > 1).slice(0, n); for (const r of l) { addToBoard(c, r.id); onBoard(c, r.id).bond = 50; } return l; };

test("the show picks one big game a week, moves around, and leaves the big leagues now and then", () => {
  const c = copy(begun), weeks = []; while (!c.season.standings) { const s = simulation(c, "day"); c.stopForInjuries = false; while (!s.step()); const w = c.season.show; if (w && w.week !== weeks.at(-1)?.week) weeks.push(copy(w)); }
  expect(weeks.length).toBeGreaterThan(12); for (let i = 1; i < weeks.length; i++) expect(weeks.slice(Math.max(0, i - 3), i).filter(w => weeks[i].week - w.week < SHOW.rest).some(w => w.home === weeks[i].home)).toBe(false);
  const conf = id => c.league.teams.find(t => t.id === id).conferenceId, power = powerConfs(c), road = weeks.filter(w => w.kind === "road"); expect(road.length).toBeGreaterThan(2); for (const w of road) { expect(power.has(conf(w.home))).toBe(false); expect(power.has(conf(w.away))).toBe(false); }
  const at = new Map(rankings(c).map((x, i) => [x.id, i + 1])); expect(mean(weeks.filter(w => w.kind === "top").slice(4).map(w => at.get(w.home)))).toBeLessThan(40); for (const w of weeks) { expect(w.picks.length).toBe(3); expect(w.why.length).toBeGreaterThan(0); }
  const n = c.season.panel; expect(n.right + n.wrong).toBeGreaterThan(30); expect(n.right).toBeGreaterThan(n.wrong * 0.8); expect(sameGames(c)).toBe(true);
});
test("the show fills the building, and your recruits are watching", () => {
  const c = copy(begun), f = c.season.fixtures.find(x => x.home === c.teamId && !x.neutral), l = chase(c, 4), crowd = show => { const d = copy(c); d.season.show = show ? { week: 99, game: f.id, home: f.home, away: f.away, day: f.day, picks: [{ pick: f.home }], why: [], done: null } : null; const s = d.season; while (s.day <= f.day) { const keep = s.show; if (s.day % 7 === 0) { s.standings = s.standings ?? null; } sim.playCareerDay(d, sim.careerSeason(d)); if (show && !s.games.some(g => g.id === f.id)) s.show = keep ?? s.show; } return s.games.find(g => g.id === f.id); };
  const a = crowd(false), b = crowd(true); expect(b.crowd).toBeGreaterThanOrEqual(a.crowd); expect(l.length).toBe(4);
});
test("a visit for a bigger game does more when you win and less when you lose", () => {
  const c = copy(begun), g = (h, a) => ({ home: c.teamId, away: "x", homeScore: h, awayScore: a }), big = m => visitBond(c, g(70, 70 - m), 1), small = m => visitBond(c, g(70, 70 - m), 0.1); expect(big(8)).toBeGreaterThan(small(8) + 8); expect(big(-8)).toBeLessThan(small(-8) - 4); expect(big(-20)).toBeLessThan(big(-8)); expect(big(-2)).toBeGreaterThan(big(-8)); expect(small(8)).toBeGreaterThan(small(-8));
  const sizes = visitGames(c, { day: 130 }).map(x => x.size); expect(Math.max(...sizes)).toBeGreaterThan(Math.min(...sizes)); for (const v of sizes) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
});
test("you book a game, he comes, and no more than a few come at once", () => {
  const c = copy(begun), l = chase(c, 5), game = visitGames(c, l[0])[1].f; for (const r of l) { onBoard(c, r.id).rivals = []; r.day = Math.max(r.day, game.day + 20); }
  for (const r of l.slice(0, VISIT.guests)) expect(makeMove(c, r.id, "official", game.id)).toBe(""); expect(makeMove(c, l[3].id, "official", game.id).length).toBeGreaterThan(0); expect(makeMove(c, l[0].id, "official", game.id).length).toBeGreaterThan(0); expect(onBoard(c, l[0].id).visit.day).toBe(game.day); expect(makeMove(c, l[4].id, "official")).toBe(""); expect(onBoard(c, l[4].id).done.official).toBe(true);
  while (c.season.day <= game.day) sim.playCareerDay(c, sim.careerSeason(c)); const m = c.inbox.filter(x => x.kind === "visit"); expect(m.length).toBe(VISIT.guests); expect(m[0].won).toBe(c.season.games.find(g => g.id === game.id).homeScore > c.season.games.find(g => g.id === game.id).awayScore); expect(onBoard(c, l[0].id).visit).toBe(undefined); expect(onBoard(c, l[0].id).done.official).toBe(true);
});
test("other schools host him too, and the longer you wait the more of them get a commitment on the spot", () => {
  const c = copy(begun), l = c.recruiting.class.filter(r => r.day > 100 && r.day < 126 && r.after.length > 2).slice(0, 15), was = new Map(l.map(r => [r.id, r.day])); for (const r of l) { addToBoard(c, r.id); sim.planRivals(c, r, onBoard(c, r.id)); } let visits = 0, popped = 0; for (const r of l) { const b = onBoard(c, r.id); visits += b.rivals.length; for (const x of b.rivals) { expect(x.day).toBeLessThan(r.day); expect(r.after.some(([id]) => id === x.id)).toBe(true); } }
  expect(visits).toBeGreaterThan(15); play(c, "national"); for (const r of l) if (r.popped && r.popped === r.commit) { popped++; expect(r.day).toBeLessThan(was.get(r.id)); } expect(popped).toBeGreaterThan(0); expect(popped).toBeLessThan(13); expect(l.filter(r => r.popped && r.popped !== r.commit).length).toBeLessThan(3);
});
test("an older save opens in the middle of a season and gets the show", () => {
  const old = copy(begun); play(old, "month"); old.v = 16; delete old.season.show; delete old.season.shown; delete old.season.panel; for (const b of Object.values(old.recruiting.board)) { delete b.visit; delete b.rivals; } const c = loadCareer(old); expect(c.v).toBe(sim.SAVE_VERSION); play(c, "week"); play(c, "week"); expect(c.season.show.picks.length).toBe(3); expect(sameGames(c)).toBe(true); play(c, "end"); nextSeason(c); expect(c.season.show ?? null).toBeNull();
});
