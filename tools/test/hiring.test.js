"use strict";
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { HIRING, TRAITS, STAFF_JOBS, STAFF_RATINGS, MONEY, staffLevel, staffSum, buyoutOf, candidateView, interview, hireChance, hireProblem, makeHire, letGo, extendStaff, newPay, answerStaff, keepChance, staffTies, refreshMarket, ledger, nilMost, nilAfter, newCareer, openSeason, simulation, nextSeason, careerTeam, loadCareer, teamsIn, simulateGame, replayOptions, addToBoard, raceFor } = sim;
const copy = x => JSON.parse(JSON.stringify(x)), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const begin = (id, n = 120) => { const c = newCareer({ id, coach: "T", teamId: league.teams[n].id, league: copy(league) }); openSeason(c); c.stopForInjuries = false; return c; };
const go = (c, to) => { const s = simulation(c, to); while (!s.step()); };
const begun = begin("staff"), ended = copy(begun); go(ended, "end");
const sameGames = c => c.season.games.filter(g => g.home === c.teamId || g.away === c.teamId).every(g => { const r = simulateGame(...teamsIn(c, g), replayOptions(g)); return r.home.score === g.homeScore && r.away.score === g.awayScore; });

test("everyone has a contract, a way about them and a state that knows them", () => {
  for (const j of STAFF_JOBS) { const x = careerTeam(begun).staff[j]; expect(x.years).toBeGreaterThanOrEqual(1); expect(x.years).toBeLessThanOrEqual(3); expect(Object.keys(TRAITS)).toContain(x.trait); expect(typeof x.ties).toBe("string"); }
  expect(begun.market.list.length).toBe(HIRING.season * STAFF_JOBS.length); expect(ended.market.list.length).toBeGreaterThanOrEqual(HIRING.spring * STAFF_JOBS.length);
});
test("first impressions are ranges that hold the truth, and an interview gives it away", () => {
  const c = copy(ended); for (const x of c.market.list) { const v = candidateView(c, x); for (const k of STAFF_RATINGS[x.job]) { expect(v[k][0]).toBeLessThanOrEqual(x.ratings[k]); expect(v[k][1]).toBeGreaterThanOrEqual(x.ratings[k]); expect(v[k][1] - v[k][0]).toBeGreaterThan(5); } }
  expect(candidateView(c, c.market.list[0])).toEqual(candidateView(c, c.market.list[0])); const x = c.market.list[0]; interview(c, x.id); expect(candidateView(c, x)[STAFF_RATINGS[x.job][0]]).toEqual([x.ratings[STAFF_RATINGS[x.job][0]], x.ratings[STAFF_RATINGS[x.job][0]]]);
  for (const y of c.market.list.slice(1, 12)) interview(c, y.id); expect(c.market.interviews).toBe(0); expect(c.market.list.filter(y => y.met)).toHaveLength(HIRING.interviews.spring);
});
test("better offers get more yeses, and the chance shown is the chance", () => {
  const c = copy(ended), x = c.market.list[0]; expect(hireChance(c, x, { pay: 1.3, years: 2 })).toBeGreaterThan(hireChance(c, x, { pay: 1, years: 2 })); expect(hireChance(c, x, { pay: 0.85, years: 2 })).toBeLessThan(hireChance(c, x, { pay: 1, years: 2 }));
  const star = { ...x, ratings: Object.fromEntries(Object.keys(x.ratings).map(k => [k, 85])) }; expect(hireChance(c, star, { pay: 1, years: 2 })).toBeLessThan(hireChance(c, x, { pay: 1, years: 2 })); let yes = 0, want = 0, n = 0; c.money.fund = 1e9; c.money.nilNext = 0;
  const list = copy(c.market.list); for (let i = 0; i < 60; i++) { const d = { ...c, id: `o${i}`, market: { ...c.market, list: copy(list) }, league: c.league, season: { ...c.season, staffWas: [] }, inbox: [], news: [], money: copy(c.money) }; const t = careerTeam(d), was = t.staff, y = d.market.list[i % list.length], others = d.league.teams.map(q => q.staff); want += hireChance(d, y, { pay: 1, years: 2 }); yes += makeHire(d, y.id, { pay: 1, years: 2 }).yes; n++; d.league.teams.forEach((q, k) => { q.staff = others[k]; }); t.staff = was; }
  expect(Math.abs(yes / n - want / n)).toBeLessThan(0.15);
});
test("hiring changes the job, keeps old games the same, and only the rest of the season costs more", () => {
  const c = copy(begun); go(c, "month"); c.money.fund = 1e7; const x = c.market.list.find(y => y.job === "offense"), old = careerTeam(c).staff.offense, end = ledger(c).end, paid = buyoutOf(old); let r = makeHire(c, x.id, { pay: 1.5, years: 3 }); if (!r.yes) { const y = c.market.list.find(z => z.job === "offense"); r = makeHire(c, y.id, { pay: 1.5, years: 3 }); }
  const now = careerTeam(c).staff.offense; if (r.yes) { expect(now.name === old.name).toBe(false); expect(now.years).toBe(3); const more = now.salary - old.salary, cost = end - ledger(c).end - paid; expect(Math.abs(cost - more * (1 - c.season.day / MONEY.seasonDays))).toBeLessThan(2000); }
  expect(sameGames(c)).toBe(true); go(c, "month"); expect(sameGames(c)).toBe(true);
  const d = copy(ended), from = d.market.list.find(y => y.from); d.money.fund = 1e7; const books = ledger(d).end, due = buyoutOf(careerTeam(d).staff[from.job]); from.ratings = Object.fromEntries(Object.keys(from.ratings).map(k => [k, 50])); if (makeHire(d, from.id, { pay: 1.5, years: 2 }).yes) { expect(Math.abs(books - due - ledger(d).end)).toBeLessThan(1); const t = d.league.teams.find(q => q.id === from.from); expect(t.staff[from.job].name === from.name).toBe(false); }
  expect(sameGames(d)).toBe(true); nextSeason(d); go(d, "week"); expect(d.season.games.length).toBeGreaterThan(0);
});
test("letting someone go costs part of the contract and leaves an interim", () => {
  const c = copy(begun), x = careerTeam(c).staff.recruiting; c.money.fund = 1e7; const id = c.recruiting.class[0].id; addToBoard(c, id); c.recruiting.board[id].bond = 50; const now = ledger(c).now; expect(letGo(c, "recruiting")).toBe(""); const y = careerTeam(c).staff.recruiting; expect(y.interim).toBe(true); expect(staffLevel(y)).toBeLessThan(45); expect(c.recruiting.board[id].bond).toBe(42); expect(Math.abs(now - ledger(c).now - buyoutOf(x))).toBeLessThan(1);
  expect(letGo(c, "recruiting").length).toBeGreaterThan(0); c.money.fund = -1e7; expect(letGo(c, "offense").length).toBeGreaterThan(0);
});
test("contracts run out, bigger schools call, and what you leave open gets settled", () => {
  const c = copy(ended); c.money.fund = 1e7; const open = c.inbox.filter(m => m.kind === "staff" && m.answer === null); for (const m of open.filter(m => m.about === "contract")) expect(careerTeam(c).staff[m.job].years).toBe(0);
  c.inbox.unshift({ id: 901, kind: "staff", about: "poach", job: "defense", to: c.league.teams[3].id, pay: 300000, answer: null }, { id: 902, kind: "staff", about: "contract", job: "trainer", answer: null }); careerTeam(c).staff.trainer.years = 0; const name = careerTeam(c).staff.defense.name; answerStaff(c, 901, "go"); expect(c.league.teams[3].staff.defense.name).toBe(name); expect(careerTeam(c).staff.defense.interim).toBe(true);
  expect(answerStaff(c, 902, "3")).toBe(""); expect(careerTeam(c).staff.trainer.years).toBe(3); expect(keepChance({ trait: "loyal" }, "ask")).toBeGreaterThan(keepChance({ trait: "ambitious" }, "ask")); expect(sameGames(c)).toBe(true);
  nextSeason(c); expect(c.inbox.some(m => m.kind === "staff" && m.answer === null)).toBe(false); for (const j of STAFF_JOBS) expect(careerTeam(c).staff[j].years).toBeGreaterThanOrEqual(1); expect(careerTeam(c).staff.defense.interim ?? false).toBe(false); expect(c.money.staffBill).toBe(staffSum(careerTeam(c)));
});
test("everyone gets older, and the country's staffs stay average", () => {
  const c = copy(ended), all = () => mean(c.league.teams.flatMap(t => Object.values(t.staff).map(staffLevel))), was = all(), names = c.league.teams.map(t => t.staff.offense.name); for (let y = 0; y < 15; y++) { c.startYear++; sim.staffSummer(c); } expect(Math.abs(all() - was)).toBeLessThan(2); expect(c.league.teams.filter((t, i) => t.staff.offense.name === names[i]).length).toBeLessThan(200);
  for (const t of c.league.teams) for (const x of Object.values(t.staff)) for (const v of Object.values(x.ratings)) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(99); }
});
test("coaches improve towards a hidden ceiling: the young most, learners faster, and your feel is only a feel", () => {
  const c = copy(ended), people = c.league.teams.flatMap(t => Object.values(t.staff)).map(x => sim.ceiling(c.league.seed, x)), room = l => mean(l.map(x => x.hidden.potential - staffLevel(x)));
  expect(room(people.filter(x => x.experience <= 5))).toBeGreaterThan(room(people.filter(x => x.experience >= 14)) + 3); for (const x of people) expect(x.hidden.potential).toBeGreaterThanOrEqual(Math.floor(staffLevel(x)) - 1);
  const t = careerTeam(c), base = { ...t.staff.offense, experience: 2, interim: undefined, ratings: { playDesign: 50, shootingInstruction: 50, adjustments: 50 } }; t.staff.offense = { ...base, trait: "learner", hidden: { potential: 70 } }; t.staff.defense = { ...base, trait: "steady", ratings: { scheme: 50, opponentPrep: 50, adjustments: 50 }, hidden: { potential: 51 } };
  for (let y = 0; y < 8; y++) { c.startYear++; sim.staffSummer(c); } expect(staffLevel(careerTeam(c).staff.offense)).toBeGreaterThan(63); expect(staffLevel(careerTeam(c).staff.defense)).toBeLessThan(57);
  const words = people.map(x => [x.hidden.potential - staffLevel(x), sim.promise(c, x)]), best = words.filter(x => x[1].includes("best")).map(x => x[0]), none = words.filter(x => x[1].includes("About")).map(x => x[0]); expect(mean(best)).toBeGreaterThan(mean(none) + 2); expect(best.some(x => x < 6)).toBe(true);
});
test("a coach's home state opens doors, and a save from before hiring opens", () => {
  const c = copy(begun), r = c.recruiting.class[0]; for (const x of Object.values(careerTeam(c).staff)) x.ties = "AK"; expect(staffTies(c, r)).toBe(0); careerTeam(c).staff.recruiting.ties = r.home; expect(staffTies(c, r)).toBeGreaterThan(5);
  for (const base of [begun, ended]) { const old = copy(base); old.v = 10; for (const k of ["market", "alums"]) delete old[k]; delete old.money.staffBill; delete old.money.year.buyouts; delete old.season.staffWas; old.inbox = old.inbox.filter(m => m.kind !== "staff"); for (const x of Object.values(careerTeam(old).staff)) for (const k of ["years", "trait", "ties"]) delete x[k]; const d = loadCareer(old); openSeason(d); expect(d.v).toBe(sim.SAVE_VERSION); expect(sameGames(d)).toBe(true); if (d.season.done) nextSeason(d); expect(Number.isFinite(ledger(d).end)).toBe(true); }
});
test("could reach is never below today on the board", () => {
  const c = copy(begun); c.money.fund = 1e7; for (const r of c.recruiting.class.filter(r => r.stars === 2).slice(0, 12)) { addToBoard(c, r.id); expect(raceFor(c, r, true).chance).toBeGreaterThanOrEqual(raceFor(c, r).chance - 1e-9); }
});
