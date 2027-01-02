"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { SPRING, newCareer, openSeason, simulation, nextSeason, loadCareer, careerTeam, openSpring, closeSpring, draftTable, bookPlayers, coachTotals, awardsWon } = sim;
const copy = x => JSON.parse(JSON.stringify(x));
const play = (c, to) => { c.stopForInjuries = false; const s = simulation(c, to); while (!s.step()); };
const ended = newCareer({ id: "book", coach: "T", teamId: league.teams[3].id, league: copy(league) }); openSeason(ended); play(ended, "end");
const spring = copy(ended); openSpring(spring);

test("the draft is kept whole, and counts by school", () => {
  const c = copy(spring); closeSpring(c); const d = c.book.drafts[0]; expect(d.year).toBe(c.startYear); expect(d.picks.length).toBe(SPRING.picks - SPRING.abroad); expect(new Set(d.picks.map(x => x.pick)).size).toBe(d.picks.length);
  for (const x of d.picks) { expect(x.name.length).toBeGreaterThan(0); expect(c.league.teams.some(t => t.id === x.teamId)).toBe(true); }
  const t = draftTable(c); expect(t.reduce((a, x) => a + x.picks, 0)).toBe(d.picks.length); for (let i = 1; i < t.length; i++) expect(t[i].picks).toBeLessThanOrEqual(t[i - 1].picks);
  const report = c.inbox.find(m => m.kind === "spring"), ours = [...report.graduated, ...report.drafted].filter(x => x.pick).map(x => x.id).sort(); expect(d.picks.filter(x => x.teamId === c.teamId).map(x => x.id).sort()).toEqual(ours);
  for (const id of ours) expect(c.book.players[id].pick).toBe(d.picks.find(x => x.id === id).pick);
});
test("awards go to different five-man teams of good players, and your winners get a message", () => {
  const a = spring.book.awards[0]; expect(new Set(a.team.map(x => x.id)).size).toBe(5); expect(a.team[0].id).toBe(a.player.id); expect(a.freshman.year).toBe(1); expect(a.conf.team.length).toBe(5); expect(a.player.pts).toBeGreaterThan(12);
  expect(awardsWon(a, a.player.id)).toContain("All-America team"); const conf = careerTeam(spring).conferenceId; for (const x of a.conf.team) expect(spring.league.teams.find(t => t.id === x.teamId).conferenceId).toBe(conf);
  const m = spring.inbox.filter(x => x.kind === "awards"); expect(m.length).toBe(1); expect(m[0].mine.every(x => x.won.length > 0)).toBe(true);
});
test("totals match the season, and grow over two seasons without counting anything twice", () => {
  const c = copy(ended), live = bookPlayers(c), p = careerTeam(c).players.find(x => c.season.stats[x.id]?.pts > 50), pts = c.season.stats[p.id].pts; expect(live.find(x => x.id === p.id).totals.pts).toBe(pts); expect(coachTotals(c).wins).toBe(c.season.records[c.teamId].wins);
  const first = c.season.records[c.teamId].wins; openSpring(c); expect(bookPlayers(c).find(x => x.id === p.id).totals.pts).toBe(pts); nextSeason(c); expect(bookPlayers(c).find(x => x.id === p.id).totals.pts).toBe(pts); expect(c.book.awards.length).toBe(1);
  const back = careerTeam(c).players.find(x => c.book.players[x.id]), had = c.book.players[back.id].seasons[0][1]; play(c, "end"); const now = bookPlayers(c).find(x => x.id === back.id); expect(now.totals.gp).toBe(had + (c.season.stats[back.id]?.gp ?? 0));
  const t = coachTotals(c); expect(t.seasons).toBe(2); expect(t.wins).toBe(first + c.season.records[c.teamId].wins); nextSeason(c); expect(c.book.drafts.map(d => d.year)).toEqual([c.startYear - 1, c.startYear - 2]); expect(coachTotals(c).picks).toBe(c.book.drafts.flatMap(d => d.picks).filter(x => x.teamId === c.teamId).length);
});
test("saves from before the record book open at any point, with the drafts they remember", () => {
  const after = copy(spring); nextSeason(after); const portal = copy(spring); sim.openPortal(portal); const done = copy(spring); closeSpring(done);
  for (const [base, drafts, filed] of [[ended, 0, !!ended.spring], [spring, 0, true], [portal, 1, true], [done, 1, true], [after, 1, false]]) {
    const old = copy(base); old.v = 13; delete old.book; old.inbox = old.inbox.filter(m => m.kind !== "awards"); const c = loadCareer(old); expect(c.v).toBe(sim.SAVE_VERSION); expect(c.book.drafts.length).toBe(drafts); expect(Object.keys(c.book.players).length > 0).toBe(filed);
    if (drafts) { const d = c.book.drafts[0], whole = base.book.drafts[0]; expect(d.first).toBe(true); for (const x of d.picks) { const y = whole.picks.find(z => z.pick === x.pick); expect(x.id).toBe(y.id); expect(x.teamId).toBe(y.teamId); } }
    nextSeason(c.season.done ? c : (play(c, "end"), c)); expect(c.book.drafts[0].first ?? false).toBe(base === portal || base === done); expect(c.book.awards.length).toBeLessThanOrEqual(2);
  }
});
