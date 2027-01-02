"use strict";
/* Your program's money: where it comes from, where it goes, ticket prices, the NIL budget and the school's goal.
   Works on a career (see js/career.js). Only your own program keeps books; other schools stay in the background.
   c.money = {
     fund       the balance on opening day; everything since is in `year`, see ledger()
     building   gifts that can only go to building work
     support    what the school adds to the program each year; negative when the program pays for other sports
     anchor     where support settles
     nil        NIL budget this season; deals = player id -> what he gets this season; nilNext = the budget you've set for next season
     nilGift    booster money that can only go to NIL, for next season; giftUsed = how much of it pays for this season's deals
     units      the conference's national tournament games in each of the last six years, newest first
     sponsor    {name, amount, years, style, bonus: {cup, title}}; offers = three deals to choose from, or null
     goal       {wins} the school expects in the regular season
     year       amounts booked as they happen: tickets, merch, gameday, travel, feesIn, feesOut, boosters, building, hosting, bonus, scouting, buyouts
     boosters   see js/boosters.js
     staffBill  what the staff costs this season; a change during it only counts for what's left
     settled    true once the season's gifts and bonuses are paid }
   Sources and what's estimated: docs/design-notes.md, "Finances". */
const MONEY = {
  /** Income per fan at a program that draws `fans`, and how it grows with the crowd. Students and free tickets are in it. */
  ticket: { fans: 1034, each: 4, grows: 0.75, least: 3, most: 36 },
  /** A dearer ticket sells fewer seats, and fans resent it a little: points of support per 100% dearer. */
  resist: 0.85, resent: 12, prices: [0.7, 0.85, 1, 1.15, 1.3],
  merch: 3,
  /** Yearly conference and TV money: at an average conference, and its growth per deviation of conference level. */
  tv: { base: 380_000, grows: 9.7, most: 9_000_000 },
  /** One national tournament game is worth this to the conference, paid over six years and split evenly. */
  unit: 2_000_000, unitYears: 6, units: { base: 0.9, grows: 6.5, most: 24 },
  sponsor: { base: 45_000, grows: 1.25, interest: 0.012 }, donors: { base: 60_000, grows: 1.1, interest: 0.02 },
  /** What a bigger program pays a smaller one to visit: for a gap of `gap` points of team rating. */
  fee: { gap: 5, base: 70_000, least: 0.35, most: 1.5 },
  coach: { base: 130_000, more: 330_000, grows: 6.6, most: 8_000_000 }, running: { base: 600_000, more: 600_000, grows: 5.5 },
  trip: { base: 7_000, more: 9_000, grows: 6 }, recruiting: { base: 30_000, more: 90_000, grows: 6 },
  upkeep: 45, gameday: { base: 1_500, each: 1.5 },
  /** The school plans on a little being left over, and on only part of what boosters give. */
  spare: 0.02, countOn: 0.5, start: 0.05,
  /** How the school's support moves with its goal, as a share of the program's budget, and how it settles back. */
  beat: 0.04, met: 0.015, missed: -0.03, settle: 0.15, mostMove: 0.2,
  /** The most a program may carry into a new season, as a share of its budget. The school keeps the rest. */
  carry: 0.4,
  seasonDays: 155,
};
/** What building work costs in full, and the share your program has to find. The school pays the rest. */
const BUILD_COST = {
  weight: [0.5], medical: [0.5], practice: [0.5],
  student: [0.2, (a) => 40 * a.seats], renovate: [0.2, (a) => 500 * a.seats], fewer: [0.2, (a) => 60 * a.seats],
  small: [0.2, (a) => 2500 * 0.1 * a.seats], large: [0.2, (a) => 3500 * 0.25 * a.seats], fresh: [0.1, (a, interest) => 6000 * afterProject(a, 'fresh', interest).seats],
};
const roundMoney = (n) => { const a = Math.abs(n), to = a >= 1e6 ? 5e4 : a >= 1e5 ? 5e3 : 1e3; return Math.round(n / to) * to; };
const sumOf = (o) => Object.values(o).reduce((a, b) => a + b, 0);

