"use strict";
const sim = require("../load.js");
const { test, describe, expect } = require("./helpers.js");
const { newCareer, simulation, simOptions, openSeason, careerTeam, nextSeason, loadCareer, playerStats, pickFive, LINEUP_PRESETS, simulateGame, replayOptions, phaseOf, programList, hurtList } = sim;

const league = sim.generateLeague("career");
const pick = programList(league)[40].team.id;
const begin = (id = "one") => { const c = newCareer({ id, coach: "Test", teamId: pick, league: structuredClone(league) }); openSeason(c); return c; };
const run = (c, target) => { const s = simulation(c, target); let stop; while (!(stop = s.step())); return stop; };
const through = (c, target) => { let stop; do stop = run(c, target); while (stop.reason === "injury"); return stop; };
const games = c => c.season.games.filter(g => g.home === c.teamId || g.away === c.teamId);

test("the choice screen ranks all 360 programs", () => {
  const list = programList(league);
  expect(list).toHaveLength(360);
  expect(list[0].strength).toBeGreaterThan(list[359].strength);
  for (const c of league.conferences) expect(list.filter(p => p.conference.id === c.id).map(p => p.confRank)).toEqual(c.teamIds.map((_, i) => i + 1));
});

describe("a career", () => {
  const c = begin();
  const team = careerTeam(c);

  test("starts on day one with a full schedule and no games played", () => {
    expect(c.season.day).toBe(0);
    expect(c.season.games).toHaveLength(0);
    expect(c.season.fixtures.filter(f => f.home === pick || f.away === pick).length).toBeGreaterThan(27);
  });

  test("simulating stops where it says it will", () => {
    run(c, "game"); expect(games(c)).toHaveLength(1);
    const day = c.season.day; c.stopForInjuries = false; run(c, "week"); expect(c.season.day).toBe(day + 7);
    through(c, "nonconference");
    expect(games(c).every(g => g.kind === "nonconference")).toBe(true); expect(phaseOf(c)).toBe("conference");
    through(c, "conferenceTournament");
    expect(c.season.standings === null).toBe(false); expect(games(c).some(g => g.kind === "conferenceTournament")).toBe(false);
    through(c, "national");
    expect(Object.keys(c.season.cups.national.field)).toHaveLength(68);
    expect(c.season.games.some(g => g.kind === "nationalTournament")).toBe(false);
  });

  test("a saved career carries on exactly as if it had never been saved", () => {
    const a = loadCareer(JSON.parse(JSON.stringify(c))), b = loadCareer(JSON.parse(JSON.stringify(c)));
    while (!a.season.done) { const copy = JSON.parse(JSON.stringify(a.season)); a.season = copy; run(a, "day"); }
    run(b, "end");
    expect(a.season.games.map(g => [g.home, g.homeScore, g.awayScore])).toEqual(b.season.games.map(g => [g.home, g.homeScore, g.awayScore]));
    Object.assign(c, b);
  });

  test("three tournaments finish, with no team in two", () => {
    const cups = ["national", "founders", "pioneer"].map(k => c.season.cups[k]);
    expect(cups.map(k => k.games.length)).toEqual([67, 15, 15]);
    const all = cups.flatMap(k => k.field.map(e => e.teamId));
    expect(new Set(all).size).toBe(100);
    for (const k of cups) { expect(k.games.at(-1).winner).toBe(k.champion); expect(new Set(k.games.map(g => (g.winner === g.a.teamId ? g.b : g.a).teamId)).size).toBe(k.games.length); }
    expect(simOptions(c)).toHaveLength(0);
  });

  test("any game can be shown again from its record, orders included", () => {
    const at = id => c.league.teams.find(t => t.id === id);
    for (const g of [...games(c), ...c.season.games.filter((_, i) => i % 700 === 0)]) {
      const r = simulateGame(at(g.home), at(g.away), replayOptions(g));
      expect([r.home.score, r.away.score]).toEqual([g.homeScore, g.awayScore]);
    }
  });

  test("season stats add up to the box scores", () => {
    const total = team.players.reduce((t, p) => t + (c.season.stats[p.id]?.pts ?? 0), 0);
    expect(total).toBe(games(c).reduce((t, g) => t + (g.home === pick ? g.homeScore : g.awayScore), 0));
    expect(c.season.teamStats[pick].us.pts).toBe(total);
    const usage = team.players.map(p => [playerStats(c.season, p, pick), p]).filter(([x]) => x);
    for (const [x] of usage) { expect(x.usg).toBeGreaterThanOrEqual(0); expect(x.usg).toBeLessThan(0.6); expect(x.pts).toBeLessThan(40); }
  });

  test("the next season starts fresh and remembers the last one", () => {
    const wins = c.season.records[pick].wins;
    nextSeason(c);
    expect(c.history[0].wins).toBe(wins); expect(c.season.day).toBe(0); expect(c.season.games).toHaveLength(0); expect(c.startYear).toBe(2027);
  });
});

