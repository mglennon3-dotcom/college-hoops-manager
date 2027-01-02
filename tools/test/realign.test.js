"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { REALIGN, RIVALRY, CALENDAR, GROWTH, realignWave, confSizeOk, membersOf, levelOfConf, confMiles, startRealign, nextWave, movesComing, rumors, movesSpring, answerInvite, movesSummer, rivalDates, buildSchedule, confOptions, newCareer, openSeason, simulation, nextSeason, careerTeam, loadCareer, ledger, addRivalries, pairKey, confLevel, tvMoney } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const begin = (id, n = 120) => { const c = newCareer({ id, coach: "T", teamId: league.teams[n].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false; return c; };
const go = (c, to) => { const s = simulation(c, to); while (!s.step()); };
const sound = l => { expect(l.conferences.reduce((a, c) => a + c.teamIds.length, 0)).toBe(360); for (const c of l.conferences) { expect(confSizeOk(c.teamIds.length)).toBe(true); expect(new Set(c.teamIds).size).toBe(c.teamIds.length); for (const id of c.teamIds) expect(l.teams.find(t => t.id === id).conferenceId).toBe(c.id); } };

test("a wave moves some teams, for performance and distance, and leaves every conference playable", () => {
  const l = copy(league), was = copy(league), rng = new sim.Rng("x"); 
  for (let w = 0; w < 4; w++) { for (const t of l.teams) t.level += rng.normal(0, 0.08); const m = realignWave(l, `w${w}`); expect(m.length).toBeGreaterThan(5); expect(m.length).toBeLessThanOrEqual(REALIGN.moves + 1); expect(new Set(m.map(x => x.id)).size).toBe(m.length); sound(l); const rep = k => mean(m.filter(x => x.kind === k).map(x => l.teams.find(t => t.id === x.id).level)); if (m.some(x => x.kind === "up") && m.some(x => x.kind === "down")) expect(rep("up")).toBeGreaterThan(rep("down")); }
  const far = league.teams.map((t, i) => confMiles(l, l.teams[i], l.teams[i].conferenceId)), near = was.teams.map(t => confMiles(was, t, t.conferenceId)); expect(mean(far)).toBeLessThan(mean(near) * 1.1);
  const dry = copy(l), plan = realignWave(l, "dry", { dry: true }); expect(l).toEqual(dry); expect(realignWave(l, "dry").map(x => x.id)).toEqual(plan.map(x => x.id));
});
test("waves come every seven to ten years", () => {
  for (let i = 0; i < 60; i++) { const n = nextWave({ seed: `g${i}` }, 2030, REALIGN.gap) - 2030; expect(n).toBeGreaterThanOrEqual(7); expect(n).toBeLessThanOrEqual(10); } const l = startRealign(copy(league), 2026); expect(l.realign.next).toBeGreaterThan(2028);
});
test("a schedule after a wave is complete, fair and never doubles up", () => {
  const l = addRivalries(copy(league)); realignWave(l, "s"); const pairs = []; for (let i = 0; i < 6; i++) { const a = l.teams[i * 30], b = l.teams[i * 30 + 200]; l.rivalries[pairKey(a.id, b.id)] = { heat: 90, base: 90, wins: {}, last: null }; pairs.push([a.id, b.id]); }
  const dates = rivalDates(l, 2030); expect(dates.length).toBeGreaterThanOrEqual(6); const games = buildSchedule(l, "s", dates), days = new Map();
  for (const g of games) for (const id of [g.home, g.away]) { const k = `${id}|${g.day}`; expect(days.has(k)).toBe(false); days.set(k, 1); }
  for (const [a, b] of pairs) expect(games.some(g => (g.home === a && g.away === b) || (g.home === b && g.away === a))).toBe(true);
  const n = id => games.filter(g => g.home === id || g.away === id).length; for (const t of l.teams) { expect(n(t.id)).toBeGreaterThan(27); expect(n(t.id)).toBeLessThan(33); } expect(buildSchedule(league, "s")).toEqual(buildSchedule(league, "s", []));
});
test("talks, an invitation, and a move that carries through the books and the next season", () => {
  const c = begin("move", 150), t = careerTeam(c), was = t.conferenceId; c.league.realign.next = c.startYear; rumors(c); expect(movesComing(c)).toBe(true); expect(c.inbox[0].kind).toBe("rumors"); t.level += 0.3; expect(confOptions(c).some(x => x.wants)).toBe(true);
  go(c, "end"); movesSpring(c); const m = c.inbox.find(x => x.kind === "invite"), want = confOptions(c).filter(x => x.wants).map(x => x.id); expect(m.to).toEqual(want.slice(0, 3));
  const q = copy(c); q.moves = { wish: "stay", offer: null, choice: null }; q.inbox = []; movesSpring(q); expect(q.inbox).toHaveLength(0);
  expect(m.about).toBe("up"); const d = copy(c); answerInvite(c, m.id, m.to[0]); expect(m.answer).toBe(m.to[0]); const usual = c.money.anchor; nextSeason(c);
  expect(careerTeam(c).conferenceId).toBe(m.to[0]); sound(c.league); expect(c.inbox.some(x => x.kind === "moves" && x.yours)).toBe(true); expect(c.league.realign.next).toBeGreaterThan(c.startYear + 5); expect(c.moves).toBeNull(); expect(c.history[0].conf).toBe(was); expect(ledger(c).end).toBeGreaterThan(-1e6); 
  // Support settles somewhere else after a move. Two leagues can pay so nearly the same that it rounds to nothing, so any of the invitations will do.
  expect([c, ...m.to.slice(1).map(to => { const e = copy(d); answerInvite(e, m.id, to); nextSeason(e); return e; })].some(x => x.money.anchor !== usual)).toBe(true);
  nextSeason(d); expect(careerTeam(d).conferenceId).toBe(was); sound(d.league); go(c, "end"); expect(c.season.standings[m.to[0]]).toContain(c.teamId);
});
test("a school that has fallen far enough is voted out, and chooses where to land", () => {
  const c = begin("drop", 20), t = careerTeam(c), was = t.conferenceId; c.league.realign.next = c.startYear; t.level = levelOfConf(c.league, was) - 0.5; rumors(c); expect(c.inbox[0].risk).toBe(true); movesSpring(c); const m = c.inbox.find(x => x.kind === "invite"); expect(m.about).toBe("down"); answerInvite(c, m.id, "stay"); expect(m.answer).toBeNull(); answerInvite(c, m.id, m.to.at(-1)); const r = movesSummer(c, c.startYear); expect(r.yours).toEqual([was, m.to.at(-1)]); expect(t.conferenceId).toBe(m.to.at(-1)); expect(tvMoney(confLevel(c.league, t))).toBeLessThan(tvMoney(levelOfConf(c.league, was))); sound(c.league);
});
test("nothing moves in other years, and an older save gets its first date", () => {
  const c = begin("quiet"); expect(movesSummer(c, c.startYear)).toBeNull(); const old = copy(c); old.v = 11; delete old.league.realign; delete old.moves; const d = loadCareer(old); expect(d.v).toBe(sim.SAVE_VERSION); expect(d.league.realign.next).toBeGreaterThan(d.startYear + 2); openSeason(d); go(d, "week"); expect(d.season.games.length).toBeGreaterThan(0);
});
