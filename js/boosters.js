"use strict";
/* Boosters: rich supporters who pay for some things, come and go, and each want something in return.
   booster = {id, name, work, gives ("anything", "building", "nil" or "staff"), wants (two kinds from NEEDS), rich,
     gift (what a contented one gives in a year), mood 1-99, since (year), hosted (times this season),
     asked (true once you've asked for extra this season), need: {kind, ...} for this season, or null} */
const BOOSTERS = {
  /** How many a program has, by reputation, and the most. */
  few: 2, perReputation: 0.035, most: 5,
  /** A yearly gift as a share of the program's budget, its spread, and the chance and size of a very rich one. */
  gift: 0.02, spread: 0.45, rich: 0.06, richGift: 900_000, richSpread: 0.5,
  /** Mood: what hosting, the season and being asked do to it, and how it fades. */
  hosting: [8, 5, 3, 1], hostEvery: 14, hostCost: 0.0012, fades: 1, met: 14, missed: -12, asked: -8, refused: -5,
  leaves: 22, nothing: 25, chance: 0.06, arrives: 0.4,
  extra: 1.25,
};
const BOOSTER_WORK = ['made a fortune in car dealerships', 'owns a trucking company', 'sold a software company', 'owns half of downtown', 'runs a chain of restaurants', 'made it big in oil and gas', 'owns a construction firm', 'farms more land than anyone in the state', 'runs an investment fund', 'started a medical device company', 'owns three hotels', 'played here a long time ago, then built a bank', 'made money in grocery stores', 'runs a law firm'];
const GIVES = { anything: 'Anything you need', building: 'Building work', nil: 'NIL', staff: 'Staff salaries' };
const WANTS = { wins: 'Winning', crowd: 'Full houses', building: 'New facilities', prices: 'Cheap tickets', player: 'A say in who plays', rival: 'Beating a rival', time: 'Your time', stars: 'Big-name recruits' };
function makeBooster(rng, id, budget, year, mood) {
  const B = BOOSTERS, rich = rng.chance(B.rich), gives = rng.pick(['anything', 'anything', 'building', 'building', 'nil', 'nil', 'staff']), wants = [];
  while (wants.length < 2) { const k = rng.pick(Object.keys(WANTS)); if (!wants.includes(k)) wants.push(k); }
  const gift = rich ? Math.max(0.03 * budget, B.richGift * exp(rng.normal(0, B.richSpread))) : B.gift * budget * exp(rng.normal(0, B.spread));
  return { id, name: `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`, work: rng.pick(BOOSTER_WORK), gives, wants, rich, gift: Math.max(3000, roundMoney(gift)), mood, since: year, hosted: 0, asked: false, need: null };
}
const boosterRoom = (team) => clamp(Math.round(BOOSTERS.few + BOOSTERS.perReputation * (reputation(team) - 50)), 1, BOOSTERS.most);
/** The boosters a program has when you take over, the same for everyone who picks it. */
function startBoosters(league, team) {
  const rng = new Rng(`boosters|${league.seed}|${team.id}`), budget = usualYear(league, team).budget, n = clamp(boosterRoom(team) + rng.int(0, 1), 1, BOOSTERS.most);
  return Array.from({ length: n }, (_, i) => makeBooster(rng, `b${i}`, budget, 0, clamp(Math.round(rng.normal(52, 10)), 30, 80)));
}