/* ---------- what a program earns and spends in a year ---------- */
const confLevel = (league, team) => { const m = league.teams.filter((t) => t.conferenceId === team.conferenceId); return m.reduce((a, t) => a + t.level, 0) / m.length; };
const fanPrice = (team) => { const T = MONEY.ticket; return clamp(T.each * exp(T.grows * ln(team.arena.base / T.fans)), T.least, T.most); };
const tvMoney = (level) => Math.min(MONEY.tv.most, MONEY.tv.base * exp(MONEY.tv.grows * level));
const usualUnits = (level) => clamp(exp(MONEY.units.base + MONEY.units.grows * level), 1, MONEY.units.most);
const unitMoney = (units, teams) => units.reduce((a, b) => a + b, 0) * MONEY.unit / MONEY.unitYears / teams;
const sponsorValue = (team, interest) => MONEY.sponsor.base * exp(MONEY.sponsor.grows * ln(team.arena.base / 1000) + MONEY.sponsor.interest * (interest - 50));
const donorMoney = (team, interest) => MONEY.donors.base * exp(MONEY.donors.grows * ln(team.arena.base / 1000) + MONEY.donors.interest * (interest - 50));
const tripCost = (level) => MONEY.trip.base + MONEY.trip.more * exp(MONEY.trip.grows * level);
const gamedayCost = (crowd) => MONEY.gameday.base + MONEY.gameday.each * crowd;
/** What the home side pays a much weaker visitor in a non-conference game, or 0. */
function visitFee(home, away, strength) {
  const F = MONEY.fee; if (strength[home.id] - strength[away.id] < F.gap) return 0;
  return roundMoney(F.base * clamp(exp(0.5 * ln(home.arena.base / 5000)), F.least, F.most));
}
/** Costs that don't depend on how the season goes. */
function steadyCosts(league, team) {
  const M = MONEY, level = confLevel(league, team), own = (level + team.level) / 2;
  return {
    coach: Math.min(M.coach.most, M.coach.base + M.coach.more * exp(M.coach.grows * own)), staff: Object.values(team.staff).reduce((a, s) => a + s.salary, 0),
    running: M.running.base + M.running.more * exp(M.running.grows * level), recruiting: M.recruiting.base + M.recruiting.more * exp(M.recruiting.grows * level), upkeep: M.upkeep * team.arena.seats,
  };
}
/** An ordinary year at a program: {income, costs, budget, nil, support}. Used to set up the books and to compare programs. */
function usualYear(league, team) {
  const level = confLevel(league, team), steady = steadyCosts(league, team), crowd = arenaForecast(team.arena, team.arena.support).crowd * 0.93, peers = league.teams.filter((t) => t.conferenceId === team.conferenceId).length;
  const nil = team.players.reduce((a, p) => a + nilPrice(p), 0), home = 15, fees = 75_000 * clamp(-team.level * 9, -3, 4);
  const costs = sumOf(steady) + nil + 15 * tripCost(level) + home * gamedayCost(crowd) - Math.min(0, fees);
  const income = home * crowd * (fanPrice(team) + MONEY.merch) + tvMoney(level) + unitMoney(Array(MONEY.unitYears).fill(usualUnits(level)), peers) + sponsorValue(team, team.arena.support) + donorMoney(team, team.arena.support) + Math.max(0, fees);
  return { income, costs, budget: costs, nil, support: costs * (1 + MONEY.spare) - income };
}

