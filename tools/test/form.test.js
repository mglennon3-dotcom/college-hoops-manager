"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { moveMomentum, captainPull, usualCaptain, teamForm, seasonSwings, simulateGame, newCareer, openSeason, simulation, nextSeason, careerTeam, captainOf, surprises, loadCareer } = sim;
const copy = x => JSON.parse(JSON.stringify(x));
const all = league.teams.flatMap(t => t.players);

test("leadership is average overall and higher for older players", () => {
  const mean = l => l.reduce((t, p) => t + p.ratings.leadership, 0) / l.length;
  expect(Math.abs(mean(all) - 50)).toBeLessThan(2);
  expect(mean(all.filter(p => p.year === 4))).toBeGreaterThan(mean(all.filter(p => p.year === 1)) + 8);
});
test("season swings are modest, average out, and change every year", () => {
  const a = Object.values(seasonSwings(league, "a")), b = Object.values(seasonSwings(league, "b")), sd = Math.sqrt(a.reduce((t, x) => t + x * x, 0) / 360);
  expect(sd).toBeGreaterThan(1.3); expect(sd).toBeLessThan(2.1); expect(Math.abs(a.reduce((t, x) => t + x, 0) / 360)).toBeLessThan(0.5);
  expect(a).not.toEqual(b);
});
test("momentum follows surprises and fades", () => {
  expect(moveMomentum(50, true, 0.2, 0)).toBeGreaterThan(moveMomentum(50, true, 0.9, 0));
  expect(moveMomentum(50, false, 0.9, 0)).toBeLessThan(50);
  expect(moveMomentum(70, true, 1, 0)).toBeLessThan(70); expect(moveMomentum(30, false, 0, 0)).toBeGreaterThan(30);
  let hot = 50, cold = 50; for (let i = 0; i < 40; i++) { hot = moveMomentum(hot, true, 0, 5); cold = moveMomentum(cold, false, 1, -5); }
  expect(hot).toBeLessThanOrEqual(99); expect(cold).toBeGreaterThanOrEqual(1);
});
test("a good captain keeps a run going and ends a slump sooner, if he plays", () => {
  expect(moveMomentum(70, true, 1, 2)).toBeGreaterThan(moveMomentum(70, true, 1, 0));
  expect(moveMomentum(30, false, 0, 2)).toBeGreaterThan(moveMomentum(30, false, 0, 0));
  const team = copy(league.teams[0]), p = team.players[0]; p.ratings.leadership = 80;
  const pull = seconds => captainPull(team, p.id, { players: [{ playerId: p.id, seconds }] });
  expect(pull(1500)).toBeGreaterThan(pull(700)); expect(pull(700)).toBeGreaterThan(pull(0));
});
test("form lifts a team by about what it says", () => {
  const t = league.teams[50], twin = { ...t, id: "twin", players: t.players.map(p => ({ ...p, id: `t${p.id}` })) };
  let m = 0, n = 0; for (let i = 0; i < 5000; i++) { const g = simulateGame(t, twin, { seed: `m${i}`, neutral: true, without: ["injuries"], form: [5, 0] }); m += g.home.score - g.away.score; n += g.home.possessions; }
  expect(100 * m / n).toBeGreaterThan(3.5); expect(100 * m / n).toBeLessThan(6.5);
});
test("a career carries momentum through saves and starts each year fresh", () => {
  const c = newCareer({ id: "f", coach: "T", teamId: league.teams[40].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false;
  expect(captainOf(c)).toBe(usualCaptain(careerTeam(c)));
  const other = careerTeam(c).players.find(p => p.id !== captainOf(c)).id; c.captain = other; expect(captainOf(c)).toBe(other);
  const go = (x, to) => { const s = simulation(x, to); while (!s.step()); };
  go(c, "month"); const d = loadCareer(copy(c)); go(c, "month"); go(d, "month");
  expect(c.season.momentum).toEqual(d.season.momentum);
  for (const g of c.season.games.slice(0, 400)) expect(g.form.every(Number.isFinite)).toBe(true);
  for (const v of Object.values(c.season.momentum)) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(99); }
  const moved = surprises(c); expect(moved).toHaveLength(360); expect(moved.reduce((t, x) => t + x.moved, 0)).toBe(0);
  const old = copy(c.season.swing); go(c, "end"); nextSeason(c); expect(c.season.momentum).toEqual({}); expect(c.season.swing).not.toEqual(old);
});
test("a save from before momentum opens and plays on", () => {
  const c = newCareer({ id: "o", coach: "T", teamId: league.teams[9].id, league: copy(league) }); openSeason(c);
  const old = copy(c); old.v = 3; delete old.captain; delete old.season.swing; delete old.season.momentum; for (const t of old.league.teams) for (const p of t.players) { delete p.ratings.leadership; delete p.hidden; delete p.archetype; for (const k of sim.BODY_KEYS) delete p.ratings[k]; }
  const d = loadCareer(old); expect(careerTeam(d).players.map(p => p.ratings.leadership)).toEqual(careerTeam(c).players.map(p => p.ratings.leadership));
  const s = simulation(d, "week"); while (!s.step()); expect(teamForm(d.season, d.teamId) < 20).toBe(true);
});

test("clutch is hidden, rare, and nothing to do with the other ratings", () => {
  const c = all.map(p => p.hidden.clutch), mean = c.reduce((a, b) => a + b, 0) / c.length;
  expect(Math.abs(mean - 50)).toBeLessThan(1); expect(c.filter(x => x >= 70).length / c.length).toBeLessThan(0.05); expect(Math.max(...c)).toBeGreaterThan(70);
  for (const p of all) expect("clutch" in p.ratings).toBe(false);
  const fs = require("node:fs"), path = require("node:path");
  for (const f of ["ui", "pages", "live", "main"]) expect(/hidden\.|\.clutch/.test(fs.readFileSync(path.join(__dirname, "../../js", `${f}.js`), "utf8")), f).toBe(false);
});
test("a clutch player takes over the end of close games and nothing else", () => {
  const t = league.teams[100], star = [...t.players].sort((a, b) => b.overall - a.overall)[0].id, twin = { ...t, id: "x", players: t.players.map(p => ({ ...p, id: `x${p.id}`, hidden: { clutch: 50 } })) };
  const run = clutch => { const a = { ...t, players: t.players.map(p => ({ ...p, hidden: { clutch: p.id === star ? clutch : 50 } })) }; let late = 0, early = 0;
    for (let i = 0; i < 2500; i++) { const p = simulateGame(a, twin, { seed: `k${i}`, neutral: true, clutch: true, without: ["injuries"] }).home.players.find(x => x.playerId === star); late += p.late.pts; early += p.pts - p.late.pts; } return { late, early }; };
  const good = run(80), bad = run(20);
  expect(good.late).toBeGreaterThan(1.8 * bad.late); expect(Math.abs(good.early / bad.early - 1)).toBeLessThan(0.04);
});
test("late-game numbers reach the season stats and the news", () => {
  const c = newCareer({ id: "late", coach: "T", teamId: league.teams[40].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false;
  const s = simulation(c, "conferenceTournament"); while (!s.step());
  const rows = careerTeam(c).players.map(p => sim.playerStats(c.season, p, c.teamId)).filter(Boolean);
  expect(rows.reduce((t, x) => t + x.late, 0)).toBeGreaterThan(0); for (const x of rows) expect(x.late).toBeLessThanOrEqual(x.total.pts);
});