/* ---------- what they want ---------- */
/** What each booster wants to see this season. Kept to things you can do something about. */
const NEEDS = {
  wins: { make: (c, rng) => ({ target: c.money.goal.wins + rng.int(0, 2) }), says: (n) => `Win ${n.target} regular-season games`, now: (c, n) => ({ met: regularWins(c) >= n.target, text: `${regularWins(c)} so far` }) },
  crowd: { make: (c) => { const a = careerTeam(c).arena; return { target: Math.min(Math.round(0.97 * a.seats / 50) * 50, Math.max(50, Math.round(1.04 * arenaForecast({ ...a, price: 1 }, c.season.interest[c.teamId]).crowd * 0.95 / 50) * 50)) }; },
    says: (n) => `Average ${n.target.toLocaleString('en-US')} fans at home`, now: (c, n) => { const v = averageCrowd(c.season, c.teamId); return { met: v !== null && v >= n.target, text: v === null ? 'no home games yet' : `${v.toLocaleString('en-US')} so far` }; } },
  building: { make: (c, rng) => { const x = arenaState(c); if (x.arena.project) return null; const kinds = ['weight', 'medical', 'practice', 'student', 'renovate'].filter((k) => !ARENA_PROJECTS[k].needs(x)); return kinds.length ? { kind: rng.pick(kinds) } : null; },
    says: (n) => `Approve this during the season: ${ARENA_PROJECTS[n.kind].name.toLowerCase()}`, now: (c, n) => { const p = careerTeam(c).arena.project; return { met: p?.kind === n.kind, text: p?.kind === n.kind ? 'approved' : 'not approved yet' }; } },
  prices: { make: () => ({ broken: false }), says: () => 'Never charge more than the normal ticket price', now: (c, n) => { const dear = n.broken || (careerTeam(c).arena.price ?? 1) > 1; return { met: !dear, text: dear ? 'you raised prices' : 'so far so good' }; } },
  player: { make: (c, rng) => { const list = roster(c).filter((p) => !p.sits && !c.redshirts.includes(p.id)).sort((a, b) => b.overall - a.overall).slice(6, 10); if (!list.length) return null; const p = rng.pick(list); return { player: p.id, name: p.name, target: 14 }; },
    says: (n) => `Play ${n.name} at least ${n.target} minutes a game`, now: (c, n) => { const x = c.season.stats[n.player], t = teamGames(c) - (missedGames(c.season, c.teamId).get(n.player) ?? 0), v = x && t ? x.sec / 60 / t : 0; return { met: v >= n.target, text: `${v.toFixed(1)} so far` }; } },
  rival: { make: (c, rng) => { const s = c.season.strength, seen = new Set([...c.season.games, ...c.season.fixtures].filter((g) => mine(c, g) && g.kind === 'conference').map((g) => (g.home === c.teamId ? g.away : g.home))), list = [...seen].filter((id) => s[id] > s[c.teamId] - 3).sort((a, b) => s[a] - s[b]).slice(0, 5); const real = rivalsOf(c.league, c.teamId).map((x) => x.id).filter((id) => seen.has(id)); return real.length ? { team: real[0] } : list.length ? { team: rng.pick(list) } : null; },
    says: (n, c) => `Beat ${c.league.teams.find((t) => t.id === n.team).school}`, now: (c, n) => { const met = myGames(c).some((g) => (g.home === n.team || g.away === n.team) && (g.home === c.teamId) === (g.homeScore > g.awayScore)); return { met, text: met ? 'done' : c.season.fixtures.some((f) => mine(c, f) && (f.home === n.team || f.away === n.team)) ? 'still to play' : 'not yet' }; } },
  stars: { make: (c) => { const u = usualFreshman(careerTeam(c)); return { target: u >= 50 ? 5 : u >= 45 ? 4 : u >= 38 ? 3 : 2 }; }, says: (n) => `Sign a ${starWords(n.target)} recruit${n.target < 5 ? ' or better' : ''}`,
    now: (c, n) => { const best = Math.max(0, ...(c.recruiting?.class ?? []).filter((r) => r.commit === c.teamId).map((r) => r.stars)); return { met: best >= n.target, text: best ? `best so far: ${starWords(best)}` : 'nobody signed yet' }; } },
  time: { make: () => ({ target: 3 }), says: (n) => `Spend time with you ${n.target} times this season`, now: (_, n, b) => ({ met: b.hosted >= n.target, text: `${b.hosted} so far` }) },
};
function askBoosters(c) {
  const rng = new Rng(`needs|${c.id}|${c.startYear}`);
  for (const b of c.money.boosters) {
    b.hosted = 0; b.asked = false; b.need = null;
    for (const kind of rng.chance(0.5) ? b.wants : [...b.wants].reverse()) { const n = NEEDS[kind].make(c, rng); if (n) { b.need = { ...n, want: kind }; break; } }
  }
}
const needText = (c, b) => (b.need ? NEEDS[b.need.want].says(b.need, c) : 'Nothing special this season');
const needNow = (c, b) => (b.need ? NEEDS[b.need.want].now(c, b.need, b) : { met: true, text: '' });
/** What a booster would give at the end of the season in this mood: nothing if fed up, more if delighted. */
const giftAt = (b, mood) => (mood < BOOSTERS.nothing ? 0 : roundMoney(b.gift * clamp(0.4 + (mood - 30) * 0.03, 0.3, 2)));