/* ---------- opening the books ---------- */
function startMoney(c) {
  c.season.strength ??= Object.fromEntries(c.league.teams.map((t) => [t.id, rosterStrength(t)]));
  const team = careerTeam(c), usual = usualYear(c.league, team), rng = new Rng(`money|${c.league.seed}|${team.id}`), level = confLevel(c.league, team);
  const boosters = startBoosters(c.league, team), support = roundMoney(usual.support - MONEY.countOn * boosters.filter((b) => !b.rich).reduce((a, b) => a + b.gift, 0));
  const deals = Object.fromEntries(team.players.map((p) => [p.id, roundMoney(nilPrice(p) * rng.range(0.85, 1.1))])), nil = roundMoney(sumOf(deals) * 1.03);
  c.money = {
    fund: roundMoney(usual.budget * MONEY.start), building: 0, support, anchor: support, nil, deals, nilNext: nil, nilGift: 0, giftUsed: 0,
    units: Array.from({ length: MONEY.unitYears }, () => Math.max(1, Math.round(usualUnits(level) * rng.range(0.6, 1.4)))),
    sponsor: { ...sponsorDeal(rng, sponsorValue(team, team.arena.support), 'standard'), years: rng.int(1, 3) }, offers: null, goal: null, year: emptyYear(), boosters, settled: false,
  };
  for (const g of myGames(c)) bookGame(c, g);
}
const emptyYear = () => ({ tickets: 0, merch: 0, gameday: 0, travel: 0, feesIn: 0, feesOut: 0, boosters: 0, building: 0, hosting: 0, bonus: 0, scouting: 0, buyouts: 0 });
/** Once the schedule is out the school sets its goal, and boosters say what they want. */
function openBooks(c) {
  if (c.money.goal) return;
  c.money.goal = { wins: schoolGoal(c) };
  if (!c.season.done) askBoosters(c);
}
const schoolGoal = (c) => Math.max(3, Math.round(expectedWins(c) - 0.5));
/** Regular-season wins the rosters point to. The later days of a November tournament count as even games. */
function expectedWins(c) {
  const s = c.season.strength ?? Object.fromEntries(c.league.teams.map((t) => [t.id, rosterStrength(t)]));
  return [...myGames(c), ...c.season.fixtures.filter((f) => mine(c, f))].filter((g) => !g.cup).reduce((t, g) => {
    const edge = 0.69 * LEAGUE_TUNING.pointsPerDeviation / 10 * (s[g.home] - s[g.away]) + (g.neutral ? 0 : 3), p = logistic(edge / 7.5);
    return t + (g.home === c.teamId ? p : 1 - p);
  }, 0.5 * eventGamesLeft(c.season, c.teamId));
}
const regularWins = (c) => myGames(c).filter((g) => !g.cup && (g.home === c.teamId) === (g.homeScore > g.awayScore)).length;

/* ---------- games ---------- */
/** What one game brings in and costs: {tickets, merch, gameday, travel, feesIn, feesOut}. */
function gameMoney(c, g, crowd) {
  const team = careerTeam(c), home = g.home === c.teamId, other = c.league.teams.find((t) => t.id === (home ? g.away : g.home)), strength = c.season.strength, out = {};
  if (home && !g.neutral) Object.assign(out, { tickets: crowd * fanPrice(team) * (team.arena.price ?? 1), merch: crowd * MONEY.merch, gameday: gamedayCost(crowd) });
  // The national tournament pays its teams' travel.
  else if (g.kind !== 'nationalTournament') out.travel = tripCost(confLevel(c.league, team));
  if (g.kind === 'nonconference' && !g.neutral) { const fee = home ? visitFee(team, other, strength) : visitFee(other, team, strength); if (fee) out[home ? 'feesOut' : 'feesIn'] = fee; }
  return out;
}
function bookGame(c, g) { for (const [k, v] of Object.entries(gameMoney(c, g, g.crowd ?? 0))) c.money.year[k] += v; }
const usualCrowd = (c, f) => { const a = careerTeam(c).arena, T = ARENA_TUNING; return Math.min(openSeats(a), Math.round(demand(a, c.season.interest[c.teamId]) * (f.cup ? T.tournamentGame : f.kind === 'conference' ? T.conferenceGame : T.otherGame))); };

/* ---------- the books ---------- */
const LINES = {
  in: { tickets: 'Ticket sales', tv: 'Conference and TV money', ncaa: 'National tournament money', sponsor: 'Sponsorship', merch: 'Merchandise and concessions', donors: 'Small donors', boosters: 'Boosters', fees: 'Paid to visit bigger schools', support: 'Support from the school' },
  out: { nil: 'NIL deals', coach: 'Your salary', staff: 'Staff salaries', running: 'Scholarships and running costs', travel: 'Travel', recruiting: 'Recruiting and scouting', arena: 'Arena upkeep and game nights', fees: 'Paid to visiting schools', building: 'Building work', hosting: 'Hosting boosters', share: 'Share for other sports' },
};
/**
 * This season's books: {in, out} of [line, so far, whole season], with {now, end}: the fund today and when the season ends
 * if nothing unusual happens. Steady amounts arrive evenly over the season; gifts only count once they're given.
 */
