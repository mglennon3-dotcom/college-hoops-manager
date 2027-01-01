"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { GROWTH, FOCUS, growPlayer, growthLeft, growthRate, potentialView, summerRosters, newCareer, openSeason, simulation, nextSeason, careerTeam, loadCareer, potentialOf, Rng, rosterStrength, overallOf } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), all = league.teams.flatMap(t => t.players), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const fake = (l, seed) => { const records = {}, stats = {}; for (const t of l.teams) { records[t.id] = { wins: 15, losses: 15 }; [...t.players].sort((a, b) => b.overall - a.overall).forEach((p, i) => { stats[p.id] = { sec: 72000 * Math.max(0, 0.8 - 0.08 * i) }; }); } return { seed, records, stats }; };

test("a class has the star counts the owner set", () => {
  const l = copy(league), r = summerRosters(l, fake(l, "s"), 2027), fresh = l.teams.flatMap(t => t.players.filter(p => r[t.id].arrived.includes(p.id))), n = s => fresh.filter(p => p.stars === s).length;
  expect([n(5), n(4), n(3), n(2)]).toEqual([25, 75, 400, 400]); expect(n(1)).toBe(fresh.length - 900);
  expect(Object.values(r).reduce((t, x) => t + x.arrived.length, 0)).toBe(fresh.length);
});
test("rosters keep their size and shape, and nobody stays past four years", () => {
  const l = copy(league);
  for (let y = 0; y < 6; y++) {
    const old = new Map(l.teams.flatMap(t => t.players).map(p => [p.id, [p.year, !!p.redshirted]])); summerRosters(l, fake(l, `y${y}`), 2027 + y);
    const ids = l.teams.flatMap(t => t.players.map(p => p.id)); expect(new Set(ids).size).toBe(ids.length);
    for (const t of l.teams) {
      expect(t.players).toHaveLength(13); expect([1, 2, 3, 4, 5].map(k => t.players.filter(p => p.position === k).length)).toEqual([3, 3, 2, 3, 2]); expect(new Set(t.players.map(p => p.name)).size).toBe(13);
      for (const p of t.players) { if (old.has(p.id)) { const [y0, rs] = old.get(p.id), now = !!p.redshirted; expect(p.year).toBe(y0 + (now && !rs ? 0 : 1)); expect(p.year).toBeLessThanOrEqual(4); } else expect(p.year).toBe(1); expect(p.overall).toBe(overallOf(p.ratings, p.position)); for (const v of Object.values(p.ratings)) { expect(Number.isInteger(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(99); } }
    }
  }
});
test("the league stays as strong and as spread out as it began", () => {
  const l = copy(league), at = () => { const s = l.teams.map(rosterStrength), m = mean(s); return [m, Math.sqrt(mean(s.map(x => (x - m) ** 2)))]; }, before = at();
  for (let y = 0; y < 15; y++) summerRosters(l, fake(l, `z${y}`), 2027 + y);
  const after = at(); expect(Math.abs(after[0] - before[0])).toBeLessThan(1.5); expect(after[1]).toBeLessThan(before[1] + 0.2); expect(after[1]).toBeGreaterThan(before[1] - 1);
  const use = mean(l.teams.flatMap(t => t.players.map(p => p.ratings.usage))); expect(Math.abs(use - 47)).toBeLessThan(3);
});
test("some develop quickly, some steadily, and some late", () => {
  const share = k => all.filter(p => p.hidden.pace === k).length / all.length;
  expect(Math.abs(share("quick") - 0.25)).toBeLessThan(0.04); expect(Math.abs(share("normal") - 0.5)).toBeLessThan(0.04); expect(Math.abs(share("late") - 0.25)).toBeLessThan(0.04);
  for (const k in GROWTH.paces) expect(growthLeft(k, 1)).toBeCloseTo(1, 6);
  const gains = pace => { const g = [0, 0, 0]; for (let i = 0; i < 300; i++) { const p = copy(all[i]); Object.assign(p, { year: 1, past: [] }); p.hidden.pace = pace; p.hidden.potential = p.overall + 12; for (let y = 0; y < 3; y++) { const o = p.overall; growPlayer(new Rng(`${i}|${y}`), p, { rate: 1 }); g[y] += (p.overall - o) / 300; } } return g; };
  const quick = gains("quick"), late = gains("late"), normal = gains("normal");
  expect(quick[0]).toBeGreaterThan(4.5); expect(quick[2]).toBeLessThan(3); expect(late[0]).toBeLessThan(3); expect(late[2]).toBeGreaterThan(4.5);
  for (const g of [quick, normal, late]) { expect(g[0] + g[1] + g[2]).toBeGreaterThan(8.5); expect(g[0] + g[1] + g[2]).toBeLessThan(12.5); }  // short of 12, because some summers go badly
});
test("coaching, minutes and facilities speed growth up", () => {
  const t = copy(league.teams[0]), p = t.players.find(x => x.year < 3), with_ = f => { const x = copy(t); f(x); return growthRate(x, p, 0.5); }, base = with_(() => {});
  expect(with_(x => { x.staff.development.ratings.skillTeaching += 20; })).toBeGreaterThan(base); expect(with_(x => { x.facilities.practice += 20; })).toBeGreaterThan(base); expect(growthRate(t, p, 0.8)).toBeGreaterThan(growthRate(t, p, 0));
});
test("working on something makes a player better at it for the same overall", () => {
  for (const [id, f] of Object.entries(FOCUS)) {
    if (!f.keys.length) continue; let on = 0, off = 0, a = 0, b = 0;
    for (let i = 0; i < 400; i++) { const go = focus => { const p = copy(all[i]); p.year = 1; p.hidden.potential = Math.min(99, p.overall + 10); growPlayer(new Rng(`f${i}`), p, { rate: 1, focus }); return p; }; const x = go(id), y = go("balanced"); on += mean(f.keys.map(k => x.ratings[k])); off += mean(f.keys.map(k => y.ratings[k])); a += x.overall; b += y.overall; }
    expect(on / 400, id).toBeGreaterThan(off / 400 + 1.2); expect(a / 400, id).toBeLessThan(b / 400 + 0.4);
  }
});
test("scouts give an estimate that better ones get closer, and never the truth itself", () => {
  const team = copy(league.teams[0]), miss = rating => { team.staff.recruiting.ratings.potentialEvaluation = rating; const l = all.filter(p => p.year === 1); return mean(l.map(p => { const v = potentialView(team, p, true); return Math.abs((v.low + v.high) / 2 - p.hidden.potential); })); };
  expect(miss(80)).toBeLessThan(0.7 * miss(30)); expect(miss(80)).toBeGreaterThan(0.5);
  const p = all.find(x => x.year === 1); expect(potentialView(team, p, true)).toEqual(potentialView(team, p, true)); expect(potentialView(team, all.find(x => x.year === 4), true)).toBeNull();
  for (const q of all.filter(x => x.year < 4)) { const v = potentialView(team, q, false); expect(v.low).toBeGreaterThanOrEqual(q.overall); expect(v.high).toBeGreaterThanOrEqual(v.low); }
});
test("a career moves through summers, and old orders are cleaned up", () => {
  const c = newCareer({ id: "g", coach: "T", teamId: league.teams[120].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false;
  const t = careerTeam(c), senior = t.players.find(p => p.year === 4), young = t.players.find(p => p.year === 1);
  c.captain = senior.id; c.orders.starters = [senior.id, young.id]; c.orders.time = { [senior.id]: 2, [young.id]: 1 }; c.training = { [young.id]: "shooting", [senior.id]: "body" };
  const s = simulation(c, "end"); while (!s.step()); for (const x of c.spring.list) x.choice = "stay"; nextSeason(c);
  const now = careerTeam(c); expect(now.players.some(p => p.id === senior.id)).toBe(false); expect(c.captain).toBeNull(); expect(c.orders.starters).toEqual([young.id]); expect(c.orders.time).toEqual({ [young.id]: 1 }); expect(c.training).toEqual({ [young.id]: "shooting" });
  const m = c.inbox[0]; expect([m.kind, m.read, m.year]).toEqual(["summer", false, c.startYear]);
  expect(c.inbox.find(x => x.kind === "spring").graduated.some(x => x.name === senior.name)).toBe(true); expect(/hidden|potential|pace/.test(JSON.stringify(c.inbox))).toBe(false);
  for (const g of m.grew) { const p = now.players.find(x => x.id === g.id); expect(p.overall).toBe(g.after); for (const [k, a, b] of g.changes) { expect(p.ratings[k]).toBe(b); expect(Math.abs(a - b)).toBeGreaterThanOrEqual(3); } }
  expect(c.inbox.filter(x => x.kind === "progress").length).toBe(2);
  expect(now.players.find(p => p.id === young.id).past).toHaveLength(1); expect(potentialOf(c, now.players.find(p => p.year === 1)).high).toBeGreaterThan(0);
  const r = simulation(c, "month"); while (!r.step()); expect(c.season.games.length).toBeGreaterThan(1000);
});
test("an older save keeps its players and can grow them", () => {
  const c = newCareer({ id: "p", coach: "T", teamId: league.teams[9].id, league: copy(league) }); openSeason(c);
  const old = copy(c); old.v = 5; delete old.training; delete old.inbox; delete old.redshirts; for (const t of old.league.teams) { delete t.level; delete t.homeLevel; delete t.facilities.practice; for (const p of t.players) { delete p.stars; delete p.past; delete p.hidden.potential; delete p.hidden.pace; } }
  const d = loadCareer(copy(old)); expect(careerTeam(d).players.map(p => [p.overall, p.year])).toEqual(careerTeam(old).players.map(p => [p.overall, p.year]));
  for (const p of careerTeam(d).players) { expect(p.stars).toBeGreaterThanOrEqual(1); expect(p.hidden.potential).toBeGreaterThanOrEqual(p.overall); }
});

test("some summers bring no growth, and some take a player backwards", () => {
  const change = []; for (let i = 0; i < 3000; i++) { const p = copy(all[i]); p.year = 2; p.hidden.potential = Math.min(99, p.overall + 8); growPlayer(new Rng(`w${i}`), p, { rate: 1 }); change.push(p.summer); }
  const worse = change.filter(x => x < 0).length / 3000, same = change.filter(x => x === 0).length / 3000;
  expect(worse).toBeGreaterThan(0.08); expect(worse).toBeLessThan(0.25); expect(same).toBeGreaterThan(0.05); expect(same).toBeLessThan(0.25); expect(mean(change)).toBeGreaterThan(2);
});
test("players grow a little during the season, and earlier games still show as they were played", () => {
  const c = newCareer({ id: "in", coach: "T", teamId: league.teams[120].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false;
  const start = new Map(c.league.teams.flatMap(t => t.players).map(p => [p.id, p.overall])), s = simulation(c, "conferenceTournament"); while (!s.step());
  expect(c.season.growth.map(g => g.day)).toEqual(GROWTH.checks);
  const now = c.league.teams.flatMap(t => t.players), gain = mean(now.map(p => p.overall - start.get(p.id)));
  expect(gain).toBeGreaterThan(0.3); expect(gain).toBeLessThan(1.5); for (const p of now) expect(p.overall - start.get(p.id)).toBe(p.gain ?? 0);
  for (const g of c.season.games.filter((_, i) => i % 250 === 0)) { const r = sim.simulateGame(...sim.teamsIn(c, g), sim.replayOptions(g)); expect([r.home.score, r.away.score]).toEqual([g.homeScore, g.awayScore]); }
  const first = sim.teamAt(careerTeam(c), c.season, 0); for (const p of first.players) expect(p.overall).toBe(start.get(p.id));
  expect(sim.preseasonRanks(c).size).toBe(360);
});

test("a player can redshirt once, before he plays, and keeps his year", () => {
  const c = newCareer({ id: "rs", coach: "T", teamId: league.teams[120].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false;
  const t = careerTeam(c), p = [...t.players].filter(x => x.year < 4).sort((a, b) => b.overall - a.overall)[0], year = p.year, go = to => { const s = simulation(c, to); while (!s.step()); };
  c.orders.starters = [p.id];
  expect(sim.setRedshirt(c, p.id, true)).toBe(""); expect(c.orders.starters).toEqual([]); expect(sim.availablePlayers(c).some(x => x.id === p.id)).toBe(false);
  go("month"); expect(c.season.stats[p.id]).toBeUndefined();
  const played = t.players.find(x => c.season.stats[x.id]?.gp); expect(sim.setRedshirt(c, played.id, true)).toBe("He has played this season.");
  go("end"); expect(c.season.stats[p.id]).toBeUndefined(); for (const x of c.spring.list) x.choice = "stay"; nextSeason(c);
  const q = careerTeam(c).players.find(x => x.id === p.id); expect(q.year).toBe(year); expect(q.redshirted).toBe(true); expect(c.redshirts).toEqual([]);
  expect(sim.setRedshirt(c, p.id, true)).toBe("He has already used his redshirt."); expect(c.inbox[0].grew.find(g => g.id === p.id).redshirt).toBe(true);
});
test("redshirts stop at three, can be ended early, and cover a season lost to injury", () => {
  const c = newCareer({ id: "rs2", coach: "T", teamId: league.teams[77].id, league: copy(league) }); openSeason(c);
  const l = careerTeam(c).players; for (const p of l.slice(0, 3)) expect(sim.setRedshirt(c, p.id, true)).toBe("");
  expect(sim.setRedshirt(c, l[3].id, true).startsWith("You can redshirt")).toBe(true); sim.setRedshirt(c, l[0].id, false); expect(c.redshirts).toHaveLength(2);
  const p = l[5]; c.season.stats[p.id] = { gp: 5 }; expect(sim.redshirtProblem(c, p)).toBe("He has played this season.");
  c.season.cases[p.id] = { injury: { severity: "season" }, since: 0, backOn: 200 }; expect(sim.redshirtProblem(c, p)).toBe(""); c.season.stats[p.id].gp = 15; expect(sim.redshirtProblem(c, p)).toBe("He has played this season.");
});
test("reputations rise and fall with results, and lasting success sticks", () => {
  const l = copy(league), up = l.teams[200], down = l.teams[10], start = [sim.reputation(up), sim.reputation(down)], homes = [up.homeLevel, down.homeLevel];
  const net = new Map(l.teams.map(t => [t.id, 0])); net.set(up.id, 28); net.set(down.id, -25);
  sim.moveLevels(l, net, null); const one = sim.reputation(up); expect(one).toBeGreaterThan(start[0]);
  for (let y = 0; y < 9; y++) sim.moveLevels(l, net, null);
  expect(sim.reputation(up)).toBeGreaterThan(one + 3); expect(sim.reputation(down)).toBeLessThan(start[1]); expect(up.homeLevel).toBeGreaterThan(homes[0]); expect(down.homeLevel).toBeLessThan(homes[1]);
  const cup = { field: [{ teamId: up.id }, { teamId: down.id }], games: [{ winner: up.id }], champion: up.id }, a = copy(l), b = copy(l), flat = new Map();
  sim.moveLevels(a, flat, cup); sim.moveLevels(b, flat, null); expect(a.teams[200].level).toBeGreaterThan(b.teams[200].level); expect(a.teams[200].level - b.teams[200].level).toBeGreaterThan(a.teams[10].level - b.teams[10].level);
  for (const t of l.teams) { expect(sim.reputation(t)).toBeGreaterThanOrEqual(1); expect(sim.reputation(t)).toBeLessThanOrEqual(99); }
});
test("a mid-major that keeps winning becomes a big name and keeps it, but one Cinderella run fades", () => {
  const story = f => { const l = copy(league), t = l.teams.find(x => sim.reputation(x) === 48), net = new Map(l.teams.map(x => [x.id, (rosterStrength(x) - 50) * 3.3])), out = [48]; for (let y = 0; y < 22; y++) { net.set(t.id, f(y)); sim.moveLevels(l, net, null); out.push(sim.reputation(t)); } return out; };
  const dynasty = story(y => (y < 15 ? 26 : 3)), once = story(y => (y === 0 ? 20 : 0));
  expect(dynasty[10]).toBeGreaterThan(60); expect(dynasty[15]).toBeGreaterThan(64);
  expect(dynasty[15] - dynasty[18]).toBeLessThan(0.4 * (dynasty[15] - 48)); expect(dynasty[22]).toBeGreaterThan(55);
  expect(once[1]).toBeGreaterThan(49); expect(once[10]).toBeLessThan(52);
});
test("a big name in a major conference slides when it keeps losing, and can come back", () => {
  const l = copy(league), major = l.conferences[0], t = l.teams.filter(x => x.conferenceId === major.id).sort((a, b) => b.level - a.level)[1], start = sim.reputation(t), net = new Map(l.teams.map(x => [x.id, (rosterStrength(x) - 50) * 3.3])), out = [];
  for (let y = 0; y < 20; y++) { net.set(t.id, y < 10 ? 0 : 26); sim.moveLevels(l, net, null); out.push(sim.reputation(t)); }
  expect(start - out[0]).toBeLessThan(5); expect(out[9]).toBeLessThan(start - 4); expect(out[19]).toBeGreaterThan(out[9] + 4);
  expect(Math.abs(mean(l.teams.map(x => x.level)) - mean(league.teams.map(x => x.level)))).toBeLessThan(1e-9);
});
