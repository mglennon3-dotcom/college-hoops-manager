"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { SPOTS, comfortAt, comfortOf, spotCost, playsLike, lineUp, bestAnywhere, learnSpots, simulateGame, replayOptions, newCareer, openSeason, simulation, nextSeason, loadCareer, careerTeam, teamAt, pickFive, LINEUP_PRESETS, setSpot, learnPosition, switchPosition, switchProblem, addFrame } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), mean = l => l.reduce((a, b) => a + b, 0) / l.length, all = league.teams.flatMap(t => t.players);
const play = (c, to) => { c.stopForInjuries = false; const s = simulation(c, to); while (!s.step()); };
const sameGames = c => c.season.games.every(g => { const at = id => teamAt(c.league.teams.find(t => t.id === id), c.season, g.day), r = simulateGame(at(g.home), at(g.away), replayOptions(g)); return r.home.score === g.homeScore && r.away.score === g.awayScore; });
const begun = newCareer({ id: "spots", coach: "T", teamId: league.teams[100].id, league: copy(league) }); openSeason(begun);

test("players are at home in their own position and less so further away", () => {
  const away = n => mean(all.flatMap(p => [1, 2, 3, 4, 5].filter(x => Math.abs(x - p.position) === n).map(x => comfortAt(p, x))));
  expect(away(0)).toBe(SPOTS.home); for (const n of [1, 2, 3, 4]) expect(away(n)).toBeLessThan(away(n - 1) - 5);
  for (const p of all) for (const c of comfortOf(p)) { expect(c).toBeGreaterThanOrEqual(1); expect(c).toBeLessThanOrEqual(99); }
});
test("size, wingspan, strength, ball skills and range decide who can move", () => {
  const wing = copy(all.find(p => p.position === 3)), guard = copy(all.find(p => p.position === 2)), at = (p, pos, more, ratings) => comfortAt({ ...p, ...more, ratings: { ...p.ratings, ...ratings } }, pos);
  wing.heightInches = 77; wing.wingspan = 81; expect(at(wing, 4, { heightInches: 80 })).toBeGreaterThan(at(wing, 4)); expect(at(wing, 4, { wingspan: 86 })).toBeGreaterThan(at(wing, 4)); expect(at(wing, 4, {}, { strength: 90 })).toBeGreaterThan(at(wing, 4, {}, { strength: 30 }));
  expect(at(guard, 1, {}, { handle: 90, pass: 90 })).toBeGreaterThan(at(guard, 1, {}, { handle: 40, pass: 40 })); expect(at(wing, 2, {}, { three: 90 })).toBeGreaterThan(at(wing, 2, {}, { three: 30 })); expect(at(wing, 2, {}, { perimeterD: 90 })).toBeGreaterThan(at(wing, 2, {}, { perimeterD: 30 }));
});
test("five line up where they lose least, unless the coach says otherwise", () => {
  const t = league.teams[7], five = [1, 2, 3, 4, 5].map(k => t.players.find(p => p.position === k)); expect(lineUp([...five].reverse())).toEqual(five);
  const pins = { [five[0].id]: 2, [five[1].id]: 1 }; expect(lineUp(five, pins)[0]).toBe(five[1]); expect(lineUp(five, pins)[1]).toBe(five[0]);
  for (const team of league.teams.slice(0, 40)) { const sum = l => mean(l.map((p, k) => playsLike(p, k + 1))), best = bestAnywhere(team.players); expect(new Set(best).size).toBe(5); expect(sum(best)).toBeGreaterThanOrEqual(sum(pickFive(team.players, LINEUP_PRESETS[0][3], team.packages)) - 3.1); best.forEach((p, k) => expect(comfortAt(p, k + 1)).toBeGreaterThan(30)); }
  expect(spotCost(95)).toBe(0); expect(spotCost(40)).toBeGreaterThan(spotCost(60));
});
test("playing everyone in the wrong place costs points", () => {
  const t = league.teams[60], five = [1, 2, 3, 4, 5].map(k => t.players.filter(p => p.position === k).sort((a, b) => b.overall - a.overall)[0]), twin = { ...copy(t), id: "twin" };
  const run = spots => { let m = 0; for (let i = 0; i < 400; i++) { const r = simulateGame(t, twin, { seed: `w${i}`, neutral: true, spots: true, skills: true, without: ["injuries"], orders: { home: { starters: five.map(p => p.id), spots } } }); m += r.home.score - r.away.score; } return m / 400; };
  expect(run(Object.fromEntries(five.map((p, k) => [p.id, 5 - k])))).toBeLessThan(run({}) - 4);
});
test("time at a position and practice teach it, a good teacher faster, up to a limit", () => {
  const p = copy(all.find(x => x.position === 2)), was = comfortAt(p, 1); learnSpots(p, { hours: { 1: 3 } }); expect(comfortAt(p, 1)).toBeGreaterThan(was); const by = teaching => learnSpots(copy(p), { practicing: 3, teaching, summer: true })[3]; expect(by(90)).toBeGreaterThan(by(15));
  for (let i = 0; i < 60; i++) learnSpots(p, { practicing: 5 }); expect(p.spots[5]).toBe(SPOTS.mostLearned); expect(comfortAt(p, 2)).toBe(SPOTS.home);
});
test("your orders hold all season, practice pays off, and every game still replays", () => {
  const c = copy(begun), t = careerTeam(c), pg = t.players.find(p => p.position === 1), sg = t.players.filter(p => p.position === 2).sort((a, b) => b.overall - a.overall)[0];
  setSpot(c, 1, sg.id); expect(c.orders.spots[sg.id]).toBe(1); expect(c.orders.starters.length).toBe(5); setSpot(c, 2, c.orders.starters[2]); expect(new Set(c.orders.starters).size).toBe(5); setSpot(c, 1, sg.id);
  for (const p of t.players.slice(0, SPOTS.practicing)) expect(learnPosition(c, p.id, p.position === 3 ? 4 : 3)).toBe(""); expect(learnPosition(c, t.players[SPOTS.practicing].id, 3).length).toBeGreaterThan(0); learnPosition(c, t.players[0].id, 0); learnPosition(c, sg.id, 1);
  const before = comfortAt(sg, 1); play(c, "end"); expect(comfortAt(sg, 1)).toBeGreaterThan(before); expect(c.season.stats[sg.id].at[1]).toBeGreaterThan(3600); expect(c.season.growth.some(g => g.spots[sg.id]?.[1])).toBe(true); expect(sameGames(c)).toBe(true); expect(sameGames(loadCareer(copy(c)))).toBe(true);
  const others = c.league.teams.filter(x => x.id !== c.teamId).flatMap(x => x.players).filter(p => p.spots); expect(others.length).toBeGreaterThan(50);
  nextSeason(c); const here = new Set(careerTeam(c).players.map(p => p.id)); for (const id of Object.keys(c.learning)) expect(here.has(id)).toBe(true); for (const id of Object.keys(c.orders.spots)) expect(here.has(id)).toBe(true); for (const p of c.league.teams.flatMap(x => x.players)) expect(p.wingspan).toBeGreaterThan(60);
  play(c, "nonconference"); expect(sameGames(c)).toBe(true);
});
test("a player can change position for good, before the season's first game", () => {
  const c = copy(begun), p = careerTeam(c).players.find(x => x.position === 2); p.spots = {}; p.ratings.handle = 20; p.ratings.pass = 20; expect(switchPosition(c, p.id, 1).length).toBeGreaterThan(0); p.ratings.handle = 75; p.ratings.pass = 75; p.spots = { 1: SPOTS.mostLearned };
  expect(switchPosition(c, p.id, 1)).toBe(""); expect(p.position).toBe(1); expect(p.overall).toBe(sim.overallOf(p.ratings, 1)); expect(comfortAt(p, 1)).toBe(SPOTS.home); expect(p.spots[2]).toBeGreaterThanOrEqual(20); expect(p.hidden.potential).toBeGreaterThanOrEqual(p.overall);
  play(c, "nonconference"); expect(sameGames(c)).toBe(true); p.spots[2] = 40; expect(switchProblem(c, p, 2).length).toBeGreaterThan(0);
});
test("a save from before positions opens with everyone measured", () => {
  const old = copy(begun); old.v = 12; delete old.learning; for (const p of [...old.league.teams.flatMap(t => t.players), ...old.recruiting.class, ...(old.recruiting.next ?? [])]) { delete p.wingspan; delete p.spots; }
  const c = loadCareer(old); expect(c.v).toBe(sim.SAVE_VERSION); for (const p of [...c.league.teams.flatMap(t => t.players), ...c.recruiting.class, ...(c.recruiting.next ?? [])]) expect(p.wingspan).toBeGreaterThan(60); expect(c.learning).toEqual({}); play(c, "week"); expect(c.season.games.length).toBeGreaterThan(0);
  const p = copy(c.league.teams[0].players[0]); delete p.wingspan; expect(addFrame(c.league.seed, p).wingspan).toBe(c.league.teams[0].players[0].wingspan);
});