function ledger(c) {
  const M = c.money, y = M.year, team = careerTeam(c), s = c.season, part = s.done ? 1 : Math.min(1, s.day / MONEY.seasonDays), steady = steadyCosts(c.league, team), level = confLevel(c.league, team);
  const left = emptyYear(); for (const f of s.fixtures) if (mine(c, f)) for (const [k, v] of Object.entries(gameMoney(c, f, usualCrowd(c, f)))) left[k] += v;
  const over = (v) => [part * v, v], booked = (k) => [y[k], y[k] + left[k]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], interest = s.interest[c.teamId];
  const lines = {
    in: { tickets: booked('tickets'), tv: over(tvMoney(level)), ncaa: over(unitMoney(M.units.slice(M.settled ? 1 : 0, MONEY.unitYears + (M.settled ? 1 : 0)), c.league.teams.filter((t) => t.conferenceId === team.conferenceId).length)),
      sponsor: add(over(M.sponsor.amount), booked('bonus')), merch: booked('merch'), donors: over(donorMoney(team, interest)), boosters: booked('boosters'), fees: booked('feesIn'), support: over(Math.max(0, M.support)) },
    out: { nil: over(Math.max(0, sumOf(M.deals) - M.giftUsed)), coach: over(steady.coach), staff: add(over(M.staffBill ?? steady.staff), [y.buyouts ?? 0, y.buyouts ?? 0]), running: over(steady.running), travel: booked('travel'), recruiting: add(over(steady.recruiting * (c.recruiting?.budget ?? 1)), [y.scouting ?? 0, y.scouting ?? 0]), arena: add(over(steady.upkeep), booked('gameday')), fees: booked('feesOut'), building: booked('building'), hosting: booked('hosting'), share: over(Math.max(0, -M.support)) },
  };
  const out = {}, total = (k, i) => Object.values(lines[k]).reduce((a, v) => a + v[i], 0);
  for (const k of ['in', 'out']) { out[k] = Object.entries(lines[k]).filter(([, v]) => Math.abs(v[1]) >= 1).map(([id, v]) => [LINES[k][id], ...v]); out[`${k}Total`] = [total(k, 0), total(k, 1)]; }
  return { ...out, now: M.fund + out.inTotal[0] - out.outTotal[0], end: M.fund + out.inTotal[1] - out.outTotal[1] };
}
/** What can be spent today: no more than you have, and never what the rest of the season needs. */
const spendable = (c, books = ledger(c)) => Math.max(0, Math.min(books.now, books.end));
/** What an ordinary next season leaves over before NIL: this season without gifts, bonuses and building work. */
function beforeNil(c, books = ledger(c)) { const y = c.money.year; return books.inTotal[1] - books.outTotal[1] - y.boosters - y.bonus + y.building + y.hosting + (y.scouting ?? 0) + (y.buyouts ?? 0) + (c.money.staffBill ?? staffSum(careerTeam(c))) - staffSum(careerTeam(c)) + Math.max(0, sumOf(c.money.deals) - c.money.giftUsed); }
/** The most the school lets you set aside for NIL next season: the fund may not end next season in debt. */
const nilMost = (c, books = ledger(c)) => Math.max(0, Math.min(books.end, carryMost(c)) + beforeNil(c, books));
/** Budgets to choose from, in steps of 10% of this season's, each one the school can sign off on. */
function nilChoices(c) {
  const books = ledger(c), most = nilMost(c, books), base = Math.max(50_000, c.money.nil), out = new Set([0]);
  for (let k = 3; k <= 25; k++) { const v = roundMoney(base * k / 10); if (v <= most) out.add(v); }
  return [...out.add(c.money.nilNext)].sort((a, b) => a - b);
}
/** What you'll really have from the program: your choice, or less if the school can no longer sign off on it. */
const nilPlanned = (c) => Math.min(c.money.nilNext, Math.floor(nilMost(c) / 1000) * 1000);
function setNilNext(c, amount) { if (amount === c.money.nilNext || nilChoices(c).includes(amount)) c.money.nilNext = amount; }
function setTicketPrice(c, price) { if (MONEY.prices.includes(price)) careerTeam(c).arena.price = price; }

/* ---------- building ---------- */
/** {full, yours}: what a project costs, and what your program has to find. */
function buildCost(c, kind) {
  const team = careerTeam(c), [share, cost] = BUILD_COST[kind], room = ARENA_PROJECTS[kind].room;
  const full = roundMoney(room ? 500_000 * exp(0.8 * ln(usualYear(c.league, team).budget / 3_000_000)) : Math.max(20_000, cost(team.arena, c.season.interest[c.teamId])));
  return { full, yours: roundMoney(share * full) };
}
/** Pays your share, from building gifts first. Returns what was paid from each, or null if there isn't enough. */
function payForBuilding(c, yours) {
  const M = c.money, gift = Math.min(M.building, yours), fund = yours - gift;
  if (fund > spendable(c)) return null;
  M.building -= gift; M.year.building += fund;
  return { gift, fund };
}
function refundBuilding(c, paid) { if (!paid) return; c.money.building += paid.gift; c.money.year.building -= paid.fund; }

