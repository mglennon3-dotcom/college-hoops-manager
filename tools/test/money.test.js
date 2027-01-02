"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { MONEY, BOOSTERS, NEEDS, usualYear, ledger, newCareer, openSeason, simulation, nextSeason, careerTeam, loadCareer, setTicketPrice, arenaForecast, startProject, cancelProject, buildCost, spendable, hostBooster, askExtra, hostWait, nilChoices, setNilNext, nilPrice, nilLeft, nilMost, nilTotal, happyOf, sumOf, expectedWins, chooseSponsor, closeSpring, settleSeason, pitch, answerTalk, nilSpare, gameMoney, myGames, needNow, needText, startBoosters, carryMost } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const begin = (id, n = 120) => { const c = newCareer({ id, coach: "T", teamId: league.teams[n].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false; return c; };
const go = (c, to) => { const s = simulation(c, to); while (!s.step()); };
const begun = begin("money"), ended = copy(begun); go(ended, "end");

test("budgets run from about a million to tens of millions, and strong conferences have far more", () => {
  const list = league.teams.map(t => [t, usualYear(league, t)]), by = league.conferences.map(k => mean(list.filter(([t]) => t.conferenceId === k.id).map(([, x]) => x.budget))).sort((a, b) => b - a);
  for (const [, x] of list) { expect(x.budget).toBeGreaterThan(8e5); expect(x.budget).toBeLessThan(7e7); }
  expect(by[0]).toBeGreaterThan(1.2e7); expect(by[0]).toBeLessThan(3e7); expect(by.at(-1)).toBeLessThan(3e6);
  expect(mean(list.map(([, x]) => x.budget - x.nil))).toBeGreaterThan(3e6); expect(mean(list.map(([, x]) => x.budget - x.nil))).toBeLessThan(7e6);
});
test("every program starts solvent, with a goal it can reach", () => {
  for (let n = 0; n < 360; n += 24) { const c = begin(`s${n}`, n), b = ledger(c); expect(b.end).toBeGreaterThan(0); expect(c.money.goal.wins).toBeGreaterThan(2); expect(c.money.goal.wins).toBeLessThan(32); expect(nilMost(c)).toBeGreaterThan(c.money.nil * 0.7); }
});
test("the books add up over a season", () => {
  const b = ledger(ended), y = ended.money.year, games = myGames(ended), booked = games.map(g => gameMoney(ended, g, g.crowd ?? 0));
  for (const k of ["tickets", "merch", "travel", "feesIn", "feesOut"]) expect(Math.abs(y[k] - booked.reduce((a, x) => a + (x[k] ?? 0), 0))).toBeLessThan(1);
  expect(Math.abs(b.now - b.end)).toBeLessThan(1); expect(Math.abs(b.in.reduce((a, x) => a + x[2], 0) - b.inTotal[1])).toBeLessThan(5);
  const first = ledger(begun); expect(Math.abs(first.now - begun.money.fund)).toBeLessThan(1); expect(first.in.find(x => x[0] === "Ticket sales")[2]).toBeGreaterThan(0);
});
test("dear tickets shrink crowds, and pay when the building is full", () => {
  const a = { ...careerTeam(begun).arena, base: 1000, seats: 5000, project: null }, at = (x, price) => arenaForecast({ ...x, price }, 50).crowd;
  expect(at(a, 1.3)).toBeLessThan(at(a, 1)); expect(at(a, 0.7)).toBeGreaterThan(at(a, 1)); expect(at(a, 1)).toBe(arenaForecast(a, 50).crowd);
  const full = { ...a, base: 9000 }; expect(1.3 * at(full, 1.3)).toBeGreaterThan(1.25 * at(full, 1));
  const c = copy(begun); setTicketPrice(c, 1.3); setTicketPrice(c, 9); expect(careerTeam(c).arena.price).toBe(1.3);
});
test("building takes your share, gifts first, and gives it back if you cancel", () => {
  const c = copy(begun), need = buildCost(c, "student").yours; c.money.building = Math.round(need / 2); const was = ledger(c).now;
  expect(startProject(c, "student")).toBe(""); expect(c.money.building).toBe(0); expect(ledger(c).now).toBeLessThan(was); cancelProject(c);
  expect(c.money.building).toBe(Math.round(need / 2)); expect(Math.abs(ledger(c).now - was)).toBeLessThan(1);
  c.money.fund = -1e6; expect(startProject(c, "student").length).toBeGreaterThan(0); expect(spendable(c)).toBe(0);
});
test("boosters: hosting helps less each time and has a wait, and they can be asked once", () => {
  const c = copy(begun), b = c.money.boosters[0]; b.mood = 50; b.wants = ["wins", "rival"]; c.money.fund = 1e6;
  expect(hostBooster(c, b.id)).toBe(""); expect(b.mood).toBe(50 + BOOSTERS.hosting[0]); expect(hostWait(c)).toBe(14); expect(hostBooster(c, b.id).length).toBeGreaterThan(0);
  const had = c.money.building + c.money.nilGift + c.money.year.boosters, yes = askExtra(c, b.id), now = c.money.building + c.money.nilGift + c.money.year.boosters;
  expect(now > had).toBe(yes); expect(askExtra(c, b.id)).toBe(false); expect(b.mood).toBeLessThan(58);
  for (const t of league.teams) expect(startBoosters(league, t).length).toBeGreaterThanOrEqual(1);
  const rich = league.teams.filter(t => startBoosters(league, t).some(x => x.rich)); expect(rich.length).toBeGreaterThan(20); expect(rich.length).toBeLessThan(110);
});
test("every kind of booster wish can be made, said and checked", () => {
  for (const k in NEEDS) { let made = 0; for (const c of [copy(begun), copy(ended)]) { c.season.done = false; const n = NEEDS[k].make(c, new sim.Rng("x")); if (!n) continue; made++; const b = { need: { ...n, want: k }, hosted: 1 }; expect(needText(c, b).length).toBeGreaterThan(5); expect(typeof needNow(c, b).met).toBe("boolean"); } expect(made, k).toBeGreaterThan(0); }
});
test("gifts follow mood, and a season is settled once", () => {
  const c = copy(ended), y = { ...c.money.year }; settleSeason(c); expect(c.money.year).toEqual(y); expect(c.money.units).toHaveLength(7);
  const m = c.inbox.find(x => x.kind === "books"); expect(m.gifts).toHaveLength(c.money.boosters.length);
  const b = { gift: 100000 }; expect(sim.giftAt(b, 20)).toBe(0); expect(sim.giftAt(b, 80)).toBeGreaterThan(sim.giftAt(b, 50));
});
test("NIL: the budget covers returning players first, and a small one makes players unhappy", () => {
  const rich = copy(ended), poor = copy(ended); rich.money.nilNext = 1e9; poor.money.nilNext = 0; poor.money.nilGift = 0;
  expect(nilTotal(rich)).toBeLessThan(1e9); rich.money.fund = 1e9; rich.money.nilNext = nilChoices(rich).at(-1);
  nextSeason(rich); nextSeason(poor);
  expect(sumOf(poor.money.deals)).toBe(0); for (const p of careerTeam(rich).players) expect(rich.money.deals[p.id]).toBeGreaterThan(0);
  const happy = c => mean(careerTeam(c).players.map(p => happyOf(c, p).score)); expect(happy(rich)).toBeGreaterThan(happy(poor) + 4);
  expect(Object.keys(rich.money.deals)).toHaveLength(13); expect(nilSpare(rich)).toBeGreaterThanOrEqual(0);
});
test("a raise costs what it says, and isn't possible without the money", () => {
  const c = copy(begun), p = careerTeam(c).players[0], ask = () => { c.inbox.unshift({ id: 900 + c.inbox.length, kind: "talk", player: p.id, topic: "money", answer: null }); return c.inbox[0].id; };
  c.money.deals[p.id] = 1000; c.money.nil = sumOf(c.money.deals); const id = ask(); expect(answerTalk(c, id, "raise")).toBe(""); expect(c.inbox[0].answer).toBeNull();
  c.money.nil += nilPrice(p); answerTalk(c, id, "raise"); expect(c.money.deals[p.id]).toBe(nilPrice(p));
});
test("seasons roll over: the fund carries on, goals reset, and sponsors are replaced", () => {
  const c = copy(ended); c.money.sponsor.years = 1; const end = ledger(c).end; nextSeason(c);
  expect(Math.abs(c.money.fund - Math.min(end, carryMost(ended)))).toBeLessThan(50000); expect(c.history[0].books.fund).toBe(c.money.fund); expect(c.money.goal.wins).toBeGreaterThan(2); expect(c.money.settled).toBe(false);
  expect(c.money.offers).toHaveLength(3); const o = c.money.offers[2]; chooseSponsor(c, 2); expect(c.money.sponsor).toEqual(o); expect(c.money.offers).toBeNull();
  expect(c.inbox.some(m => m.kind === "budget")).toBe(true); expect(c.money.units).toHaveLength(6);
});
test("saves from before finances open at any point in the year", () => {
  const strip = c => { const d = copy(c); d.v = 7; delete d.money; d.inbox = d.inbox.filter(m => m.kind !== "books"); if (d.spring) { d.spring.spent = 0; for (const x of d.spring.list) delete x.ask; } return d; };
  const done = copy(ended); closeSpring(done); const mid = copy(begun); go(mid, "month");
  for (const c of [begun, mid, ended, done]) {
    const d = loadCareer(strip(c)); openSeason(d); expect(d.v).toBe(sim.SAVE_VERSION); expect(Number.isFinite(ledger(d).end)).toBe(true); expect(Number.isFinite(nilLeft(d))).toBe(true);
    if (d.season.done) { nextSeason(d); expect(Number.isFinite(d.money.fund)).toBe(true); expect(Object.keys(d.money.deals)).toHaveLength(13); }
  }
});
