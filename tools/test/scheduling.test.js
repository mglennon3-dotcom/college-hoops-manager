"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { SCHEDULE_TUNING, EARLY, buildSchedule, newCareer, openSeason, simulation, nextSeason, loadCareer, careerTeam, canPlan, askGame, wishGame, dropGame, wishEvent, wishesOf, planRoom, eventChoices, preseasonRanks, expectedWins, mine, simulateGame, replayOptions, teamsIn } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), play = (c, to) => { c.stopForInjuries = false; const s = simulation(c, to); while (!s.step()); };
const sameGames = c => c.season.games.every(g => { const r = simulateGame(...teamsIn(c, g), replayOptions(g)); return r.home.score === g.homeScore && r.away.score === g.awayScore; });
const begun = newCareer({ id: "sch", coach: "T", teamId: league.teams[90].id, league: copy(league) }); openSeason(begun);
const clash = (c, id) => { const days = [...c.season.games, ...c.season.fixtures].filter(g => g.home === id || g.away === id).map(g => g.day); return new Set(days).size !== days.length; };

test("everybody plays a full schedule, with nobody in two places at once", () => {
  for (const seed of ["a", "b", "c"]) {
    const l = buildSchedule(league, seed), n = new Map(), days = new Map(); const add = (id, d) => { n.set(id, (n.get(id) ?? 0) + 1); expect((days.get(id) ?? new Set()).has(d)).toBe(false); days.set(id, (days.get(id) ?? new Set()).add(d)); };
    for (const g of l) { add(g.home, g.day); add(g.away, g.day); if (g.kind !== "conference") expect(g.day).toBeLessThan(SCHEDULE_TUNING.conferenceDay); } for (const e of l.events) for (const id of e.teams) { add(id, e.day + 1); add(id, e.day + 2); }
    expect(l.events.length).toBe(EARLY.names.length); for (const t of league.teams) { expect(n.get(t.id)).toBeGreaterThan(27); expect(n.get(t.id)).toBeLessThan(32); }
    for (const e of l.events) { expect(new Set(e.teams).size).toBe(8); expect(new Set(e.teams.map(id => league.teams.find(t => t.id === id).conferenceId)).size).toBe(8); }
  }
});
test("a November tournament is three games each, and everyone finishes somewhere", () => {
  const c = copy(begun); expect(wishEvent(c, eventChoices(c).filter(e => e.wants)[0].id)).toBe(""); const e0 = c.season.events.find(e => e.teams.includes(c.teamId)); while (c.season.day <= 32) sim.playCareerDay(c, sim.careerSeason(c));
  for (const e of c.season.events) { const g = c.season.games.filter(x => x.event === e.id); expect(g.length).toBe(12); for (const id of e.teams) { const mineG = g.filter(x => x.home === id || x.away === id); expect(mineG.length).toBe(3); expect(new Set(mineG.map(x => x.day)).size).toBe(3); } expect(Object.values(e.places).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); const top = g.filter(x => x.home === e.champion || x.away === e.champion); expect(top.every(x => (x.homeScore > x.awayScore ? x.home : x.away) === e.champion)).toBe(true); }
  expect(c.inbox.some(m => m.kind === "early" && m.places[c.teamId])).toBe(true); expect(e0.day).toBeGreaterThan(5); for (const t of c.league.teams) expect(clash(c, t.id)).toBe(false); expect(sameGames(c)).toBe(true);
});
test("you choose opponents before the season, and the weaker and stronger ones have their own ideas", () => {
  const c = copy(begun), r = preseasonRanks(c), me = careerTeam(c), others = c.league.teams.filter(t => t.conferenceId !== me.conferenceId).sort((a, b) => r.get(a.id) - r.get(b.id)), best = others[0], weak = others.at(-1); expect(canPlan(c)).toBe(true);
  expect(askGame(c, best.id, "home").yes).toBe(false); expect(askGame(c, best.id, "away").fee).toBeGreaterThan(0); expect(askGame(c, weak.id, "home").fee).toBeLessThan(0); expect(askGame(c, weak.id, "away").yes).toBe(false); expect(askGame(c, c.league.teams.find(t => t !== me && t.conferenceId === me.conferenceId).id, "home").yes).toBe(false);
  const goal = c.money.goal.wins; let n = 0; for (const t of others.slice(0, 40)) { if (!planRoom(c)) break; if (wishGame(c, t.id, "away") === "") n++; } expect(n).toBeGreaterThan(5); const set = wishesOf(c).games; for (const g of set) expect(c.season.fixtures.some(f => f.home === g.opp && f.away === c.teamId)).toBe(true); expect(wishGame(c, others[60].id, "away").length).toBeGreaterThan(0);
  expect(c.money.goal.wins).toBeLessThan(goal); expect(clash(c, c.teamId)).toBe(false); const total = c.season.fixtures.filter(f => mine(c, f)).length + sim.eventGamesLeft(c.season, c.teamId); expect(total).toBeGreaterThan(28); expect(total).toBeLessThan(32);
  expect(dropGame(c, set[0].opp)).toBe(""); expect(wishesOf(c).games.length).toBe(n - 1); play(c, "week"); expect(canPlan(c)).toBe(false); expect(wishGame(c, others[50].id, "away").length).toBeGreaterThan(0); play(c, "end"); expect(sameGames(c)).toBe(true); nextSeason(c); expect(canPlan(c)).toBe(true); expect(wishesOf(c).games.length).toBe(0);
});
test("you can stay home in November, and a big event wants a good team", () => {
  const c = copy(begun); expect(wishEvent(c, null)).toBe(""); expect(c.season.events.some(e => e.teams.includes(c.teamId))).toBe(false); expect(c.season.fixtures.filter(f => mine(c, f)).length).toBeGreaterThan(28);
  const low = [...league.teams].sort((a, b) => sim.rosterStrength(a) - sim.rosterStrength(b))[3], d = newCareer({ id: "low", coach: "T", teamId: low.id, league: copy(league) }); openSeason(d); const e = eventChoices(d); expect(e[0].wants).toBe(false); expect(e.at(-1).wants).toBe(true); expect(wishEvent(d, e[0].id).length).toBeGreaterThan(0); expect(wishEvent(d, e.at(-1).id)).toBe(""); expect(d.season.events.find(x => x.id === e.at(-1).id).teams.includes(d.teamId)).toBe(true);
});
test("a save from before November tournaments carries on", () => {
  const old = copy(begun); old.season.fixtures = old.season.fixtures.filter(f => !f.event); play(old, "week"); old.v = 18; delete old.season.events; delete old.season.wishes; const c = loadCareer(old); expect(c.v).toBe(sim.SAVE_VERSION); play(c, "end"); expect(sameGames(c)).toBe(true); nextSeason(c); expect(c.season.events.length).toBe(EARLY.names.length);
});