/* ---------- NIL ---------- */
/**
 * What a player is worth on the open market for a season, by ability. Set so an average power-conference roster costs
 * several million a year and a small school's a few hundred thousand. A first-round prospect has other offers.
 */
const NIL = { price: 100_000, grows: 3.5, most: 3_000_000, moneyMatters: 0.3 };
const nilPrice = (p, projection) => Math.max(1000, roundMoney(Math.min(NIL.most, NIL.price * exp((p.overall - 50) / NIL.grows)) * (projection && projection <= 30 ? 1.5 : 1)));
/** What a player who wants to come back asks for: part of the way to his market value, all the way if money matters most to him. */
function nilAsk(c, p) { const had = c.money.deals[p.id] ?? 0, worth = nilPrice(p); return roundMoney(worth <= had ? Math.max(worth, 0.9 * had) : had + (p.cares === 'money' ? 1 : p.cares === 'loyal' ? 0.4 : 0.65) * (worth - had)); }
const nilTotal = (c) => nilPlanned(c) + c.money.nilGift;
/** What players coming back will cost next season. Before the spring, that's everyone with time left. */
const nilCommitted = (c) => (c.spring ? c.spring.list.filter((x) => x.choice === 'stay').reduce((a, x) => a + (x.deal ?? x.ask), 0) : careerTeam(c).players.filter((p) => p.year < 4).reduce((a, p) => a + nilAsk(c, p), 0)) + newDeals(c).reduce((a, x) => a + (x.deal ?? 0), 0);
const nilLeft = (c) => nilTotal(c) - nilCommitted(c);
/** Room for raises this season. */
const nilSpare = (c) => Math.max(0, c.money.nil - sumOf(c.money.deals));
/** His deal against what he was worth on opening day, for happiness. */
const nilFair = (c, p) => (c.money ? (c.money.deals[p.id] ?? 0) / nilPrice({ overall: p.overall - (p.gain ?? 0) }) : 1);
/** New deals for a new season. Players who came back are paid first and newcomers share the rest; when it runs short, everyone in the group takes the same cut. */
function renewDeals(c, list) {
  const M = c.money, total = M.nilNext + M.nilGift, back = new Map(list.map((x) => [x.id, x.deal ?? x.ask])), players = careerTeam(c).players, old = players.filter((p) => back.has(p.id)), fresh = players.filter((p) => !back.has(p.id));
  const owed = old.reduce((a, p) => a + back.get(p.id), 0), first = owed ? Math.min(1, total / owed) : 1, wants = fresh.reduce((a, p) => a + nilPrice(p), 0), second = wants ? clamp((total - owed * first) / wants, 0, 1) : 1;
  const cut = (v, by) => (by < 1 ? Math.floor(v * by / 1000) * 1000 : v);
  M.deals = Object.fromEntries([...old.map((p) => [p.id, cut(back.get(p.id), first)]), ...fresh.map((p) => [p.id, cut(nilPrice(p), second)])]);
  const paid = sumOf(M.deals); M.giftUsed = Math.min(M.nilGift, paid); M.nilGift -= M.giftUsed; M.nil = Math.max(M.nilNext + M.giftUsed, paid); M.nilNext = Math.max(0, M.nil - M.giftUsed);
  return { paid, owed: owed + wants, cutBack: first < 1, cutNew: second < 1 };
}

