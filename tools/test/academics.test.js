"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { ACADEMICS, failChance, termGrades, newCareer, openSeason, simulation, nextSeason, loadCareer, careerTeam, schoolDay, setTutor, classroom, sittingFor, availablePlayers, simulateGame, replayOptions, teamAt, happiness, transferLikes, fitParts, appeal } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), mean = l => l.reduce((a, b) => a + b, 0) / l.length, sum = x => Object.keys(x).length;
const play = (c, to) => { c.stopForInjuries = false; const s = simulation(c, to); while (!s.step()); };
const sameGames = c => c.season.games.every(g => { const at = id => teamAt(c.league.teams.find(t => t.id === id), c.season, g.day), r = simulateGame(at(g.home), at(g.away), replayOptions(g)); return r.home.score === g.homeScore && r.away.score === g.awayScore; });
const begun = newCareer({ id: "school", coach: "T", teamId: league.teams[150].id, league: copy(league) }); openSeason(begun);

test("schools and students have ratings around 50, and one conference stands out", () => {
  const a = league.teams.map(t => t.academics), g = league.teams.flatMap(t => t.players).map(p => p.grades); for (const v of [...a, ...g]) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(99); } expect(Math.abs(mean(a) - 51)).toBeLessThan(3); expect(Math.abs(mean(g) - 51)).toBeLessThan(2);
  expect(mean(league.teams.filter(t => t.conferenceId === "ivory-tower").map(t => t.academics))).toBeGreaterThan(75);
});
test("a demanding school and a weak student fail more, and a tutor helps", () => {
  const t = a => ({ academics: a }), p = g => ({ grades: g }); expect(failChance(t(85), p(50))).toBeGreaterThan(2 * failChance(t(50), p(50))); expect(failChance(t(50), p(25))).toBeGreaterThan(4 * failChance(t(50), p(50))); expect(failChance(t(85), p(30), true)).toBeLessThan(0.4 * failChance(t(85), p(30)));
  let fall = 0, spring = 0, n = 0; for (let i = 0; i < 12; i++) { const f = termGrades(league, `s${i}`, "fall"); fall += sum(f); spring += sum(termGrades(league, `s${i}`, "spring")); n += league.teams.reduce((x, y) => x + y.players.length, 0); for (const y of league.teams) expect(y.players.filter(q => q.id in f).length).toBeLessThanOrEqual(ACADEMICS.most); }
  expect(fall / n).toBeGreaterThan(0.015); expect(fall / n).toBeLessThan(0.04); expect(spring).toBeLessThan(0.7 * fall);
});
test("whoever fails sits out, comes back, and every game still replays", () => {
  const c = copy(begun), t = careerTeam(c), p = [...t.players].sort((a, b) => b.overall - a.overall)[0]; c.season.failed = { [p.id]: ACADEMICS.grades }; expect(sittingFor(c, p)).toBe(ACADEMICS.grades); expect(availablePlayers(c).includes(p)).toBe(false);
  play(c, "end"); const at = g => g.day, mine = c.season.games.filter(g => g.home === c.teamId || g.away === c.teamId), early = mine.filter(g => at(g) < ACADEMICS.grades), late = mine.filter(g => at(g) >= ACADEMICS.grades && !g.out.includes(p.id)); expect(early.length).toBeGreaterThan(5); expect(early.every(g => g.out.includes(p.id))).toBe(true); expect(late.length).toBeGreaterThan(5);
  const until = c.season.failed, gone = Object.keys(until).filter(id => until[id] > 900); expect(gone.length).toBeGreaterThan(10); for (const g of c.season.games) if (g.day >= ACADEMICS.grades) for (const id of g.out) expect(typeof id).toBe("string"); expect(c.season.games.filter(g => g.day >= ACADEMICS.grades).some(g => gone.some(id => g.out.includes(id)))).toBe(true);
  expect(sameGames(c)).toBe(true); nextSeason(c); expect(Object.values(c.season.failed).every(d => d === ACADEMICS.grades)).toBe(true); const now = new Map(c.league.teams.flatMap(x => x.players).map(x => [x.id, x])); for (const id in c.season.failed) expect(now.get(id).past.length).toBeGreaterThan(0); play(c, "nonconference"); expect(sameGames(c)).toBe(true);
});
test("you get a warning in time to hire tutors, and there are only so many", () => {
  const c = copy(begun), t = careerTeam(c); for (const p of t.players) p.grades = 50; const bad = t.players.slice(0, 6); for (const p of bad) p.grades = 15; t.academics = 70;
  const stop = simulation(c, "nonconference"); c.stopForInjuries = true; let r; while (!(r = stop.step()) || r.reason === "injury"); expect(r.reason).toBe("grades"); expect(c.inbox[0].kind).toBe("classes"); expect(c.inbox[0].list.length).toBe(6); expect(c.inbox[0].list[0].danger).toBe(true);
  for (const p of bad.slice(0, ACADEMICS.tutors)) expect(setTutor(c, p.id, true)).toBe(""); expect(setTutor(c, bad[5].id, true).length).toBeGreaterThan(0); const odds = id => classroom(c).find(x => x.player.id === id).chance; expect(odds(bad[0].id)).toBeLessThan(0.5 * odds(bad[5].id)); setTutor(c, bad[0].id, false); expect(setTutor(c, bad[5].id, true)).toBe("");
  for (const p of t.players) p.grades = 99; for (const p of bad.slice(0, 2)) p.grades = 1; c.tutors = []; t.academics = 99; const text = schoolDay(c, ACADEMICS.grades); expect(text).toContain("failed"); expect(c.inbox[0].kind).toBe("grades");
});
test("players who care about their education lean to better schools, and nobody else does", () => {
  const good = { ...league.teams[9], academics: 80 }, poor = { ...good, academics: 20 }, r = begun.recruiting.class[0], p = league.teams[5].players[0], state = { games: [], records: { [good.id]: { wins: 5, losses: 5 } }, stats: {}, teamStats: {} };
  const as = (x, cares) => ({ ...x, cares, second: "home" }), rec = (x, t) => appeal(x, t, fitParts(x, t, []), 50), gap = (f, x) => f(x, good) - f(x, poor); expect(gap(rec, as(r, "academics"))).toBeGreaterThan(3); expect(gap(rec, as(r, "money"))).toBeLessThan(0.35 * gap(rec, as(r, "academics")));
  expect(gap(transferLikes, as(p, "academics"))).toBeGreaterThan(5); expect(gap(transferLikes, as(p, "money"))).toBe(0); const happy = (x, t) => happiness(t, state, x).score; expect(gap(happy, as(p, "academics"))).toBeGreaterThanOrEqual(11); expect(gap(happy, as(p, "money"))).toBe(0);
});
test("stars want the ball only so much more, and older games play back as they were", () => {
  const t = copy(league.teams[20]), star = [...t.players].sort((a, b) => b.overall - a.overall)[0], twin = { ...copy(league.teams[21]), id: "twin" }; star.ratings.usage = 99; let now = 0, before = 0; for (let i = 0; i < 60; i++) for (const share of [true, false]) { const x = simulateGame(t, twin, { seed: `u${i}`, skills: true, spots: true, share, without: ["injuries"] }).home.players.find(l => l.playerId === star.id).fga; if (share) now += x; else before += x; }
  expect(now).toBeLessThan(0.8 * before);
});
test("a save from before academics opens", () => {
  const old = copy(begun); old.v = 15; delete old.tutors; for (const t of old.league.teams) { delete t.academics; for (const p of t.players) delete p.grades; } for (const r of old.recruiting.class) delete r.grades; const c = loadCareer(old); expect(c.v).toBe(sim.SAVE_VERSION); expect(c.tutors).toEqual([]);
  for (const t of c.league.teams) { expect(t.academics).toBe(league.teams.find(x => x.id === t.id).academics); for (const p of t.players) expect(p.grades).toBeGreaterThan(0); } for (const r of c.recruiting.class) expect(r.grades).toBeGreaterThan(0); play(c, "month"); expect(c.season.games.length).toBeGreaterThan(0);
});