describe("orders", () => {
  const team = league.teams.find(t => t.id === pick), twin = { ...team, id: "twin", players: team.players.map(p => ({ ...p, id: `t${p.id}` })) };
  const play = (orders, i = 0) => simulateGame(team, twin, { seed: `o${i}`, neutral: true, without: ["injuries"], orders: { home: orders } });
  const line = (g, id) => g.home.players.find(p => p.playerId === id);

  test("the coach's starters start and benched players stay on the bench", () => {
    const five = [...team.players].sort((a, b) => a.overall - b.overall).slice(0, 5).map(p => p.id), star = [...team.players].sort((a, b) => b.overall - a.overall)[0].id;
    for (let i = 0; i < 20; i++) {
      const g = play({ starters: five, time: { [star]: -2 } }, i);
      expect(g.home.players.filter(p => p.started).map(p => p.playerId).sort()).toEqual([...five].sort());
      expect(line(g, star).seconds).toBe(0);
    }
  });

  test("playing time and the rotation setting change minutes", () => {
    const sixth = [...team.players].sort((a, b) => b.overall - a.overall)[6].id, minutes = o => { let t = 0; for (let i = 0; i < 60; i++) t += line(play(o, i), sixth).seconds; return t; };
    expect(minutes({ time: { [sixth]: 2 } })).toBeGreaterThan(minutes({}));
    const used = o => { let t = 0; for (let i = 0; i < 60; i++) t += play(o, i).home.players.filter(p => p.seconds >= 600).length; return t; };
    expect(used({ depth: 2 })).toBeGreaterThan(used({ depth: -2 }));
  });

  test("style settings do what they say", () => {
    const sum = (style, f) => { let t = 0; for (let i = 0; i < 300; i++) t += f(play({ style }, i)); return t; };
    expect(sum({ pace: 2 }, g => g.home.possessions)).toBeGreaterThan(sum({ pace: -2 }, g => g.home.possessions));
    expect(sum({ threes: 2 }, g => g.home.totals.tpa)).toBeGreaterThan(sum({ threes: -2 }, g => g.home.totals.tpa));
    expect(sum({ crashBoards: 2 }, g => g.home.totals.orb)).toBeGreaterThan(sum({ crashBoards: -2 }, g => g.home.totals.orb));
    expect(sum({ pressure: 2 }, g => g.away.totals.tov)).toBeGreaterThan(sum({ pressure: -2 }, g => g.away.totals.tov));
    expect(sum({ pressure: 2 }, g => g.home.totals.pf)).toBeGreaterThan(sum({ pressure: -2 }, g => g.home.totals.pf));
  });

  test("tiring styles make a team play more people", () => {
    const starters = o => { let t = 0; for (let i = 0; i < 200; i++) t += simulateGame(team, twin, { seed: `e${i}`, neutral: true, without: ["injuries"], ...o }).home.players.filter(p => p.started).reduce((a, p) => a + p.seconds, 0); return t; };
    const calm = starters({ packages: { home: { offense: "backdoor", defense: "zone23" } }, orders: { home: { style: { pace: -2, pressure: -2 } } } });
    expect(starters({ packages: { home: { offense: "runAndGun", defense: "press221" } }, orders: { home: { style: { pace: 2, pressure: 2 } } } })).toBeLessThan(0.97 * calm);
  });

  test("lineup presets pick a playable five, best at their job", () => {
    const packages = team.packages, overall = LINEUP_PRESETS[0][3];
    for (const [id, , , score] of LINEUP_PRESETS) {
      const five = pickFive(team.players, score, packages);
      expect(new Set(five).size, id).toBe(5);
      expect(five.filter(p => p.position <= 2).length, id).toBeGreaterThanOrEqual(2);
      expect(score(five, packages), id).toBeGreaterThanOrEqual(score(pickFive(team.players, overall, packages), packages));
    }
  });

  test("your call on a hurt player beats the trainer's", () => {
    const c = begin("hurt"), p = careerTeam(c).players[0], injury = { teamId: pick, playerId: p.id, name: p.name, severity: "minor", kind: "ankle sprain", days: 30, playThrough: true, penalty: 5, lingerDays: 0 };
    c.season.cases[p.id] = { injury, since: 0, backOn: 30 };
    for (const play of [true, false]) {
      c.decisions[p.id] = { since: 0, play };
      expect(hurtList(c).find(h => h.player.id === p.id).plays).toBe(play);
      const copy = structuredClone(c); run(copy, "game");
      expect(games(copy)[0].out.includes(p.id)).toBe(!play);
    }
  });
});

test("bad save files are refused with a reason", () => {
  expect(() => loadCareer({})).toThrow(); expect(() => loadCareer(null)).toThrow();
  const c = begin("v"); c.v = 99; expect(() => loadCareer(c)).toThrow();
});