/* ---------- sponsors ---------- */
const SPONSOR_NAMES = [['Apex', 'Northwind', 'Halcyon', 'Brightline', 'Vantage', 'Crestmark', 'Silverleaf', 'Ironclad', 'Bluewater', 'Kestrel', 'Meridian', 'Orbis', 'Granite', 'Redstone', 'Clearpath', 'Evergreen'], ['Insurance', 'Bank', 'Motors', 'Energy', 'Foods', 'Health', 'Credit Union', 'Wireless', 'Hardware', 'Realty', 'Logistics', 'Tires']];
const DEAL_KINDS = { standard: { name: 'Standard', pays: 1, years: 2, bonus: 0.15 }, long: { name: 'Long and safe', pays: 0.9, years: 4, bonus: 0 }, results: { name: 'Pays for results', pays: 0.75, years: 2, bonus: 0.7 } };
function sponsorDeal(rng, value, style) {
  const k = DEAL_KINDS[style], amount = roundMoney(value * k.pays * rng.range(0.94, 1.06));
  return { name: `${rng.pick(SPONSOR_NAMES[0])} ${rng.pick(SPONSOR_NAMES[1])}`, amount, years: k.years, style, bonus: { cup: roundMoney(amount * k.bonus), title: roundMoney(amount * k.bonus * 1.5) } };
}
function chooseSponsor(c, i) { const M = c.money; if (!M.offers || !M.offers[i]) return; M.sponsor = { ...M.offers[i] }; M.offers = null; }

/* ---------- the end of a season ---------- */
/** Gifts, sponsor bonuses and tournament money once the last game is played. */
function settleSeason(c) {
  const M = c.money, conf = careerTeam(c).conferenceId, cup = c.season.cups.national, ours = new Set(c.league.teams.filter((t) => t.conferenceId === conf).map((t) => t.id)); if (M.settled) return;
  // Every game a conference's teams play counts, except the final.
  const last = cup.games.at(-1), units = cup.games.filter((g) => g !== last).reduce((t, g) => t + ours.has(g.a.teamId) + ours.has(g.b.teamId), 0);
  M.units = [units, ...M.units].slice(0, MONEY.unitYears + 1); M.settled = true;
  const bonus = (cup.field.some((e) => e.teamId === c.teamId) ? M.sponsor.bonus.cup : 0) + (c.season.cups[conf].champion === c.teamId ? M.sponsor.bonus.title : 0);
  M.year.bonus += bonus;
  const won = regularWins(c), goal = M.goal?.wins ?? won, gifts = boosterGifts(c);
  const result = won >= goal + 4 || (cup.field.some((e) => e.teamId === c.teamId) && won >= goal) ? 'beat' : won >= goal ? 'met' : won >= goal - 2 ? 'close' : 'missed';
  send(c, { kind: 'books', title: 'Season finances', goal, won, result, gifts, bonus, units, sponsor: M.sponsor.name });
  M.result = result;
}
const carryMost = (c) => roundMoney(MONEY.carry * usualYear(c.league, careerTeam(c)).budget);
/** Closes one season's books and opens the next. Runs before anyone grows or arrives. Returns the line for the record book. */
function closeBooks(c) {
  const M = c.money, books = ledger(c), budget = usualYear(c.league, careerTeam(c)).budget, most = MONEY.mostMove * budget;
  const line = { in: Math.round(books.inTotal[1]), out: Math.round(books.outTotal[1]), fund: Math.round(Math.min(books.end, carryMost(c))) };
  M.nilNext = nilPlanned(c); M.fund = line.fund;
  const moved = M.support + (MONEY[M.result] ?? 0) * budget; M.support = roundMoney(clamp(moved + MONEY.settle * (M.anchor - moved), M.anchor - most, M.anchor + most));
  M.units = M.units.slice(0, MONEY.unitYears); Object.assign(M, { year: emptyYear(), goal: null, settled: false, result: null });
  return line;
}
/** After the summer: new NIL deals, a sponsor if the old deal ran out, and boosters who come and go. */
function openYear(c, list) {
  const M = c.money, rng = new Rng(`sponsor|${c.id}|${c.startYear}`), deals = renewDeals(c, list);
  let ended = null; M.offers = null;
  if (--M.sponsor.years <= 0) {
    const value = sponsorValue(careerTeam(c), c.season.interest[c.teamId]); ended = M.sponsor;
    M.offers = Object.keys(DEAL_KINDS).map((k) => sponsorDeal(rng, value, k)); M.sponsor = { ...M.offers[0] };
  }
  M.staffBill = staffSum(careerTeam(c));
  const moves = boosterSummer(c);
  openBooks(c);
  send(c, { kind: 'budget', title: 'This season’s budget', goal: M.goal.wins, fund: M.fund, support: M.support, nil: sumOf(M.deals), short: deals.cutBack ? 'back' : deals.cutNew ? 'new' : null, ended: ended && { name: ended.name, amount: ended.amount }, ...moves });
}
