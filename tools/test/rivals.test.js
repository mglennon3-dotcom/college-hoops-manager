"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { RIVALRY, addRivalries, naturalRivals, rivalsOf, heatOf, heatUp, rivalGame, coolRivalries, newCareer, openSeason, simulation, nextSeason, careerRivalry, rivalPull, arenaForecast, gameCrowd } = sim;
const copy = x => JSON.parse(JSON.stringify(x));
test("every school starts with a rival or a few, in its own conference", () => {
  const l = addRivalries(copy(league)), by = new Map(l.teams.map(t => [t.id, t])); let most = 0;
  for (const t of l.teams) { const r = rivalsOf(l, t.id); expect(r.length).toBeGreaterThan(0); most = Math.max(most, r.length); for (const x of r) expect(by.get(x.id).conferenceId).toBe(t.conferenceId); } expect(most).toBeLessThan(9);
});
test("close games and tournament meetings heat things up, and time cools them", () => {
  const l = addRivalries(copy(league)), [a, b] = [l.teams[3].id, l.teams[200].id], g = (x, more) => ({ home: a, away: b, homeScore: 70, awayScore: 70 - x, ...more }); expect(heatOf(l, a, b)).toBe(0);
  rivalGame(l, g(20), 2026); const easy = heatOf(l, a, b); rivalGame(l, g(1), 2026); const close = heatOf(l, a, b) - easy; expect(close).toBeGreaterThan(easy); rivalGame(l, g(2, { kind: "nationalTournament", cup: "national" }), 2026); expect(heatOf(l, a, b) - easy - close).toBeGreaterThan(close);
  for (let i = 0; i < 6; i++) rivalGame(l, g(1), 2026); expect(heatOf(l, a, b)).toBeGreaterThanOrEqual(RIVALRY.shows); expect(rivalsOf(l, a).find(x => x.id === b).won).toBe(9);
  for (let y = 2027; y < 2040; y++) coolRivalries(l, y); expect(heatOf(l, a, b)).toBeLessThan(RIVALRY.shows);
});
test("rival games draw bigger crowds, and a career keeps the rivalries moving", () => {
  const [h, a] = [{ ...league.teams[0], arena: { ...league.teams[0].arena, base: 1000, seats: 9000, project: null } }, league.teams[1]]; expect(gameCrowd(h, a, { kind: "conference" }, 50, "x", rivalPull(80, RIVALRY.crowd)).crowd).toBeGreaterThan(1.15 * gameCrowd(h, a, { kind: "conference" }, 50, "x").crowd);
  const c = newCareer({ id: "riv", coach: "T", teamId: league.teams[120].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false; const before = copy(c.league.rivalries), s = simulation(c, "end"); while (!s.step()); nextSeason(c);
  const n = l => Object.values(l).filter(r => r.heat >= RIVALRY.shows).length, was = Object.keys(before).filter(k => before[k].heat >= RIVALRY.shows), now = Object.entries(c.league.rivalries).filter(([, r]) => r.heat >= RIVALRY.shows).map(([k]) => k);
  expect(now.some(k => !was.includes(k)) || was.some(k => !now.includes(k))).toBe(true); expect(n(c.league.rivalries)).toBeGreaterThan(n(before) * 0.6); expect(n(c.league.rivalries)).toBeLessThan(n(before) * 1.6);
});
