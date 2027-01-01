"use strict";
const sim = require("../load.js");
const { test, describe, expect } = require("./helpers.js");
const { Game, simulateGame, newCareer, toGameDay, liveGame, simulation, programList, Rng, OFFENSE_IDS, DEFENSE_IDS, MENS_RULES } = sim;

const league = sim.generateLeague("live"), team = league.teams[3], them = league.teams[200];
const open = (seed, more = {}) => { const game = new Game(team, them, { seed, live: true, log: true, ...more }), run = game.run(); run.next(); return { game, run, me: game.home }; };
const finish = ({ game, run }, each = () => {}) => { while (!game.done) { each(game); run.next(); } return game.result(); };
const ids = l => l.p.id, fit = (g, l) => !l.out && l.line.pf < g.rules.foulLimit && l.backAt <= g.elapsed;

test("a game nobody touches is the same live or not", () => {
  for (let i = 0; i < 25; i++) expect(finish(open(`n${i}`))).toEqual(simulateGame(team, them, { seed: `n${i}`, log: true }));
});

test("making the same calls plays the same game", () => {
  const rng = new Rng("calls");
  for (let i = 0; i < 40; i++) {
    const x = open(`r${i}`), a = finish(x, g => {
      if (!rng.chance(0.2)) return;
      const five = g.home.roster.filter(l => fit(g, l)).map(ids).slice(rng.int(0, 3)).slice(0, 5);
      g.call("home", [{ five }, { five: null }, { timeout: true }, { offense: OFFENSE_IDS[rng.int(0, 6)] }, { defense: DEFENSE_IDS[rng.int(0, 6)] }, { style: { pace: 2 } }, { orders: { foul: rng.int(0, 1) } }, { orders: { foul: null } }][rng.int(0, 7)]);
    });
    const calls = JSON.parse(JSON.stringify(x.me.calls));
    expect(calls.length).toBeGreaterThan(5);
    expect(simulateGame(team, them, { seed: `r${i}`, log: true, orders: { home: { calls } } })).toEqual(a);
  }
});

describe("from the bench", () => {
  test("starters can change before tip-off, and the staff still subs", () => {
    const x = open("s"), five = x.me.roster.slice(-5).map(ids);
    x.game.call("home", { starters: five });
    const r = finish(x);
    expect(r.home.players.filter(p => p.started).map(p => p.playerId).sort()).toEqual([...five].sort());
    expect(r.home.players.filter(p => p.seconds > 0).length).toBeGreaterThan(5);
  });
  test("your five stay on until someone is hurt, shaken up or fouls out", () => {
    for (let i = 0; i < 20; i++) {
      const x = open(`f${i}`, { without: ["injuries"] }), five = x.me.floor.map(ids); x.game.call("home", { five });
      finish(x, g => { if (five.every(id => g.home.roster.find(l => l.p.id === id).line.pf < 5)) expect(g.home.floor.map(ids).sort()).toEqual([...five].sort()); expect(g.home.floor).toHaveLength(5); });
    }
  });
  test("substitutes wait for a whistle", () => {
    let waited = 0;
    for (let i = 0; i < 20; i++) {
      const x = open(`w${i}`, { without: ["injuries"] });
      while (x.game.whistle && !x.game.done) x.run.next();
      const before = x.me.floor.map(ids).sort(), five = x.me.roster.filter(l => !l.onFloor).slice(0, 5).map(ids).sort();
      x.game.call("home", { five }); expect(x.me.floor.map(ids).sort()).toEqual(before); waited++;
      while (!x.game.whistle && !x.game.done) x.run.next();
      expect(x.me.floor.filter(l => five.includes(l.p.id)).length).toBeGreaterThanOrEqual(4);  // a player shooting free throws stays on for them
    }
    expect(waited).toBe(20);
  });
  test("timeouts run out, and at most three carry into the second half", () => {
    const x = open("t"); let used = 0;
    expect(x.me.timeouts).toBe(MENS_RULES.timeouts);
    finish(x, g => { if (g.period === 2 && g.between) expect(g.home.timeouts).toBe(3); if (g.period === 2) g.call("home", { timeout: true }); });
    used = x.game.events.filter(e => e.kind === "timeout").length;
    expect(used).toBe(3 + x.game.overtimes);
  });
  test("fouling on purpose all game can't empty the bench", () => {
    for (let i = 0; i < 60; i++) { const x = open(`e${i}`); x.game.call("home", { orders: { foul: 1 } }); finish(x, g => expect(g.home.floor.length).toBeGreaterThan(3)); }  // the rules let a short-handed team play on
  });
});

test("a coached game goes into the season exactly as it was played, even after a break", () => {
  const c = newCareer({ id: "lv", coach: "T", teamId: programList(league)[40].team.id, league: structuredClone(league) }), rng = new Rng("season");
  for (let n = 0; n < 6; n++) {
    toGameDay(c); c.live = { game: null, calls: [] };
    let x = liveGame(c); c.live.game = x.fixture.id;
    const give = call => { c.live.calls.push([x.game.stop, call]); x.game.call(x.side, call); };
    while (!x.game.done) {
      if (rng.chance(0.2)) give([{ five: x.game[x.side].roster.filter(l => fit(x.game, l)).map(ids).slice(-5) }, { five: null }, { timeout: true }, { defense: "zone23" }][rng.int(0, 3)]);
      if (x.game.stop === 70) { const score = x.game.result(); c.live = JSON.parse(JSON.stringify(c.live)); x = liveGame(c, 70); expect(x.game.result()).toEqual(score); }
      x.run.next();
    }
    const r = x.game.result(), s = simulation(c, "game"); while (!s.step());
    const g = c.season.games.find(y => y.id === x.fixture.id);
    expect([g.homeScore, g.awayScore]).toEqual([r.home.score, r.away.score]); expect(c.live).toBeUndefined();
  }
});
