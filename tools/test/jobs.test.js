"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { JOB, newCareer, openSeason, simulation, nextSeason, loadCareer, careerTeam, closeSpring, takeJob, jobSpring, jobOffers, carousel, jobTalk, answerRumor, rumorPull, rivalCoach, coachTotals, myTeamIn, addToBoard, onBoard, ledger, heatOf, RIVALRY, simulateGame, replayOptions, teamsIn, treeSpring, treeAt, placeProblem } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), play = (c, to) => { c.stopForInjuries = false; const s = simulation(c, to); while (!s.step()); };
const sameGames = c => c.season.games.every(g => { const r = simulateGame(...teamsIn(c, g), replayOptions(g)); return r.home.score === g.homeScore && r.away.score === g.awayScore; });
const begun = newCareer({ id: "job", coach: "Pat", teamId: league.teams[140].id, league: copy(league) }); openSeason(begun); const ended = copy(begun); play(ended, "end");
const open = (c, n = 2) => { c.job.offers = c.league.teams.filter(t => t.id !== c.teamId && t.level > careerTeam(c).level + 0.1).slice(0, n).map(t => ({ id: t.id, pay: 5e5 })); return c.job.offers.map(o => o.id); };

test("good seasons make you safer and better known, bad ones get you fired, but not at once", () => {
  const judge = (result, won, security, since) => { const c = copy(ended); c.job = { ...c.job, judged: null, security, name: 50, since }; c.money.result = result; c.money.goal = { wins: sim.regularWins(c) + won }; c.inbox = []; jobSpring(c); return c; };
  const good = judge("beat", -5, 60, ended.startYear - 3), bad = judge("missed", 8, 60, ended.startYear - 3); expect(good.job.security).toBeGreaterThan(bad.job.security + 20); expect(good.job.name).toBeGreaterThan(bad.job.name + 10); expect(bad.job.fired).toBe(false);
  const out = judge("missed", 8, 22, ended.startYear - 3); expect(out.job.fired).toBe(true); expect(out.job.offers.length).toBeGreaterThan(1); expect(out.inbox.some(m => m.kind === "job" && m.about === "fired")).toBe(true); for (const o of out.job.offers) expect(out.league.teams.find(t => t.id === o.id).level).toBeLessThan(careerTeam(out).level + 0.05);
  expect(judge("missed", 8, 22, ended.startYear).job.fired).toBe(false); const again = copy(good); jobSpring(again); expect(again.job.security).toBe(good.job.security);
});
test("coaches change elsewhere every year, and only better schools call, if your name is good", () => {
  const c = copy(ended), was = new Map(c.league.teams.map(t => [t.id, rivalCoach(c.league, t.id).name])); c.startYear++; const list = carousel(c); expect(list.length).toBeGreaterThan(20); expect(list.length).toBeLessThan(75); expect(list.filter(id => rivalCoach(c.league, id).name !== was.get(id)).length).toBeGreaterThan(list.length * 0.9); expect(list.includes(c.teamId)).toBe(false);
  c.job.name = 80; const o = jobOffers(c, c.league.teams.map(t => t.id)); for (const x of o) expect(c.league.teams.find(t => t.id === x.id).level).toBeGreaterThan(careerTeam(c).level); c.job.name = 40; expect(jobOffers(c, c.league.teams.map(t => t.id))).toBeNull();
});
test("a new job brings new players, staff and money, and keeps your history", () => {
  const c = copy(ended), old = c.teamId, first = { ...c.season.records[old] }, [id] = open(c), wins = coachTotals(c).wins, standing = { ...c.standing }; expect(takeJob(c, "nowhere").length).toBeGreaterThan(0);
  const r = c.recruiting.class.filter(x => x.commit && x.commit !== old && x.stars <= 3).filter((x, i, l) => l.findIndex(y => y.position === x.position) === i); for (const x of r) { x.commit = old; if (Object.keys(c.recruiting.board).length < sim.SCOUT.mostBoard) { c.recruiting.board[x.id] = { bond: 95, nil: 1, hours: 0, deal: 0 }; } }
  expect(takeJob(c, id)).toBe(""); expect(c.teamId).toBe(id); expect(c.job.since).toBe(c.startYear + 1); expect(c.job.was[0].teamId).toBe(old); expect(c.history.length).toBe(1); expect(c.history[0].teamId).toBe(old); expect(c.history[0].wins).toBe(first.wins); expect(coachTotals(c).wins).toBe(wins); expect(coachTotals(c).seasons).toBe(1); expect(c.standing.develops).toBe(standing.develops); expect(c.promises).toEqual([]); expect(Object.keys(c.money.deals).every(x => careerTeam(c).players.some(p => p.id === x))).toBe(true);
  for (const x of c.spring.list) expect(careerTeam(c).players.some(p => p.id === x.id)).toBe(true); const came = c.inbox.find(m => m.about === "hired").came; expect(came.length).toBeGreaterThan(0); for (const x of came) expect(c.recruiting.class.find(y => y.id === x.id).commit).toBe(id); expect(heatOf(c.league, old, id)).toBeGreaterThanOrEqual(RIVALRY.heated);
  expect(takeJob(c, id).length).toBeGreaterThan(0); expect(sameGames(c)).toBe(true); closeSpring(c); expect(sameGames(c)).toBe(true); expect(myTeamIn(c, c.startYear)).toBe(old); const picks = c.book.drafts[0].picks.filter(x => x.teamId === old).length; expect(coachTotals(c).picks).toBe(picks); expect(c.spring.picks).toBe(picks);
  nextSeason(c); expect(c.history.length).toBe(1); expect(myTeamIn(c, c.startYear)).toBe(id); expect(Number.isFinite(ledger(c).end)).toBe(true); expect(c.season.fixtures.some(f => [f.home, f.away].includes(id) && [f.home, f.away].includes(old))).toBe(true);
  play(c, "end"); expect(sameGames(c)).toBe(true); nextSeason(c); expect(c.history.length).toBe(2); expect(c.history[0].teamId).toBe(id); expect(coachTotals(loadCareer(copy(c))).seasons).toBe(3);
});
test("a coach who's let go and doesn't choose takes the best job there is", () => {
  const c = copy(ended); c.job.fired = true; const [id] = open(c); nextSeason(c); expect(c.teamId).toBe(id); expect(c.job.was[0].fired).toBe(true); expect(c.job.fired).toBe(false); expect(c.season.games.length).toBe(0); const d = copy(ended); open(d); nextSeason(d); expect(d.teamId).toBe(ended.teamId); expect(d.job.offers).toBeNull();
});
test("talk about your job gets out when it's shaky, and what you say matters", () => {
  const c = copy(begun); play(c, "month"); play(c, "month"); const shaky = (security, since) => { const d = copy(c); d.job.security = security; d.job.since = since; d.inbox = []; jobTalk(d, JOB.talk); return d; }, d = shaky(25, c.startYear - 3); expect(d.inbox[0].kind).toBe("hotseat"); expect(rumorPull(d)).toBe(JOB.rumor.none); answerRumor(d, d.inbox[0].id, "deny"); expect(rumorPull(d)).toBe(JOB.rumor.deny);
  expect(shaky(85, c.startYear - 3).inbox.length).toBe(0); expect(shaky(25, c.startYear).inbox.length).toBe(0); d.startYear++; expect(rumorPull(d)).toBe(0);
});
test("good assistants get schools of their own", () => {
  let n = 0; for (let i = 0; i < 24; i++) { const c = copy(ended); c.id = `t${i}`; c.tree = []; c.inbox = []; for (const j of ["offense", "defense", "recruiting", "development"]) { const x = careerTeam(c).staff[j]; delete x.interim; x.experience = 9; for (const k in x.ratings) x.ratings[k] = 75; } for (const t of c.league.teams) t.level = Math.min(t.level, careerTeam(c).level); const names = Object.values(careerTeam(c).staff).map(x => x.name); treeSpring(c); if (!c.tree.length) continue; n++; const x = c.tree[0]; expect(names.includes(x.name)).toBe(true); expect(rivalCoach(c.league, x.teamId).name).toBe(x.name); expect(treeAt(c, x.teamId).was).toBe(x.was); expect(careerTeam(c).staff[x.was].interim).toBe(true); }
  expect(n).toBeGreaterThan(1); expect(n).toBeLessThan(14);
});
test("a save from before jobs opens, in the season and in the spring", () => {
  for (const base of [begun, ended]) { const old = copy(base); old.v = 17; for (const k of ["job", "tree", "filed"]) delete old[k]; delete old.league.coaches; old.inbox = old.inbox.filter(m => m.kind !== "job" && m.kind !== "tree"); const c = loadCareer(old); expect(c.v).toBe(sim.SAVE_VERSION); expect(c.job.security).toBe(JOB.start); expect(sameGames(c)).toBe(true); if (!c.season.done) play(c, "end"); nextSeason(c); expect(c.history.length).toBe(1); }
});
