"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { GROWTH, RECRUIT, SCOUT, STATES, SPRING_DAY, MR_DAY, EVENT_LEVELS, makeClass, startChase, decideRecruits, usualFreshman, milesHome, reputation, newCareer, openSeason, simulation, nextSeason, careerTeam, loadCareer, recruitView, recruitClass, findRecruit, addToBoard, setHours, staffHours, hoursUsed, recruitingWeek, raceFor, recruitThoughts, placeProblem, openSpots, nextYearPlayers, goToEvent, openEvents, tripsLeft, eventField, travelEvents, nameMr, openPortal, portalWeek, portalPool, offerTransfer, transferChance, closeSpring, nilLeft, decideHurt, staffTakesOver } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const begin = (id, n = 120) => { const c = newCareer({ id, coach: "T", teamId: league.teams[n].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false; return c; };
const go = (c, to) => { const s = simulation(c, to); while (!s.step()); };
const begun = begin("rec"), ended = copy(begun); go(ended, "end");
const cls = makeClass(league, "t", 2027);

test("a class has the star counts that were asked for, from all over the country", () => {
  const n = s => cls.filter(r => r.stars === s).length; expect([5, 4, 3, 2].map(n)).toEqual([25, 75, 400, 400]); expect(cls).toHaveLength(RECRUIT.size); expect(new Set(cls.map(r => r.name)).size).toBe(cls.length);
  expect(new Set(cls.map(r => r.home)).size).toBeGreaterThan(40); for (const t of league.teams) expect(Object.keys(STATES)).toContain(t.place.state);
});
test("everyone picks one school with a place, and the best recruits go to big names", () => {
  const l = copy(league), list = makeClass(l, "pick", 2027); for (let d = 0; d < 150; d++) decideRecruits(l, list, d);
  const in_ = list.filter(r => r.commit), rank = new Map([...l.teams].sort((a, b) => b.level - a.level).map((t, i) => [t.id, i + 1])), at = s => mean(in_.filter(r => r.stars === s).map(r => +(rank.get(r.commit) <= 80)));
  expect(in_.length).toBeGreaterThan(450); expect(at(5)).toBeGreaterThan(0.7); expect(at(5)).toBeGreaterThan(at(3)); expect(at(4)).toBeGreaterThan(at(2));
  const near = mean(in_.map(r => +(milesHome(r, l.teams.find(t => t.id === r.commit)) < 1000))); expect(near).toBeGreaterThan(0.6); expect(near).toBeLessThan(0.85);
  for (const t of l.teams) for (const k of [1, 2, 3, 4, 5]) { const n = in_.filter(r => r.commit === t.id && r.position === k).length, seniors = t.players.filter(p => p.position === k && p.year === 4).length; expect(n).toBeLessThanOrEqual(seniors + 1); }
});
test("your scouts give a range, never the truth, that narrows and doesn't change on a second look", () => {
  const c = copy(begun), list = c.recruiting.class.slice(0, 200), wide = r => { const v = recruitView(c, r); return v.later[1] - v.later[0]; }, miss = () => mean(list.map(r => { const v = recruitView(c, r).now; return Math.abs((v[0] + v[1]) / 2 - r.overall); }));
  expect(recruitView(c, list[0])).toEqual(recruitView(c, list[0])); const was = mean(list.map(wide)), off = miss(); for (const r of list) c.recruiting.scout[r.id] = 4;
  expect(mean(list.map(wide))).toBeLessThan(was * 0.55); expect(miss()).toBeLessThan(off * 0.6);
  const text = JSON.stringify(list.map(r => recruitThoughts(c, r))); expect(text.includes("potential")).toBe(false);
});
test("staff hours are limited, build the bond and teach you about him", () => {
  const c = copy(begun), ids = recruitClass(c).slice(0, 20).map(r => r.id); for (const id of ids) addToBoard(c, id);
  expect(Object.keys(c.recruiting.board)).toHaveLength(SCOUT.mostBoard); for (const id of ids) setHours(c, id, 0); for (const id of ids) setHours(c, id, 4); expect(hoursUsed(c)).toBeLessThanOrEqual(staffHours(c));
  const busy = Object.entries(c.recruiting.board).find(([, b]) => b.hours === 4), idle = Object.entries(c.recruiting.board).find(([, b]) => b.hours === 0), a = busy[1].bond, z = idle[1].bond;
  for (let i = 0; i < 6; i++) recruitingWeek(c); expect(busy[1].bond).toBeGreaterThan(a + 20); expect(idle[1].bond).toBeLessThan(z); expect(c.recruiting.scout[busy[0]]).toBeGreaterThan(0.8);
  setHours(c, idle[0], 0); setHours(c, busy[0], 3); const knew = c.recruiting.scout[busy[0]]; recruitingWeek(c); expect(c.recruiting.scout[busy[0]] - knew).toBeGreaterThan(0.4);
  const b = busy[1].bond, id = busy[0]; c.money.fund = 1e6; expect(sim.makeMove(c, id, "official")).toBe(""); expect(busy[1].bond).toBeGreaterThan(b); expect(sim.makeMove(c, id, "official").length).toBeGreaterThan(0); expect(sim.makeMove(c, id, "home").length).toBeGreaterThan(0);
  for (const k of ["home", "coach"]) { c.season.day += 7; const was = busy[1].bond; expect(sim.makeMove(c, id, k)).toBe(""); expect(busy[1].bond).toBeGreaterThan(was - 1e-9); } expect(sim.knowsSecond(c, findRecruit(c, id))).toBe(true); expect(c.money.year.scouting).toBeGreaterThan(0);
});
test("more money, a promise and a closer bond all help with the right recruit", () => {
  const c = copy(begun), r = c.recruiting.class.find(x => x.after.length > 3), ch = (cares, b) => { r.cares = cares; c.recruiting.board[r.id] = { hours: 0, bond: 50, offer: true, nil: 1, promise: null, visit: false, ...b }; return raceFor(c, r).list.find(x => x.id === c.teamId).score; };
  c.money.nilNext = 1e9; c.money.fund = 1e9;
  expect(ch("money", { nil: 1.5 })).toBeGreaterThan(ch("money", {})); expect(ch("money", { nil: 1.5 }) - ch("money", {})).toBeGreaterThan(ch("home", { nil: 1.5 }) - ch("home", {}));
  expect(ch("minutes", { promise: "starter" })).toBeGreaterThan(ch("minutes", { promise: "reserve" }) + 1); expect(ch("loyal", { bond: 90 })).toBeGreaterThan(ch("loyal", { bond: 20 }) + 3);
});
test("without an offer nobody comes, and with the best offer some do", () => {
  const c = copy(begun), d = copy(begun); go(c, "national"); expect(c.recruiting.class.filter(r => r.commit === c.teamId)).toHaveLength(0);
  const u = usualFreshman(careerTeam(d)); d.money.fund = 1e7;
  for (const r of d.recruiting.class.filter(r => r.day < SPRING_DAY && r.hidden.look < u + 8 && r.hidden.look > u - 2 && !placeProblem(d, r.position)).slice(0, 14)) { addToBoard(d, r.id); Object.assign(d.recruiting.board[r.id], { bond: 95, offer: true, nil: 1, hours: 1 }); }
  const spots = openSpots(d); go(d, "national"); const got = d.recruiting.class.filter(r => r.commit === d.teamId).length; expect(got).toBeGreaterThan(0); expect(got).toBeLessThanOrEqual(spots); expect(nextYearPlayers(d).length).toBeLessThanOrEqual(GROWTH.mostPlayers);
  expect(d.inbox.some(m => m.kind === "signed")).toBe(true);
});
test("every state names a Mr. Basketball in March", () => {
  const m = ended.inbox.find(x => x.kind === "mr"); expect(m.day).toBeGreaterThanOrEqual(MR_DAY); expect(m.list.length).toBeGreaterThan(40); expect(new Set(m.list.map(r => r.state)).size).toBe(m.list.length);
  const won = nameMr(copy(cls), "x"), usual = new Map([...new Set(cls.map(r => r.home))].map(s => [s, mean(cls.filter(r => r.home === s).map(r => r.hidden.look))])); expect(mean(won.map(r => r.hidden.look - usual.get(r.mr)))).toBeGreaterThan(6);
});
test("keeping your state's Mr. Basketball home excites the fans", () => {
  const c = copy(begun), t = careerTeam(c), r = c.recruiting.class[0], before = c.season.interest[t.id]; r.home = r.mr = t.place.state; r.commit = t.id; sim.afterCommits(c, [r]); const home = c.season.interest[t.id] - before;
  const d = copy(begun), q = d.recruiting.class[0]; q.commit = t.id; sim.afterCommits(d, [q]); expect(home).toBeGreaterThan(d.season.interest[t.id] - before + 5); expect(c.news.some(n => n.text.includes("Mr. Basketball"))).toBe(true);
});
test("travel ball: big events have the stars, small ones the overlooked, and trips teach you a lot", () => {
  const ev = travelEvents("1", 2027), stars = l => mean(ev.filter(e => e.level === l).map(e => mean(eventField(e, cls).map(r => r.stars)))); expect(stars("elite")).toBeGreaterThan(stars("national")); expect(stars("national")).toBeGreaterThan(stars("regional")); expect(stars("regional")).toBeGreaterThan(stars("open"));
  expect(new Set(ev.map(e => e.state)).size).toBeGreaterThan(12);
  const c = copy(begun); c.money.fund = 1e6; const e = openEvents(c)[0], left = tripsLeft(c); expect(goToEvent(c, e.id)).toBe(""); expect(tripsLeft(c)).toBe(left - 1); expect(goToEvent(c, e.id).length).toBeGreaterThan(0); expect(c.recruiting.booked).toEqual([e.id]); go(c, "month");
  const m = c.inbox.find(x => x.kind === "event"); expect(m.kind).toBe("event"); expect(m.best.length).toBe(5); expect(c.recruiting.scout[m.best[0].id]).toBeGreaterThan(1);
});
test("the portal runs for three weeks, your offers bring players in, and the roster stays within 15", () => {
  const c = copy(ended); c.money.fund = 5e6; openPortal(c); expect(c.spring.stage).toBe("portal"); const had = careerTeam(c).players.length; let weeks = 0;
  while (c.spring.stage === "portal") { for (const x of portalPool(c).filter(x => !placeProblem(c, x.p.position)).sort((a, b) => b.p.overall - a.p.overall).filter(x => transferChance(c, x.p, x.from, { nil: 1, promise: null }) > 0.5).slice(0, 6)) offerTransfer(c, x.p.id, { nil: 1 }); portalWeek(c); weeks++; }
  expect(weeks).toBe(3); expect(c.spring.report.joined.length).toBeGreaterThan(0); expect(careerTeam(c).players.length).toBe(had + c.spring.report.joined.length);
  const d = copy(c); nextSeason(d); const t = careerTeam(d); expect(t.players.length).toBeGreaterThanOrEqual(13); for (const x of d.league.teams) { expect(x.players.length).toBeLessThanOrEqual(GROWTH.mostPlayers); expect(x.players.length).toBeGreaterThanOrEqual(13); for (const k of [1, 2, 3, 4, 5]) expect(x.players.some(p => p.position === k)).toBe(true); }
  expect(new Set(d.league.teams.flatMap(x => x.players.map(p => p.id))).size).toBe(d.league.teams.reduce((a, x) => a + x.players.length, 0));
  for (const p of t.players) { expect(p.after).toBeUndefined(); expect(p.hidden.look).toBeUndefined(); expect(Number.isFinite(p.overall)).toBe(true); } go(d, "week"); expect(d.season.games.length).toBeGreaterThan(0);
});
test("scouting done in July counts in the season, and the class carries over", () => {
  const c = copy(ended); c.money.fund = 1e6; closeSpring(c); const next = c.recruiting.next; expect(next).toHaveLength(RECRUIT.size); const e = openEvents(c)[0]; expect(e.day).toBeNull(); expect(goToEvent(c, e.id)).toBe("");
  const id = c.inbox[0].best[0].id; addToBoard(c, id); const trips = c.recruiting.trips, seen = c.recruiting.scout[id]; nextSeason(c); expect(c.recruiting.next).toBeNull(); expect(findRecruit(c, id).after.length + 1).toBeGreaterThan(0); expect(c.recruiting.trips).toBe(trips); expect(c.recruiting.scout[id]).toBe(seen); expect(!!c.recruiting.board[id]).toBe(true); expect(c.recruiting.class).toHaveLength(RECRUIT.size);
});
test("the staff can do all of it", () => {
  const c = copy(begun); c.recruiting.staff = true; staffTakesOver(c); go(c, "national"); expect(c.recruiting.class.filter(r => r.commit === c.teamId).length).toBeGreaterThan(0);
});
test("saves from before recruiting open at any point in the year", () => {
  const strip = c => { const d = copy(c); d.v = 8; delete d.recruiting; delete d.money.year.scouting; for (const t of d.league.teams) { delete t.place; for (const p of t.players) delete p.home; } return d; };
  const done = copy(ended); closeSpring(done); delete done.spring.signed; for (const c of [begun, ended, done]) { const d = loadCareer(strip(c)); openSeason(d); expect(d.v).toBe(sim.SAVE_VERSION); if (d.season.done) { nextSeason(d); expect(careerTeam(d).players.length).toBeGreaterThanOrEqual(13); } go(d, "week"); expect(Number.isFinite(nilLeft(d))).toBe(true); }
});
test("watching a college player tells you more about him, costs an hour, and helps if he transfers", () => {
  const c = copy(begun), x = sim.collegePlayers(c).filter(y => y.p.year === 2).sort((a, b) => b.p.overall - a.p.overall)[300], p = x.p, wide = () => { const v = sim.watchedView(c, p); return v.high - v.low; }, was = wide(), like = sim.transferLike(c, p, { nil: 1, promise: null });
  expect(sim.settledWord(c, p, x.team)).toBeNull(); const hours = hoursUsed(c); expect(sim.watchPlayer(c, p.id, true)).toBe(""); expect(hoursUsed(c)).toBe(hours + 1); for (let i = 0; i < 20; i++) recruitingWeek(c);
  expect(wide()).toBeLessThan(was * 0.5 + 1); expect(typeof sim.settledWord(c, p, x.team)).toBe("string"); expect(sim.transferLike(c, p, { nil: 1, promise: null })).toBeGreaterThan(like + 1.5);
  for (const y of sim.collegePlayers(c).slice(0, 30)) sim.watchPlayer(c, y.p.id, true); expect(Object.keys(c.recruiting.watch).length).toBeLessThanOrEqual(sim.WATCH.many);
});
test("leaving places for the staff to fill doesn't bring stars for free", () => {
  const c = copy(ended); addToBoard(c, c.recruiting.class.find(r => !r.commit).id); closeSpring(c); const got = c.recruiting.class.filter(r => r.commit === c.teamId), u = usualFreshman(careerTeam(c));
  expect(got.filter(r => r.stars >= 4).length).toBeLessThanOrEqual(1); if (got.length) expect(mean(got.map(r => r.hidden.look - RECRUIT.ahead))).toBeLessThan(u + 9);
});
test("chances on the board move from week to week, and the trend says which way", () => {
  const c = copy(begun); for (const r of c.recruiting.class.filter(r => r.day === SPRING_DAY && r.stars <= 3 && Math.abs(raceFor(c, r, true).chance - 0.5) < 0.3).slice(0, 8)) { addToBoard(c, r.id); setHours(c, r.id, 0); c.recruiting.board[r.id].bond = 65; }
  go(c, "month"); const b = Object.values(c.recruiting.board); expect(b.every(x => x.past.length >= 3)).toBe(true); expect(new Set(b.flatMap(x => x.past)).size).toBeGreaterThan(5);
  expect(sim.boardTrend({ past: [10, 20, 30, 40, 50] })).toBe(30); expect(sim.boardTrend({ past: [40] })).toBeNull();
  const push = c.recruiting.class.filter(r => !r.commit).flatMap(r => r.after.map(x => x[1])), m = mean(push); expect(m).toBeGreaterThan(44); expect(m).toBeLessThan(58);
});
test("recent form compares the last five games with the season", () => {
  const f = sim.recentForm(ended); expect(f.size).toBeGreaterThan(4); const ch = [...f.values()].map(x => x.change); expect(Math.abs(mean(ch))).toBeLessThan(5); for (const x of f.values()) expect(Number.isFinite(x.change)).toBe(true); expect(sim.recentForm(begun).size).toBe(0);
});
test("a role is a promise you're held to, and a development plan helps most when it's what he needs", () => {
  const c = copy(begun), r = c.recruiting.class.find(x => x.after.length > 3); r.cares = "growth"; c.money.nilNext = c.money.fund = 1e9; addToBoard(c, r.id); const b = c.recruiting.board[r.id], score = () => raceFor(c, r).list.find(x => x.id === c.teamId).score, plain = score();
  expect(sim.setPlan(c, r.id, "shooting").length).toBeGreaterThan(0); expect(b.plan ?? null).toBeNull(); c.recruiting.scout[r.id] = 2; const best = sim.weakest(r), other = Object.keys(sim.FOCUS).find(k => k !== best && k !== "balanced");
  sim.setPlan(c, r.id, other); const some = score(); sim.setPlan(c, r.id, best); expect(some).toBeGreaterThan(plain); expect(score()).toBeGreaterThan(some);
  const d = copy(ended); closeSpring(d); const s = d.spring.signed.find(x => d.recruiting.class.some(q => q.id === x.id)) ?? null;
  if (s) { Object.assign(s, { promise: "reserve", plan: "body" }); nextSeason(d); expect(d.training[s.id]).toBe("body"); expect(d.promises.find(x => x.id === s.id).target).toBe(sim.ROLES.reserve.target); }
  expect(sim.roleId("minutes")).toBe("starter"); expect(sim.roleId(null)).toBeNull();
});
