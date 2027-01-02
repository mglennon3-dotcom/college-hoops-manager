"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { ARCHETYPE_IDS, DIAL_KEYS, DIAL_LEANS, dialFits, dialReasons, startingSkills, simulateGame, newCareer, openSeason, careerTeam, KNOWING, knows, learnPackages, forgetPackages, replayOptions, loadCareer, rosterStrength, OFFENSES, DEFENSES } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), five = (...ids) => ids.map(archetype => ({ archetype })), middle = [...league.teams].sort((a, b) => rosterStrength(b) - rosterStrength(a)).slice(150, 210);

test("sliders lean on real archetypes, and ordinary matchups even out", () => {
  for (const k of DIAL_KEYS) for (const side of ["own", "theirs"]) for (const id in DIAL_LEANS[k][side]) expect(ARCHETYPE_IDS, k).toContain(id);
  const sum = Object.fromEntries(DIAL_KEYS.map(k => [k, 0])); let n = 0;
  for (let i = 0; i < 360; i++) { const f = dialFits(startingSkills(league.teams[i].players), startingSkills(league.teams[(i + 7) % 360].players)); n++; for (const k of DIAL_KEYS) sum[k] += f[k]; }
  for (const k of DIAL_KEYS) expect(Math.abs(sum[k] / n), k).toBeLessThan(0.25);
});
test("the types of players on both teams decide which way a slider goes, not their ratings", () => {
  const press = five("pest", "twoWay", "threeAndD", "bruiser", "rimProtector"), slow = five("floorGeneral", "sharpshooter", "pointForward", "stretchFour", "postScorer"), loose = five("pest", "sharpshooter", "threeAndD", "bruiser", "postScorer");
  expect(dialFits(press, loose).pressure).toBeGreaterThan(1); expect(dialFits(slow, press).pressure).toBeLessThan(0); expect(dialFits(press, loose).pressure).toBeGreaterThan(dialFits(press, slow).pressure);
  expect(dialReasons("pressure", press, loose, true).own).toContain("Defensive Pest");
});
/** Average margin over even opponents with these settings. */
const margin = (orders, n = 700) => { let m = 0; for (let i = 0; i < n; i++) { const a = middle[i % 60], b = middle[(i + 1 + i % 7) % 60], g = simulateGame(a, b, { seed: `t${i}`, neutral: true, skills: true, spots: true, share: true, roles: true, tactics: true, orders: { home: orders(dialFits(startingSkills(a.players), startingSkills(b.players))) }, without: ["injuries"] }); m += g.home.score - g.away.score; } return m / n; };
test("good settings win points, bad ones lose them, and the staff holds its own", () => {
  const all = way => f => ({ style: Object.fromEntries(["pace", "pressure", "crashBoards", "threes"].map(k => [k, 2 * way * Math.sign(f[k])])), stars: 2 * way * Math.sign(f.stars) }), good = margin(all(1)), bad = margin(all(-1)), staff = margin(() => ({ style: { pace: 2, pressure: -2, crashBoards: 2, threes: 2 }, stars: -2, auto: true }));
  expect(good).toBeGreaterThan(1); expect(bad).toBeLessThan(-3); expect(Math.abs(staff)).toBeLessThan(1.8);
});
test("knowing a style helps, and it comes from running it", () => {
  const t = copy(league.teams[9]), twin = { ...copy(t), id: "x", players: copy(t.players).map(p => ({ ...p, id: `x${p.id}` })) }; let m = 0;
  for (let i = 0; i < 900; i++) { const g = simulateGame(t, twin, { seed: `k${i}`, neutral: true, skills: true, tactics: true, known: [[95, 95], [20, 20]], without: ["injuries"] }); m += g.home.score - g.away.score; } expect(m / 900).toBeGreaterThan(3);
  const old = t.packages.offense, fresh = Object.keys(OFFENSES).find(x => x !== old); expect(knows(t, "offense", old)).toBe(KNOWING.usual); expect(knows(t, "offense", fresh)).toBe(KNOWING.fresh);
  let k; for (let i = 0; i < 15; i++) k = learnPackages(t, { offense: fresh, defense: t.packages.defense }, k); const at = (x, kind = "offense", id = fresh) => knows(t, kind, id, x);
  expect(t.known).toBeUndefined(); expect(at(k)).toBeGreaterThan(60); expect(at(k, "offense", old)).toBeLessThan(KNOWING.usual); expect(at(k, "defense", t.packages.defense)).toBeGreaterThan(85);
  const few = forgetPackages(k, 0.1), many = forgetPackages(k, 0.9); expect(at(few)).toBeLessThan(at(many)); expect(at(many)).toBeLessThan(at(k));
});
test("games keep what they were played with, teams learn all season, and older saves catch up", () => {
  const c = newCareer({ id: "tac", coach: "Old", teamId: league.teams[3].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false; expect(c.orders.auto).toBe(true);
  const run = sim.simulation(c, "month"); while (!run.step()); const at = id => c.league.teams.find(t => t.id === id), t = careerTeam(c), before = JSON.stringify(c.season.known), now = x => knows(careerTeam(x), "offense", x.packages.offense, sim.knownNow(x, careerTeam(x)));
  expect(now(c)).toBeGreaterThan(KNOWING.usual); expect(t.known).toBeUndefined();
  for (const g of c.season.games.filter((g, i) => i % 9 === 0 || g.home === t.id || g.away === t.id)) { const r = simulateGame(at(g.home), at(g.away), replayOptions(g)); expect(r.home.score).toBe(g.homeScore); expect(r.away.score).toBe(g.awayScore); } expect(JSON.stringify(c.season.known)).toBe(before);
  const old = copy(c); old.v = 20; delete old.orders.auto; delete old.season.known; const back = loadCareer(old); expect(back.orders.auto).toBe(true); expect(Math.abs(now(back) - now(c))).toBeLessThan(0.01);
  const end = sim.simulation(c, "end"); while (!end.step()); const last = now(c); sim.nextSeason(c); expect(c.season.known).toBeUndefined(); expect(now(c)).toBeLessThan(last); expect(now(c)).toBeGreaterThan(KNOWING.fresh);
});
test("every style says how it works and where its shots come from", () => {
  const text = require("fs").readFileSync(`${__dirname}/../../js/pages.js`, "utf8"), read = name => Function(`return ${text.match(new RegExp(`const ${name} = (\\{[\\s\\S]*?\\});?\\n(?:/\\*|const)`))[1]}`)(), how = read("STYLE_HOW"), mix = read("SHOT_MIX");
  for (const id of Object.keys({ ...OFFENSES, ...DEFENSES })) { expect(how[id].length, id).toBeGreaterThan(40); expect(mix[id].reduce((a, b) => a + b, 0), id).toBe(100); }
});
