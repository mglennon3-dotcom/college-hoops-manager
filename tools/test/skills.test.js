"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { ARCHETYPES, ARCHETYPE_IDS, ARCHETYPE_SHIFTS, BODY_KEYS, OVERALL_WEIGHT, archetypesAt, chemistry, suitFit, packageFits, startingSkills, toSkills, OFFENSES, DEFENSES, OFFENSE_IDS, DEFENSE_IDS, simulateGame, pickFive, LINEUP_PRESETS, loadCareer, newCareer, openSeason, careerTeam } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), all = league.teams.flatMap(t => t.players);

test("every player has an archetype from his position and all the ratings", () => {
  for (const p of all) {
    expect(archetypesAt(p.position)).toContain(p.archetype);
    for (const k of BODY_KEYS) { expect(p.ratings[k]).toBeGreaterThanOrEqual(1); expect(p.ratings[k]).toBeLessThanOrEqual(99); }
  }
  for (const pos of [1, 2, 3, 4, 5]) { const here = all.filter(p => p.position === pos); for (const a of archetypesAt(pos)) expect(here.filter(p => p.archetype === a).length / here.length, a).toBeGreaterThan(0.1); }
});
test("archetypes change what a player is good at, not how good he is", () => {
  for (const pos in ARCHETYPE_SHIFTS) for (const a in ARCHETYPE_SHIFTS[pos]) expect(Math.abs(Object.keys(OVERALL_WEIGHT).reduce((t, k) => t + OVERALL_WEIGHT[k] * (ARCHETYPE_SHIFTS[pos][a][k] ?? 0), 0)), a).toBeLessThan(1e-9);
  const mean = (a, k) => { const l = all.filter(p => p.archetype === a); return l.reduce((t, p) => t + (k === "overall" ? p.overall : p.ratings[k]), 0) / l.length; };
  expect(mean("sharpshooter", "three")).toBeGreaterThan(mean("slasher", "three") + 8); expect(mean("slasher", "rim")).toBeGreaterThan(mean("sharpshooter", "rim") + 8);
  expect(mean("bruiser", "strength")).toBeGreaterThan(mean("stretchFour", "strength") + 8); expect(mean("rimProtector", "block")).toBeGreaterThan(mean("postScorer", "block") + 6);
  for (const pos of [1, 2, 5]) { const m = archetypesAt(pos).map(a => mean(a, "overall")); expect(Math.max(...m) - Math.min(...m)).toBeLessThan(3); }
});
test("packages name real archetypes, and having them helps the fit", () => {
  for (const x of [...Object.values(OFFENSES), ...Object.values(DEFENSES)]) { expect(x.suits.length).toBeGreaterThan(1); for (const a of x.suits) expect(ARCHETYPE_IDS).toContain(a); }
  const plain = startingSkills(league.teams[0].players).map(s => ({ ...s, archetype: "none" })), five = [...plain]; five[4] = { ...five[4], archetype: "postScorer" };
  expect(suitFit(five, OFFENSES.postUp)).toBeGreaterThan(suitFit(plain, OFFENSES.postUp)); expect(suitFit(five, OFFENSES.motion)).toBe(suitFit(plain, OFFENSES.motion));
});
test("chemistry rewards players who go together and averages out", () => {
  const s = (archetype, more = {}) => ({ archetype, handle: 0, defReb: 0, block: 0, three: 0, ...more });
  const good = [s("floorGeneral", { handle: 1 }), s("sharpshooter"), s("threeAndD"), s("stretchFour", { defReb: 1 }), s("postScorer", { block: 1 })];
  const bad = [s("pest"), s("slasher"), s("twoWay"), s("none"), s("postScorer")];
  expect(chemistry(good).offense).toBeGreaterThan(0.4); expect(chemistry(bad).offense).toBeLessThan(-0.5); expect(chemistry(bad).defense).toBeLessThan(-0.1); expect(chemistry(bad, false).defense).toBeLessThan(-0.5);
  expect(chemistry([s("pest"), s("slasher"), s("threeAndD"), s("stretchFour"), s("stretchBig")]).notes.filter(n => !n.good).map(n => n.text.slice(0, 34))).toEqual(["Nobody here is made to run the off", "Nobody here is made to rebound: tr", "Nobody here is made to defend the "]);
  // Ratings don't count, so a weak team isn't marked down twice. Older games are played again with the ratings they used.
  const low = good.map(p => ({ ...p, handle: -3, defReb: -3, block: -3 })); expect(chemistry(low)).toEqual(chemistry(good)); expect(chemistry(low, false).defense).toBeLessThan(chemistry(good, false).defense);
  let o = 0, d = 0; for (const t of league.teams) { const c = chemistry(startingSkills(t.players)); o += c.offense; d += c.defense; }
  expect(Math.abs(o / 360)).toBeLessThan(0.08); expect(Math.abs(d / 360)).toBeLessThan(0.08);
});
test("each newer rating helps, and only when it counts", () => {
  const t = league.teams[50], play = (key, skills) => { const up = { ...t, players: t.players.map(p => ({ ...p, ratings: { ...p.ratings, [key]: Math.min(99, p.ratings[key] + 30) } })) }, twin = { ...t, id: "x", players: t.players.map(p => ({ ...p, id: `x${p.id}` })) };
    let m = 0; for (let i = 0; i < 1500; i++) { const g = simulateGame(up, twin, { seed: `b${i}`, neutral: true, skills, without: ["injuries"] }); m += g.home.score - g.away.score; } return m / 1500; };
  for (const k of ["strength", "speed", "athleticism", "iq"]) expect(play(k, true), k).toBeGreaterThan(play(k, false) + 0.3);
});
test("the fastest and closing lineups do what they say", () => {
  const t = league.teams[9], five = id => pickFive(t.players, LINEUP_PRESETS.find(p => p[0] === id)[3], t.packages), avg = (l, k) => l.reduce((x, p) => x + (p.ratings[k] ?? p[k]), 0) / 5;
  expect(avg(five("fastest"), "speed")).toBeGreaterThan(avg(five("biggest"), "speed")); expect(avg(five("closing"), "ft")).toBeGreaterThanOrEqual(avg(five("overall"), "ft"));
});
test("an older save keeps its players' ratings and gains archetypes", () => {
  const c = newCareer({ id: "s", coach: "T", teamId: league.teams[9].id, league: copy(league) }); openSeason(c);
  const old = copy(c); old.v = 4; for (const t of old.league.teams) for (const p of t.players) { delete p.archetype; for (const k of BODY_KEYS) delete p.ratings[k]; }
  const d = loadCareer(copy(old));
  careerTeam(d).players.forEach((p, i) => { for (const [k, v] of Object.entries(careerTeam(old).players[i].ratings)) expect(p.ratings[k]).toBe(v); expect(ARCHETYPE_IDS).toContain(p.archetype); });
});
test("every archetype has ratings that matter, and every style explains who fits it", () => {
  const { ARCHETYPE_KEYS } = sim, text = require("fs").readFileSync(`${__dirname}/../../js/pages.js`, "utf8"), why = Function(`return ${text.match(/const STYLE_WHY = (\{[\s\S]*?\n\});/)[1]}`)();
  for (const id of ARCHETYPE_IDS) { expect(ARCHETYPE_KEYS[id].length, id).toBeGreaterThan(1); expect(ARCHETYPE_KEYS[id].length).toBeLessThan(5); }
  for (const [id, x] of Object.entries({ ...OFFENSES, ...DEFENSES })) expect(Object.keys(why[id]).sort(), id).toEqual([...x.suits].sort());
});
