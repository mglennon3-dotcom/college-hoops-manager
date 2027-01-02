"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { STORIES, EARS, EAR, MOVES, COACH_STYLES, WOBBLE, WOBBLE_ANSWERS, REASONS, GROWTH, makeClass, clubOf, rivalCoach, newCareer, openSeason, simulation, nextSeason, careerTeam, loadCareer, findRecruit, addToBoard, makeMove, knowsStory, knowsEar, storyText, raceFor, pipeline, afterCommits, answerWobble, myWobbles, decisionDay, moveStanding, personalPull, recruitThoughts, closeSpring, rivalWobbles, openSpots } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const begin = (id, n = 120) => { const c = newCareer({ id, coach: "T", teamId: league.teams[n].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false; return c; };
const go = (c, to) => { const s = simulation(c, to); while (!s.step()); };
const begun = begin("char"), ended = copy(begun); go(ended, "end");

test("everyone has a story and someone he listens to, and twins belong together", () => {
  const l = makeClass(league, "s", 2027), by = new Map(l.map(r => [r.id, r])); for (const r of l) { expect(Object.keys(STORIES)).toContain(r.story); expect(Object.keys(EARS)).toContain(r.ear); expect(storyText(begun, r).includes("undefined")).toBe(false); }
  const twins = l.filter(r => r.twin); expect(twins.length).toBeGreaterThan(3); for (const r of twins) { const t = by.get(r.twin); expect(t.twin).toBe(r.id); expect(t.home).toBe(r.home); expect(t.name.split(" ").slice(1)).toEqual(r.name.split(" ").slice(1)); expect(r.story).toBe("twin"); }
  expect(l.filter(r => r.story === "legacy").every(r => league.teams.some(t => t.id === r.legacy))).toBe(true); expect(new Set(l.map(r => r.name)).size).toBe(l.length);
});
test("his high school coach tells you his story, and winning over the right person helps", () => {
  const c = copy(begun); c.money.fund = 1e6; const score = r => raceFor(c, r).list.find(x => x.id === c.teamId).score;
  for (const kind of ["mom", "club", "school"]) {
    const r = c.recruiting.class.find(x => x.ear === kind && !x.twin && x.after.length > 2 && !c.recruiting.board[x.id]); addToBoard(c, r.id); const b = c.recruiting.board[r.id]; b.bond = 20; expect(knowsStory(c, r)).toBe(false); expect(knowsEar(c, r)).toBe(false);
    const by = EARS[kind].by, other = by === "school" ? "coach" : "school"; c.season.day += 7; expect(makeMove(c, r.id, other)).toBe(""); expect(b.ear).toBeUndefined(); expect(knowsEar(c, r)).toBe(true); expect(knowsStory(c, r)).toBe(other === "school"); const before = score(r), bond = b.bond;
    c.season.day += 7; expect(makeMove(c, r.id, by)).toBe(""); expect(b.ear).toBe(true); expect(b.bond).toBeGreaterThan(bond + EAR.bond - 1); expect(score(r)).toBeGreaterThan(before + EAR.worth); expect(recruitThoughts(c, r).some(x => x.text.includes("won over"))).toBe(true);
  }
  const r = c.recruiting.class.find(x => x.ear === "self" && !c.recruiting.board[x.id]); addToBoard(c, r.id); c.season.day += 7; expect(makeMove(c, r.id, "teammate")).toBe("");
});
test("stories pull where they should", () => {
  const c = copy(begun), t = careerTeam(c), r = c.recruiting.class[0], parts = { growth: 0.5, money: 0.5, role: 0.5 }; const pull = (s, more = {}) => STORIES[s].pull({ ...r, ...more }, t, parts, 50);
  expect(pull("twin", { twinAt: t.id })).toBeGreaterThan(pull("twin", { twinAt: "x" }) + 3); expect(pull("legacy", { legacy: t.id })).toBe(3); for (const s in STORIES) expect(Math.abs(pull(s))).toBeLessThan(6);
  const list = c.recruiting.class, a = list.find(x => x.twin), b = list.find(x => x.id === a.twin); a.commit = t.id; sim.tellTwin(list, a); expect(b.twinAt).toBe(t.id); a.commit = null; sim.tellTwin(list, a); expect(b.twinAt).toBeUndefined();
});
test("signing from a travel club opens a pipeline to the next player there, and it fades", () => {
  const c = copy(begun), t = careerTeam(c), list = c.recruiting.class, a = list.find(x => list.some(y => y !== x && clubOf(c.league, y).id === clubOf(c.league, x).id)), b = list.find(x => x !== a && clubOf(c.league, x).id === clubOf(c.league, a).id); expect(pipeline(c, b)).toBe(0);
  a.commit = t.id; afterCommits(c, [a]); expect(pipeline(c, b)).toBe(1); const d = copy(begun); addToBoard(c, b.id); addToBoard(d, b.id); expect(c.recruiting.board[b.id].bond).toBe(d.recruiting.board[b.id].bond + sim.PIPE.bond); expect(clubOf(c.league, a).name.length).toBeGreaterThan(4);
});
test("other schools have coaches with their own ways", () => {
  const all = league.teams.map(t => rivalCoach(league, t.id)); for (const k in COACH_STYLES) expect(all.filter(x => x.style === k).length).toBeGreaterThan(20); expect(rivalCoach(league, league.teams[3].id)).toEqual(all[3]);
  const c = copy(begun), by = s => mean(c.recruiting.class.filter(r => r.stars === 2).flatMap(r => r.after.filter(x => rivalCoach(c.league, x[0]).style === s).map(x => x[1]))); for (let w = 0; w < 15; w++) sim.rivalWeek(c.league, c.recruiting.class, w * 7); expect(by("grinder")).toBeGreaterThan(by("stargazer") + 5);
});
test("some commitments wobble, yours come to you first, and your answer matters", () => {
  const l = copy(ended), n = l.news.length; expect(n).toBeGreaterThan(0); let stays = 0, n2 = 0;
  const c = copy(begun), t = careerTeam(c), rs = c.recruiting.class.filter(r => !r.twin).slice(0, 3); for (const r of rs) { addToBoard(c, r.id); Object.assign(c.recruiting.board[r.id], { bond: 60, joined: 1, wobble: 20 }); r.commit = t.id; }
  c.season.day = 20; rs.forEach((r, i) => c.inbox.unshift({ id: 800 + i, kind: "wobble", recruit: r.id, name: r.name, why: "x", day: 20, year: c.startYear, answer: null }));
  answerWobble(c, 800, "go"); expect(rs[0].commit).toBeNull(); expect(rs[0].day).toBeGreaterThan(20); answerWobble(c, 801, "role"); expect(c.inbox.find(m => m.id === 801).stays).toBe(rs[1].commit === t.id); expect(answerWobble(c, 801, "go")).toBe("");
  myWobbles(c, 40); expect(c.inbox.find(m => m.id === 802).answer).toBe("ignored"); for (let i = 0; i < 400; i++) { const d = { ...c, recruiting: { ...c.recruiting, board: { [rs[2].id]: { bond: 60, wobble: 1 } } }, inbox: [{ id: 1, kind: "wobble", recruit: rs[2].id, day: i, answer: null }], news: [] }; rs[2].commit = t.id; answerWobble(d, 1, "call"); n2++; stays += d.inbox[0].stays; } expect(stays / n2).toBeGreaterThan(0.5); expect(stays / n2).toBeLessThan(0.8);
  const list = copy(begun.recruiting.class); for (const r of list) r.commit = league.teams[5].id; let gone = 0; for (let w = 1; w < 16; w++) gone += rivalWobbles(league, list, begun.season, w * 7, null).length; expect(gone / list.length).toBeGreaterThan(0.02); expect(gone / list.length).toBeLessThan(0.15);
});
test("recruits hear what kind of coach you are", () => {
  const c = copy(begun), r = c.recruiting.class.find(x => x.cares === "loyal"); addToBoard(c, r.id); const b = c.recruiting.board[r.id], was = personalPull(c, r, b); moveStanding(c, "word", 30); expect(personalPull(c, r, b)).toBeGreaterThan(was + 1);
  const d = copy(ended); d.standing = { word: 90, develops: 50, pros: 50 }; nextSeason(d); expect(d.standing.word).toBeLessThan(90); for (const k in d.standing) { expect(d.standing[k]).toBeGreaterThanOrEqual(1); expect(d.standing[k]).toBeLessThanOrEqual(99); }
});
test("decision day has hats on the table and a reason", () => {
  const c = copy(begun); let n = 0; for (const r of c.recruiting.class.filter(x => x.after.length > 2).slice(0, 40)) { c.recruiting.board[r.id] = { hours: 0, bond: 50, offer: true, nil: 1, promise: null, done: {} }; r.commit = n++ % 2 ? c.teamId : r.after[0][0]; const d = decisionDay(c, r); expect(d.hats).toContain(r.commit); expect(d.hats).toContain(c.teamId); expect(d.hats.length).toBeLessThanOrEqual(3); expect(Object.keys(REASONS)).toContain(d.why); delete c.recruiting.board[r.id]; r.commit = null; }
});
test("nothing about being recruited stays with a player, and yesterday's saves open", () => {
  const c = copy(ended); closeSpring(c); nextSeason(c); for (const t of c.league.teams) { expect(t.players.length).toBeLessThanOrEqual(GROWTH.mostPlayers); for (const p of t.players) for (const k of ["story", "ear", "twin", "twinAt", "legacy", "left"]) expect(p[k]).toBeUndefined(); }
  const old = copy(begun); old.v = 9; delete old.standing; for (const r of old.recruiting.class) for (const k of ["story", "ear", "twin", "twinAt", "legacy"]) delete r[k]; const d = loadCareer(old); openSeason(d); expect(d.v).toBe(sim.SAVE_VERSION); expect(d.recruiting.class.every(r => r.story)).toBe(true); go(d, "month"); expect(d.season.games.length).toBeGreaterThan(0);
});
