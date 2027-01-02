"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { ARENA_PROJECTS, afterProject, arenaForecast, crowdEdge, moveInterest, newCareer, openSeason, simulation, nextSeason, loadCareer, arenaState, startProject, cancelProject, careerTeam, simulateGame, replayOptions, openSeats } = sim;
const copy = x => JSON.parse(JSON.stringify(x));
const finish = c => { c.stopForInjuries = false; const s = simulation(c, "end"); while (!s.step()); };

test("every school has an arena with sensible numbers", () => {
  for (const t of league.teams) {
    const a = t.arena;
    expect(a.seats).toBeGreaterThanOrEqual(800); expect(a.seats).toBeLessThanOrEqual(23000);
    for (const k of ["atmosphere", "condition", "support"]) { expect(a[k]).toBeGreaterThanOrEqual(1); expect(a[k]).toBeLessThanOrEqual(99); }
  }
});
test("a full, loud building has a bigger edge than a big empty one", () => {
  const a = { ...league.teams[0].arena, seats: 8000, atmosphere: 50, project: null };
  expect(crowdEdge(a, 8000)).toBeGreaterThan(crowdEdge(a, 3000));
  expect(crowdEdge({ ...a, seats: 3000 }, 3000)).toBeGreaterThan(crowdEdge(a, 3000));
  expect(crowdEdge({ ...a, atmosphere: 80 }, 5000)).toBeGreaterThan(crowdEdge(a, 5000));
  expect(crowdEdge(a, 0)).toBeGreaterThan(0.72); expect(crowdEdge(a, 8000)).toBeLessThan(1.57);
});
test("the crowd changes who wins at home", () => {
  const t = league.teams[50], twin = { ...t, id: "twin", players: t.players.map(p => ({ ...p, id: `t${p.id}` })) };
  const margin = edge => { let m = 0; for (let i = 0; i < 3000; i++) { const g = simulateGame(t, twin, { seed: `c${i}`, edge }); m += g.home.score - g.away.score; } return m / 3000; };
  expect(margin(1.5)).toBeGreaterThan(margin(0.75) + 0.8);
});
test("fans respond to beating expectations", () => {
  expect(moveInterest(50, 50, true, 0.2)).toBeGreaterThan(moveInterest(50, 50, true, 0.9));
  expect(moveInterest(50, 50, false, 0.9)).toBeLessThan(moveInterest(50, 50, false, 0.1));
  expect(moveInterest(50, 50, true, 0.9)).toBeGreaterThan(50);
});
test("building work is approved, cancelled and finished over the summer", () => {
  const c = newCareer({ id: "b", coach: "T", teamId: league.teams[120].id, league: copy(league) }); openSeason(c);
  expect(arenaState(c).fill).toBeNull(); expect(startProject(c, "small").length).toBeGreaterThan(0);
  expect(startProject(c, "student")).toBe(""); expect(startProject(c, "renovate")).toBe("One project at a time.");
  cancelProject(c); expect(careerTeam(c).arena.project).toBeNull(); startProject(c, "student");
  const before = copy(careerTeam(c).arena); finish(c);
  for (const g of c.season.games) expect(g.neutral ? g.crowd === undefined : g.crowd > 0).toBe(true);
  const g = c.season.games.find(x => x.home === c.teamId);
  expect(simulateGame(...sim.teamsIn(c, g), replayOptions(g)).home.score).toBe(g.homeScore);
  nextSeason(c);
  const a = careerTeam(c).arena;
  expect(a.atmosphere).toBeGreaterThan(before.atmosphere); expect(a.project).toBeNull(); expect(a.condition).toBe(before.condition - 2);
  expect(arenaState(c).fill).toBeGreaterThan(0);
  // A two-summer job closes seats in between.
  a.project = { kind: "large", summers: 2, started: false }; expect(openSeats(a)).toBe(a.seats);
  sim.arenaSummer(careerTeam(c), 50, 2028); expect(openSeats(a)).toBeLessThan(a.seats); expect(a.project.summers).toBe(1);
  sim.arenaSummer(careerTeam(c), 50, 2029); expect(careerTeam(c).arena.seats).toBeGreaterThan(a.seats);
});
test("no project leaves an arena out of range", () => {
  for (const t of league.teams) for (const k of Object.keys(ARENA_PROJECTS)) {
    const b = afterProject(t.arena, k, 90), f = arenaForecast(b, 90);
    expect(b.seats).toBeGreaterThan(500); expect(b.atmosphere).toBeLessThanOrEqual(99); expect(b.condition).toBeLessThanOrEqual(99); expect(f.fill).toBeLessThanOrEqual(1);
  }
});
test("a save from before arenas opens, with its games unchanged", () => {
  const c = newCareer({ id: "old", coach: "T", teamId: league.teams[9].id, league: copy(league) }); openSeason(c);
  const old = copy(c); old.v = 1; for (const t of old.league.teams) { delete t.arena; delete t.facilities; } delete old.season.interest; delete old.season.crowds;
  const d = loadCareer(old); expect(d.v).toBe(sim.SAVE_VERSION); expect(careerTeam(d).arena).toEqual(careerTeam(c).arena);
  const s = simulation(d, "week"); while (!s.step()); expect(d.season.games.length).toBeGreaterThan(0);
});