/* ---------- looking after them ---------- */
const changeBooster = (b, by) => { b.mood = clamp(Math.round(b.mood + by), 1, 99); };
/** Days until you can host again, or 0. */
const hostWait = (c) => (c.money.hosted?.year === c.startYear ? Math.max(0, c.money.hosted.day + BOOSTERS.hostEvery - c.season.day) : 0);
const hostCost = (c) => roundMoney(Math.max(1000, BOOSTERS.hostCost * usualYear(c.league, careerTeam(c)).budget));
/** Dinner, a seat behind the bench, a walk through practice. Returns why not, or "". */
function hostBooster(c, id) {
  const b = c.money.boosters.find((x) => x.id === id), B = BOOSTERS; if (!b || c.season.done) return 'Wait until the season starts.';
  const wait = hostWait(c); if (wait) return `You can host someone again in ${wait} ${wait === 1 ? 'day' : 'days'}.`;
  if (hostCost(c) > spendable(c)) return 'There’s no money for it.';
  changeBooster(b, (B.hosting[b.hosted] ?? 1) + (b.wants.includes('time') ? 2 : 0)); b.hosted++;
  c.money.hosted = { year: c.startYear, day: c.season.day }; c.money.year.hosting += hostCost(c);
  return '';
}
const extraGift = (b) => roundMoney(b.gift * BOOSTERS.extra);
const extraChance = (b) => clamp((b.mood - 25) / 60, 0, 0.9);
/** Asks for a gift on top of the yearly one, once a season. Returns true if they agree. Asking costs some goodwill either way. */
function askExtra(c, id) {
  const b = c.money.boosters.find((x) => x.id === id); if (!b || b.asked) return false;
  const yes = new Rng(`extra|${c.id}|${c.startYear}|${id}`).chance(extraChance(b)); b.asked = yes ? 'yes' : 'no';
  if (yes) give(c, b, extraGift(b));
  changeBooster(b, yes ? BOOSTERS.asked : BOOSTERS.refused);
  return yes;
}
function give(c, b, amount) {
  const M = c.money;
  if (b.gives === 'building') M.building += amount; else if (b.gives === 'nil') M.nilGift += amount; else M.year.boosters += amount;
}
/** Every ten days: attention fades a little, and boosters follow how things are going. */
function boosterMoods(c) {
  c.money.offers = null;  // the new sponsor is settled by now
  for (const b of c.money.boosters) {
    if (b.need?.want === 'prices' && (careerTeam(c).arena.price ?? 1) > 1 && !b.need.broken) { b.need.broken = true; changeBooster(b, -5); }
    changeBooster(b, -BOOSTERS.fades + (b.wants.includes('wins') ? (c.season.interest[c.teamId] > 55 ? 1 : c.season.interest[c.teamId] < 45 ? -1 : 0) : 0));
  }
}
/** The end of the season: were they satisfied, and what do they give? */
function boosterGifts(c) {
  return c.money.boosters.map((b) => {
    const met = needNow(c, b).met, text = needText(c, b); if (b.need) changeBooster(b, met ? BOOSTERS.met : BOOSTERS.missed);
    const amount = giftAt(b, b.mood); if (amount) give(c, b, amount);
    return { name: b.name, met, text, amount, gives: b.gives };
  });
}
/** Summer: the fed-up leave, a few others drift off, and new ones turn up, sooner when fans are excited. */
function boosterSummer(c) {
  const M = c.money, B = BOOSTERS, rng = new Rng(`boosterSummer|${c.id}|${c.startYear}`), team = careerTeam(c), interest = c.season.interest[c.teamId], gone = [], came = [];
  M.boosters = M.boosters.filter((b) => {
    const why = b.mood < B.leaves ? 'had enough' : rng.chance(B.chance) ? 'other interests' : ''; if (why) gone.push({ name: b.name, why }); return !why;
  });
  const room = clamp(boosterRoom(team) + (interest > 58 ? 1 : 0), 1, B.most), budget = usualYear(c.league, team).budget;
  for (let i = 0; i < 2 && M.boosters.length < room; i++) if (rng.chance(B.arrives + (interest - 50) / 60)) { const b = makeBooster(rng, `b${c.startYear}-${i}`, budget, c.startYear, 50); M.boosters.push(b); came.push({ name: b.name, work: b.work, gives: b.gives, rich: b.rich }); }
  for (const b of M.boosters) b.mood = clamp(Math.round(b.mood + 0.25 * (50 - b.mood)), 1, 99);
  return { gone, came };
}
