"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { STORY, newCareer, openSeason, simulation, nextSeason, loadCareer, careerTeam, roster, winningShot, simulateGame, replayOptions, teamsIn, stormDay, rememberPast, grudges, revengeDay, seniorsOf, answerSeniors, feudDay, answerFeud, peaceChance, answerShot, heatOf, runDay } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), play = (c, to) => { c.stopForInjuries = false; const s = simulation(c, to); while (!s.step()); }, mood = (c, id) => c.moods[id]?.v ?? 0;
const sameGames = c => c.season.games.every(g => { const r = simulateGame(...teamsIn(c, g), replayOptions(g)); return r.home.score === g.homeScore && r.away.score === g.awayScore; });
const begun = newCareer({ id: "story", coach: "T", teamId: league.teams[110].id, league: copy(league) }); openSeason(begun); const mid = copy(begun); play(mid, "month"); const ended = copy(mid); play(ended, "end");

test("a winning shot is the last lead change, by the winners, right at the end", () => {
  let n = 0; for (const g of ended.season.games.slice(0, 2500)) { const x = winningShot(ended, g); if (!x) continue; n++; expect(x.team).toBe(g.homeScore > g.awayScore ? g.home : g.away); expect(x.clock).toBeLessThanOrEqual(STORY.shot.seconds); expect(Math.abs(g.homeScore - g.awayScore)).toBeLessThan(4); expect(ended.league.teams.flatMap(t => t.players).concat(Object.values(ended.season.gone ?? {})).some(p => p.id === x.player)).toBe(true); }
  expect(n).toBeGreaterThan(8); expect(n).toBeLessThan(90);
});
test("what you say after a big shot matters to him and the others", () => {
  const c = copy(mid), p = roster(c)[0], say = o => { const d = copy(c); d.moods = {}; d.inbox.unshift({ id: 900, kind: "shot", player: p.id, answer: null, year: d.startYear }); answerShot(d, 900, o); return d; }; expect(mood(say("enjoy"), p.id)).toBeGreaterThan(0); expect(mood(say("ground"), p.id)).toBeLessThan(0); expect(say("ground").standing.develops).toBeGreaterThan(c.standing.develops);
});
test("fans storm the court for a great win, and the conference sends a bill", () => {
  const c = copy(mid), opp = c.league.teams[3].id, g = (h, a, home = c.teamId) => ({ id: 1, home, away: opp, homeScore: h, awayScore: a }), at = (us, them) => new Map([[c.teamId, us], [opp, them]]), n = d => d.inbox.filter(m => m.kind === "storm").length, go = (...x) => { const d = copy(c); stormDay(d, ...x); return d; };
  const d = go(g(70, 68), at(120, 5)); expect(n(d)).toBe(1); expect(d.season.interest[c.teamId]).toBeGreaterThan(c.season.interest[c.teamId]); expect(d.money.year.gameday).toBeGreaterThan(c.money.year.gameday); expect(n(go(g(60, 68), at(120, 5)))).toBe(0); expect(n(go(g(70, 68), at(8, 5)))).toBe(0); expect(n(go(g(70, 68), at(120, 90)))).toBe(0);
});
test("players who left and recruits who said no are remembered, and games against them mean more", () => {
  const c = copy(ended), g = c.season.games.find(x => x.home === c.teamId && !x.cup), them = c.league.teams.find(t => t.id === g.away), p = [...them.players].sort((a, b) => b.overall - a.overall)[0]; rememberPast(c, [{ id: p.id, name: p.name, how: "left", to: them.id, year: c.startYear }]); expect(grudges(c, them.id)[0].player.id).toBe(p.id); const heat = heatOf(c.league, c.teamId, them.id); c.news = []; revengeDay(c, g); expect(heatOf(c.league, c.teamId, them.id)).toBeGreaterThan(heat); expect(c.news[0].text).toContain("left you");
  rememberPast(c, Array.from({ length: 60 }, (_, i) => ({ id: `x${i}`, name: "N", how: "passed", to: "t", year: c.startYear }))); expect(c.past.length).toBe(STORY.revenge.most);
});
test("senior night: they start if you say so, and it still replays", () => {
  const run = option => { const c = copy(mid); for (const p of roster(c).slice(0, 3)) p.year = 4; while (!c.inbox.some(m => m.kind === "seniors")) sim.playCareerDay(c, sim.careerSeason(c)); const m = c.inbox.find(x => x.kind === "seniors"); answerSeniors(c, m.id, option); while (!c.season.seniors.done) sim.playCareerDay(c, sim.careerSeason(c)); return [c, c.season.games.find(g => g.id === m.game), m]; };
  const [c, g, m] = run("start"), box = simulateGame(...teamsIn(c, g), replayOptions(g)).home.players, old = seniorsOf(c).filter(p => !g.out.includes(p.id)); expect(g.home).toBe(c.teamId); expect(old.length).toBeGreaterThan(1); for (const p of old.slice(0, 5)) expect(box.find(l => l.playerId === p.id).started).toBe(true); expect(c.season.fixtures.some(f => f.home === c.teamId && !f.cup && !f.neutral)).toBe(false); expect(m.list.length).toBeGreaterThan(1); expect(sameGames(c)).toBe(true);
  const [d] = run("usual"); expect(mood(c, old[0].id)).toBeGreaterThanOrEqual(mood(d, old[0].id));
});
test("feuds come up in unhappy rooms, and every answer has a price", () => {
  let happy = 0, sad = 0; for (let i = 0; i < 120; i++) for (const low of [true, false]) { const c = copy(begun); c.season.seed = `f${i}`; for (const p of roster(c)) c.moods[p.id] = { v: low ? -20 : 20, patience: 0 }; c.inbox = []; feudDay(c, 33); const n = c.inbox.length; if (low) sad += n; else happy += n; if (n) { const m = c.inbox[0]; expect(m.a.id === m.b.id).toBe(false); } } expect(sad).toBeGreaterThan(happy); expect(sad).toBeLessThan(70);
  const c = copy(begun), [a, b] = roster(c), ask = o => { const d = copy(c); d.moods = {}; d.inbox.unshift({ id: 800, kind: "feud", a: { id: a.id, name: a.name }, b: { id: b.id, name: b.name }, answer: null, year: d.startYear, day: 0 }); answerFeud(d, 800, o); return [mood(d, a.id), mood(d, b.id)]; }; expect(ask("a")[0]).toBeGreaterThan(0); expect(ask("a")[1]).toBeLessThan(-5); const t = ask("talk"); expect(t[0]).toBe(t[1]); expect(ask("ignored")[0]).toBeLessThan(0); expect(peaceChance(c)).toBeGreaterThanOrEqual(0.25);
});
test("a low seed that keeps winning in March gets loved, once for each round", () => {
  const c = copy(ended), cup = c.season.cups.national, t = c.league.teams[250], other = c.league.teams[1]; c.season.runs = {}; const was = c.season.interest[t.id]; cup.games = ["First Round", "Second Round"].map(round => ({ round, a: { teamId: t.id, seed: 13 }, b: { teamId: other.id, seed: 4 }, winner: t.id })); runDay(c); const now = c.season.interest[t.id]; expect(now).toBeGreaterThan(was); expect(t.honors).toBeGreaterThan(0); runDay(c); expect(c.season.interest[t.id]).toBe(now);
});
test("a whole year of it replays, and an older save opens", () => {
  expect(sameGames(ended)).toBe(true); const old = copy(mid); old.v = 19; delete old.past; delete old.season.seniors; const c = loadCareer(old); expect(c.v).toBe(sim.SAVE_VERSION); play(c, "end"); nextSeason(c); expect(c.season.seniors ?? null).toBeNull(); expect(Array.isArray(c.past)).toBe(true);
});