test("rooms start average, stay average over the years, and wear down without work", () => {
  const c = newCareer({ id: "rooms", coach: "T", teamId: league.teams[30].id, league: copy(league) });
  const mean = k => c.league.teams.reduce((t, x) => t + x.facilities[k], 0) / 360;
  for (const k of ["weight", "medical"]) expect(Math.abs(mean(k) - 50)).toBeLessThan(3);
  const rng = new sim.Rng("years"), before = copy(careerTeam(c).facilities), condition = () => c.league.teams.reduce((t, x) => t + x.arena.condition, 0) / 360, was = condition();
  for (let y = 0; y < 20; y++) { sim.otherArenas(c.league, c.season, c.teamId, rng); sim.arenaSummer(careerTeam(c), 50, 2027 + y); }
  for (const k of ["weight", "medical"]) { expect(Math.abs(mean(k) - 50)).toBeLessThan(5); expect(careerTeam(c).facilities[k]).toBeLessThan(before[k]); }
  expect(Math.abs(condition() - was)).toBeLessThan(5);
  for (const t of c.league.teams) for (const k of ["weight", "medical"]) { expect(t.facilities[k]).toBeGreaterThanOrEqual(1); expect(t.facilities[k]).toBeLessThanOrEqual(99); }
});
test("upgrading a room is a project like any other", () => {
  const c = newCareer({ id: "up", coach: "T", teamId: league.teams[120].id, league: copy(league) }); openSeason(c);
  careerTeam(c).facilities = { weight: 40, medical: 90 }; expect(startProject(c, "weight")).toBe("You can’t afford your share yet."); c.money.building = 1e7;
  expect(startProject(c, "medical").length).toBeGreaterThan(0); expect(startProject(c, "weight")).toBe(""); expect(startProject(c, "student").length).toBeGreaterThan(0);
  const seats = careerTeam(c).arena.seats; finish(c); nextSeason(c);
  expect(careerTeam(c).facilities).toEqual({ weight: 62, medical: 87 }); expect(careerTeam(c).arena.seats).toBe(seats); expect(c.news.some(n => n.text.includes("weight room"))).toBe(true);
});
test("a good weight room keeps legs fresh, and a good medical center shortens injuries", () => {
  const t = league.teams[50], twin = { ...t, id: "twin", players: t.players.map(p => ({ ...p, id: `t${p.id}` })) };
  let m = 0; for (let i = 0; i < 3000; i++) { const g = simulateGame(t, twin, { seed: `w${i}`, neutral: true, rooms: [[95], [5]] }); m += g.home.score - g.away.score; }
  expect(m / 3000).toBeGreaterThan(0.2);
  const days = medical => { const rng = new sim.Rng("heal"); let d = 0; for (let i = 0; i < 4000; i++) { const x = sim.rollInjury(rng, t, t.players[0], { knocks: false, useStaff: true, medical }); if (x.severity !== "season") d += x.days; } return d; };
  expect(days(80)).toBeLessThan(0.9 * days(50)); expect(days(20)).toBeGreaterThan(1.1 * days(50));
  expect(sim.injuryRisk(t.players[0], t.staff, 80)).toBeLessThan(sim.injuryRisk(t.players[0], t.staff, 50));
});
