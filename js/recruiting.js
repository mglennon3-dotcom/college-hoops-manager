"use strict";
/* Your own recruiting: the board, scouting, staff time, visits, offers, travel ball and the weeks of the transfer portal.
   Works on a career (see js/career.js). How recruits choose is in js/recruits.js.
   c.recruiting = {
     staff     true if your staff recruits for you, like any other school
     class     this year's recruits; next = next year's class once the spring is over, or null
     scout     recruit id -> how well you've scouted him, from 0 up to SCOUT.most
     board     recruit id -> {hours a week (see CONTACT), bond 0-100, offer, nil, promise, plan, done, moved}: promise = the role you've pitched (see ROLES), plan = what he'd work on (see FOCUS),: done = the one-time moves made (see MOVES); nil is a share of what he's worth
     trips     how many tournaments you've been to or booked this year; events = their ids; booked = those still to come
     watch     college player id -> how well you've watched him, 0 to WATCH.most: players who might transfer
     budget    how much of the usual recruiting budget you spend }
   During the spring c.spring.offers[player id] = {nil, promise} are your offers to transfers. */
const SCOUT = {
  /** How far off the first look is, in overall points: today's rating and potential. Each level of scouting trims both. */
  now: 5.5, later: 9, trim: 0.33, most: 5, skill: 0.25,
  /** Scouting learned per hour of staff time on a recruit, and from seeing him at a tournament. */
  hour: 0.13, event: 1.6, seen: 5,
  /** Trips a year and hours a week at each recruiting budget. */
  budgets: { 0.5: { name: 'Small', hours: 8, trips: 3 }, 1: { name: 'Normal', hours: 13, trips: 5 }, 1.5: { name: 'Big', hours: 17, trips: 7 }, 2: { name: 'Huge', hours: 20, trips: 9 } },
  hoursSkill: 1.5,
  /** Getting to know him: a start, more if he's from your state, then by hours, and what fades in a week without contact. */
  start: 12, sameState: 10, call: 2.6, fades: 1.5, mostHours: 4, mostBoard: 15,
  /** The bond a few weeks of steady work gets you, for showing who's worth chasing. */
  soon: 60,
  nil: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2],
};
/** What the staff can do with a recruit every week, by the hours it takes: how much it builds the bond, and teaches you about him. */
const CONTACT = [
  { name: 'Nothing', bond: 0, learn: 0 }, { name: 'Texts', bond: 1, learn: 0.4, what: 'keeps you in touch' }, { name: 'Phone calls', bond: 2.2, learn: 0.8, what: 'builds the bond steadily' },
  { name: 'Watch his games', bond: 1.6, learn: 5, what: 'teaches you how good he really is' }, { name: 'Calls and games', bond: 3.6, learn: 4.5, what: 'does both' },
];
/** What a development plan adds to how he sees his growth with you, out of 1, and when it's what he really needs. You have to have scouted him this much to make one. */
const PLAN = { any: 0.12, right: 0.25, scouted: 1 };
const freshRecruiting = (list) => ({ staff: false, class: list, next: null, scout: {}, board: {}, trips: 0, events: [], budget: 1 });
/** The class you can work on now. */
const recruitClass = (c) => c.recruiting.next ?? c.recruiting.class;
const recruitYear = (c) => c.startYear + (c.recruiting.next ? 2 : 1);
const findRecruit = (c, id) => c.recruiting.next?.find((r) => r.id === id) ?? c.recruiting.class.find((r) => r.id === id) ?? null;
const seasonPart = (c) => (c.spring?.stage === 'done' ? 'summer' : c.season.done ? 'spring' : 'season');
const recruitPlan = (c) => SCOUT.budgets[c.recruiting.budget];
const staffHours = (c) => Math.max(4, Math.round(recruitPlan(c).hours + SCOUT.hoursSkill * dev(careerTeam(c).staff.recruiting.ratings.persuasion)));
const hoursUsed = (c) => Object.values(c.recruiting.board).reduce((a, b) => a + b.hours, 0) + Object.keys(c.recruiting.watch ?? {}).length;

/* ---------- what you can see ---------- */
/** What he'd cost on the open market: by reputation, since nobody knows how good he really is. */
const recruitWorth = (r) => nilPrice({ overall: r.hidden.look - RECRUIT.ahead });
/** Your scouts' view of a recruit: {now: [low, high], later: [low, high], level}. Never the truth, and the same however often you look. */
function recruitView(c, r) {
  const S = SCOUT, staff = careerTeam(c).staff.recruiting.ratings, level = Math.floor(c.recruiting.scout[r.id] ?? 0);
  const look = (key, error, skill, truth) => {
    const e = error * exp(-S.trim * level - S.skill * dev(skill)), z = 0.8 * new Rng(`look|${c.teamId}|${r.id}|${key}`).normal() + 0.6 * new Rng(`look|${c.teamId}|${r.id}|${key}|${level}`).normal(), mid = truth + e * clamp(z, -1.4, 1.4);
    return [clamp(Math.round(mid - e), 1, 99), clamp(Math.round(mid + e), 1, 99)];
  };
  const now = look('now', S.now, staff.talentEvaluation, r.overall), later = look('later', S.later, staff.potentialEvaluation, r.hidden.potential);
  return { now, later: [Math.max(later[0], now[0]), Math.max(later[1], now[1] + 1)], level };
}
/** What he does best and worst, once you've scouted him a little: {best: [keys], worst: key}, or null. */
function recruitSkills(c, r) {
  if ((c.recruiting.scout[r.id] ?? 0) < 1) return null;
  const list = Object.keys(OVERALL_WEIGHT).filter((k) => OVERALL_WEIGHT[k] && r.ratings[k] !== undefined).map((k) => [k, dev(r.ratings[k]) - (SHAPE[k]?.[r.position - 1] ?? 0)]).sort((a, b) => b[1] - a[1]);
  return { best: list.slice(0, 3).map((x) => x[0]), worst: list.at(-1)[0] };
}
const learn = (c, id, by) => { c.recruiting.scout[id] = Math.min(SCOUT.most, Math.round(100 * ((c.recruiting.scout[id] ?? 0) + by)) / 100); };

/* ---------- places ---------- */
/** Players a school usually carries. Your staff only fills up to here on its own. */
const USUAL = Object.values(GROWTH.positions).reduce((a, b) => a + b, 0);
/** Players you'll have next season as things stand, recruits included. */
const nextYearPlayers = (c) => { const t = careerTeam(c), here = c.spring && c.spring.stage !== 'talks' ? t.players : t.players.filter((p) => !lastYear(p) || c.redshirts.includes(p.id)); return [...here, ...c.recruiting.class.filter((r) => r.commit === c.teamId)]; };
const openSpots = (c) => GROWTH.mostPlayers - nextYearPlayers(c).length;
/** Why there's no place for a player at this position, or "". Every position needs somebody. */
function placeProblem(c, position) {
  const list = nextYearPlayers(c), left = GROWTH.mostPlayers - list.length; if (left <= 0) return 'Your roster is full for next season.';
  if (list.filter((p) => p.position === position).length >= RECRUIT.atPosition) return `You already have ${RECRUIT.atPosition} players there.`;
  const empty = Object.keys(GROWTH.positions).filter((k) => +k !== position && !list.some((p) => p.position === +k)).length;
  return left - 1 < empty ? `Keep your last spots for a ${Object.keys(GROWTH.positions).filter((k) => !list.some((p) => p.position === +k)).map((k) => POSITION_NAMES[k]).join(' and a ')}.` : '';
}

/* ---------- the board ---------- */
const onBoard = (c, id) => c.recruiting.board[id] ?? null;
function addToBoard(c, id) {
  const R = c.recruiting, r = findRecruit(c, id); if (!r || R.board[id]) return '';
  if (r.commit) return 'He has already picked a school.';
  if (Object.keys(R.board).filter((k) => !findRecruit(c, k)?.commit).length >= SCOUT.mostBoard) return `Your board is full at ${SCOUT.mostBoard}. Drop somebody first.`;
  R.board[id] = { hours: Math.min(2, Math.max(0, staffHours(c) - hoursUsed(c))), bond: SCOUT.start + (r.home === careerTeam(c).place.state ? SCOUT.sameState : 0) + (R.seen?.[id] ? SCOUT.seen : 0) + Math.round(PIPE.bond * pipeline(c, r) + staffTies(c, r)), offer: false, nil: 0.75, promise: null, done: {} };
  return '';
}
function dropFromBoard(c, id) { delete c.recruiting.board[id]; }
/** Sets what the staff does with him each week. Returns why not, or "". */
function setHours(c, id, hours) { const b = onBoard(c, id); if (!b || !CONTACT[hours]) return ''; if (hours > b.hours && hoursUsed(c) - b.hours + hours > staffHours(c)) return 'Your staff doesn’t have the hours.'; b.hours = hours; return ''; }
/** Spends recruiting money booked on its own: trips and visits. Returns false if there isn't any. */
function payRecruiting(c, cost) { if (cost > spendable(c)) return false; c.money.year.scouting = (c.money.year.scouting ?? 0) + cost; return true; }
/**
 * One-time moves with a recruit, one a week. `needs` is the bond he has to have first. Each returns what it adds to the bond;
 * b.done remembers them.
 */
const MOVES = {
  school: { name: 'Talk to his high school coach', what: 'You learn his story, who he listens to, and how good he is today.', needs: 0, cost: () => 300, bond: () => 4, learn: 0.8 },
  coach: { name: 'Talk to his travel ball coach', what: 'You learn what else he cares about, who he listens to, and how good he could be.', needs: 0, cost: () => 500, bond: () => 5, learn: 1 },
  home: { name: 'Visit him at home', what: 'You meet his family. It means most to players who care about home or trust.', needs: 15, cost: (miles) => 800 + 4 * miles, bond: (c, r) => 11 + ([r.cares, r.second].some((k) => k === 'home' || k === 'loyal') ? 5 : 0), learn: 0.3 },
  teammate: { name: 'Have one of your players call him', what: 'Your best leader makes the call, or someone from his state.', needs: 10, cost: () => 0, bond: (c, r) => { const p = caller(c, r); return 4 + clamp(Math.round(dev(p?.ratings.leadership ?? 50) * 3), -2, 5) + (p?.home === r.home ? 4 : 0); }, learn: 0 },
  official: { name: 'Official visit', what: 'Pick a home game for him to see. The bigger the game, the more a win does, and the more a loss costs. A weekend without a game is the safe choice.', needs: 20, cost: (miles) => 1500 + 3 * miles, bond: (c) => quietVisit(c), learn: 0.5 },
};
/** Who'd call him: somebody from his state if you have one, or your best leader. */
const caller = (c, r) => [...roster(c)].sort((a, b) => (b.home === r.home) * 20 + b.ratings.leadership - (a.home === r.home) * 20 - a.ratings.leadership)[0] ?? null;
const moveCost = (c, r, kind) => roundMoney(MOVES[kind].cost(milesHome(r, careerTeam(c))));
/** Why you can't make a move with him now, or "". */
function moveProblem(c, id, kind) {
  const b = onBoard(c, id), r = findRecruit(c, id), M = MOVES[kind]; if (!b || !r || r.commit) return 'He isn’t on your board.';
  if (b.done?.[kind]) return 'You’ve done that.';
  if (kind === 'official' && b.visit) return 'His visit is booked.';
  if (seasonPart(c) === 'summer') return 'Wait until the season starts.';
  if (b.moved !== undefined && weekOf(c) === b.moved) return 'One big move a week with each player.';
  if (b.bond < M.needs) return `His bond has to reach ${M.needs} first.`;
  return moveCost(c, r, kind) > spendable(c) ? 'There’s no money for it.' : '';
}
/** The week of the year, counting the weeks of the portal too. */
const weekOf = (c) => Math.floor(c.season.day / 7) + 100 * (c.spring?.week ?? 0);
/** `game` is the home game for an official visit, or nothing for a weekend without one. */
function makeMove(c, id, kind, game = null) {
  const no = moveProblem(c, id, kind) || (game !== null ? bookVisit(c, id, game) : ''); if (no) return no;
  const b = onBoard(c, id), r = findRecruit(c, id); if (game !== null) { payRecruiting(c, moveCost(c, r, kind)); b.moved = weekOf(c); return ''; }
  payRecruiting(c, moveCost(c, r, kind));
  b.done = { ...b.done, [kind]: true }; b.moved = weekOf(c); b.bond = Math.round(clamp(b.bond + MOVES[kind].bond(c, r), 0, 100)); learn(c, id, MOVES[kind].learn);
  if (r.ear && EARS[r.ear].by === kind) { b.ear = true; b.bond = Math.min(100, b.bond + EAR.bond); }
  return '';
}
/** Whether you know the second thing he cares about: from his coach, or from getting to know him. */
const knowsSecond = (c, r) => { const b = onBoard(c, r.id); return !!b?.done?.coach || (b?.bond ?? 0) >= 50 || (c.recruiting.scout[r.id] ?? 0) >= 3; };
/** Your staff picks up the recruits it would have gone for. */
function staffTakesOver(c) {
  const team = careerTeam(c), R = RECRUIT, rng = new Rng(`staff|${c.id}|${c.startYear}|${c.season.day}`);
  const want = c.recruiting.class.filter((r) => !r.commit && r.hidden.look - R.ahead >= usualFreshman(team) - R.slack).map((r) => [r, rng.normal() + 3 * closeness(r, team) - (r.hidden.look - R.ahead - usualFreshman(team)) / 8]).sort((a, b) => b[1] - a[1]).slice(0, 40);
  for (const [r] of want) r.after.push([team.id, Math.round(clamp(rng.normal(...R.rivalBond) + R.persuasion * dev(team.staff.recruiting.ratings.persuasion), 10, 95))]);
}
/* ---------- watching college players ---------- */
/** Each one takes an hour a week. `learn` is what a week teaches, `trim` how much of the doubt each level removes, and `like` what it's worth if he transfers. */
const WATCH = { most: 4, many: 10, learn: 0.25, trim: 0.2, like: 0.6 };
/** Everyone who could transfer to you: players at other schools with time left. */
const collegePlayers = (c) => c.league.teams.filter((t) => t.id !== c.teamId).flatMap((t) => t.players.filter((p) => !lastYear(p)).map((p) => ({ p, team: t })));
function watchPlayer(c, id, on) {
  const W = (c.recruiting.watch ??= {}); if (!on) { delete W[id]; return ''; }
  if (Object.keys(W).length >= WATCH.many) return `You can watch ${WATCH.many} players at once.`;
  if (hoursUsed(c) >= staffHours(c)) return 'Your staff has no more hours.';
  W[id] ??= 0; return '';
}
/** What you think a college player can become, sharper once you've watched him: {low, high} or null for a senior. */
function watchedView(c, p) {
  const v = potentialView(careerTeam(c), p, false), w = Math.floor(c.recruiting.watch?.[p.id] ?? 0); if (!v || !w) return v;
  const keep = 1 - WATCH.trim * w, at = p.hidden.potential; return { low: Math.max(p.overall, Math.round(at + (v.low - at) * keep)), high: Math.max(p.overall, Math.round(at + (v.high - at) * keep)) };
}
/** How settled he looks at his school, once you've watched him a little: 'Happy', 'Settled', 'Unsettled', 'Wants out', or null. */
function settledWord(c, p, team) {
  if ((c.recruiting.watch?.[p.id] ?? 0) < 1) return null;
  const h = happiness(team, c.season, p, { missed: missedGames0(c.season, team.id) }).score; return h >= 60 ? 'Happy' : h >= 50 ? 'Settled' : h >= 42 ? 'Unsettled' : 'Wants out';
}
/** One week of staff time. */
function recruitingWeek(c) {
  const R = c.recruiting, S = SCOUT, skill = careerTeam(c).staff.recruiting.ratings; if (R.staff) return;
  // A cut in the budget means less time for everyone.
  const share = Math.min(1, staffHours(c) / Math.max(1, hoursUsed(c)));
  for (const id of Object.keys(R.watch ?? {})) R.watch[id] = Math.min(WATCH.most, Math.round(100 * (R.watch[id] + WATCH.learn * share * (1 + 0.1 * dev(skill.talentEvaluation)))) / 100);
  for (const [id, b] of Object.entries(R.board)) {
    const r = findRecruit(c, id); if (!r || r.commit) { b.hours = 0; continue; }
    // Some coaches talk you down, and it works better if your word isn't good.
    for (const [team] of r.after) if (team !== c.teamId && rivalCoach(c.league, team).style === 'talker') b.bond = Math.max(0, b.bond - BADMOUTH * (1 - (c.standing.word - 50) / 80));
    const do_ = CONTACT[b.hours], h = do_.bond * share;
    b.bond = Math.round(10 * clamp(b.bond + (h ? S.call * h * (1 + 0.1 * dev(skill.persuasion)) * (1 - b.bond / 100) : -S.fades), 0, 100)) / 10;
    if (h) learn(c, id, S.hour * do_.learn * share * (1 + 0.1 * dev(skill.talentEvaluation)));
  }
}

/* ---------- next season ---------- */
/** Projected draft places that make a player likely to leave early, or a maybe, and the happiness below which he might transfer. */
const LEAVING = { likely: 30, maybe: 60, unhappy: 44 };
/**
 * What each position looks like next season: [{pos, usual, back: [player], out: [{p, why, sure}], signed: [recruit], need: [least, most]}].
 * `why` is graduates, plan (one season, then the draft), pro or transfer. Once the portal opens, whoever was leaving has left.
 */
function nextSeasonByPosition(c) {
  const t = careerTeam(c), talks = c.spring?.stage === 'talks' ? new Map(c.spring.list.map((x) => [x.id, x])) : null, gone = c.spring && !talks, board = gone ? null : draftBoard(c.league, c.season.seed), missed = missedGames(c.season, c.teamId), played = myGames(c).length >= 5;
  const leaving = (p) => {
    if (gone) return null; if (lastYear(p) && !c.redshirts.includes(p.id)) return { p, why: 'graduates', sure: true };
    if (talks) { const x = talks.get(p.id); return !x || x.choice === 'stay' ? null : { p, why: x.choice === 'draft' ? 'pro' : 'transfer', sure: !!x.pitch }; }
    if (p.oneAndDone && p.year === 1) return { p, why: 'plan', sure: false }; const pick = board.get(p.id); if (pick && pick <= LEAVING.maybe) return { p, why: 'pro', sure: false, likely: pick <= LEAVING.likely };
    return played && happyOf(c, p, missed).score < LEAVING.unhappy ? { p, why: 'transfer', sure: false } : null;
  };
  return Object.entries(GROWTH.positions).map(([k, usual]) => {
    const pos = +k, mine = t.players.filter((p) => p.position === pos).sort((a, b) => b.overall - a.overall), out = mine.map(leaving).filter(Boolean), back = mine.filter((p) => !out.some((x) => x.p === p)), signed = c.recruiting.class.filter((r) => r.commit === c.teamId && r.position === pos);
    const maybe = out.filter((x) => !x.sure).length, least = Math.max(0, usual - back.length - maybe - signed.length), most = Math.max(0, usual - back.length - signed.length); return { pos, usual, back, out, signed, need: [least, most] };
  });
}
/* ---------- where you stand ---------- */
/** What your offer really comes to: no more than what's left for next season. */
const offerNil = (c, r, b) => Math.min(b.nil, Math.max(0, nilLeft(c)) / recruitWorth(r));
const myFit = (c, r, b) => {
  const f = fitParts(r, careerTeam(c), nextYearPlayers(c).filter((p) => p !== r), { nil: offerNil(c, r, b), promise: b.promise });
  f.growth = clamp(f.growth + STANDING.develops * (c.standing.develops - 50) / 50, 0, 1);
  if (b.plan) f.growth = Math.min(1, f.growth + (weakest(r) === b.plan ? PLAN.right : PLAN.any));
  return f;
};
const myScore = (c, r, b) => appeal(r, careerTeam(c), myFit(c, r, b), b.bond) + personalPull(c, r, b);
/** The schools after him and you: {list: [{id, score, share}], chance, rank}. `chance` is how likely he'd pick you if he chose today, or with `soon`, once you've got to know him and offered what he's worth. */
function raceFor(c, r, soon = false) {
  const teams = raceFor.teams?.league === c.league ? raceFor.teams.map : new Map(c.league.teams.map((t) => [t.id, t])), now = onBoard(c, r.id) ?? { bond: SCOUT.start, nil: 0.75, promise: null }, b = soon ? { ...now, bond: Math.max(SCOUT.soon, now.bond), nil: Math.max(1, now.nil) } : now, places = raceFor.places?.key === c.season.day + c.id + c.recruiting.class.length + (c.spring?.week ?? 'x') ? raceFor.places.map : openPlaces(c.league, c.recruiting.class, c.teamId);
  raceFor.teams = { league: c.league, map: teams }; raceFor.places = { key: c.season.day + c.id + c.recruiting.class.length + (c.spring?.week ?? 'x'), map: places };
  const rivals = r.after.filter(([id]) => id !== c.teamId && (c.spring || hasPlace(places, id, r))).map(([id, bond]) => ({ id, score: rivalScore(r, teams.get(id), bond, recruitClass(c)) }));
  const mine = myScore(c, r, b), list = [...rivals, { id: c.teamId, score: mine }].sort((x, y) => y.score - x.score), weight = (s) => exp((s - mine) / (RECRUIT.taste * 0.78));
  return { list, chance: 1 / list.reduce((t, x) => t + weight(x.score), 0), rank: 1 + list.findIndex((x) => x.id === c.teamId) };
}
/** Remembers each week's chance for everyone on the board, so you can see which way it's going. */
function trackBoard(c) {
  if (c.recruiting.staff) return;
  for (const [id, b] of Object.entries(c.recruiting.board)) { const r = findRecruit(c, id); if (r && !r.commit) b.past = [...(b.past ?? []), Math.round(100 * raceFor(c, r).chance)].slice(-6); }
}
/** How a recruit's chance has moved over the last three weeks, in points, or null before there's anything to compare. */
const boardTrend = (b) => (b?.past?.length >= 2 ? b.past.at(-1) - b.past[Math.max(0, b.past.length - 4)] : null);
/** What he likes and doesn't like about you, most important first: [{good, text}]. */
function recruitThoughts(c, r) {
  const b = onBoard(c, r.id) ?? { bond: SCOUT.start, nil: 0.75, promise: null }, f = myFit(c, r, b), natural = myFit(c, r, { ...b, promise: null }), t = careerTeam(c), miles = Math.round(milesHome(r, t) / 10) * 10, out = [];
  const add = (key, good, text) => out.push({ good, text, weight: (key === r.cares ? 3 : key === r.second ? 2 : 1) });
  const role = roleId(b.promise); if (role) add('minutes', role !== 'reserve' || natural.minutes < 0.5, role === 'reserve' ? (natural.minutes < 0.5 ? 'You’ve been straight with him about his minutes' : 'He thinks he should start') : 'You’ve told him he’ll start'); else if (f.ahead && f.minutes < 0.5) add('minutes', false, `He’d be stuck behind ${f.ahead.name}`); else if (f.minutes > 0.62) add('minutes', true, 'He could play right away');
  if (role === 'star') add('role', true, 'You want the offense to run through him'); else if (f.star && f.role < 0.5) add('role', false, `The offense runs through ${f.star.name}`); else if (f.role > 0.75) add('role', true, 'The offense could run through him');
  const goal = { national: ['a national title', 'win'], tournament: ['the national tournament', 'make'], conference: ['the conference', 'win'] }[goalOf(r)];
  if (f.title > 0.62) add('title', true, `He thinks he could ${goal[1]} ${goal[0]} with you`); else if (f.title < 0.45) add('title', false, `He doubts he’d ${goal[1]} ${goal[0]} with you`);
  if (b.plan) add('growth', true, weakest(r) === b.plan ? 'Your development plan is just what he needs' : 'You have a plan to make him better'); else if (f.growth > 0.56) add('growth', true, 'Players get better here'); else if (f.growth < 0.44) add('growth', false, 'He isn’t sure he’d improve here');
  if (miles < 250) add('home', true, 'Close to home'); else if (miles > 900) add('home', false, `${miles.toLocaleString('en-US')} miles from home`);
  if ((r.cares === 'academics' || r.second === 'academics') && Math.abs(f.academics - 0.5) > 0.12) add('academics', f.academics > 0.5, f.academics > 0.5 ? 'He’d get a good education here' : 'He wants a better school');
  const nil = offerNil(c, r, b); if (nil > 1.1) add('money', true, 'Your money is better than most'); else if (nil < 0.85) add('money', false, 'Others would pay him more');
  if (b.ear) add(r.cares, true, `You’ve won over ${EARS[r.ear].name === 'nobody but himself' ? 'the man himself' : EARS[r.ear].name}`); else if (r.ear && knowsEar(c, r) && r.ear !== 'self') add(r.second, false, `You haven’t won over ${EARS[r.ear].name} yet`);
  if (knowsStory(c, r)) { const pull = storyPull(r, t, f, b.bond) + (b.offer ? STORIES[r.story]?.offered ?? 0 : 0); if (Math.abs(pull) >= 0.8) add(r.second, pull > 0, pull > 0 ? 'His story points to you' : 'His story points somewhere else'); }
  if ((careerTeam(c).honors ?? 0) >= 0.5) add(r.cares === 'growth' ? 'growth' : 'title', true, 'Your award winners impress him');
  if (rumorPull(c) < -0.5) add('loyal', false, 'He’s heard you might lose your job');
  if (c.standing.word < 38) add('loyal', false, 'He’s heard you break promises'); else if (c.standing.word > 64) add('loyal', true, 'He’s heard you keep your word');
  if (b.bond > 60) add('loyal', true, 'He knows you well'); else if (b.bond < 35) add('loyal', false, 'He hardly knows you');
  return out.sort((x, y) => y.weight - x.weight);
}
/** Your side of decideRecruits. */
const mySide = (c, fill = false) => (c.recruiting.staff ? null : {
  teamId: c.teamId,
  offer: (r) => { const b = onBoard(c, r.id); return b?.offer && !placeProblem(c, r.position) ? { score: myScore(c, r, b) } : null; },
  fill: fill ? (p) => c.plan !== 'transfers' && nextYearPlayers(c).length < USUAL && !placeProblem(c, p.position) && p.hidden.look - RECRUIT.ahead > usualFreshman(careerTeam(c)) - RECRUIT.lateSlack && nextYearPlayers(c).filter((x) => x.position === p.position).length < GROWTH.positions[p.position] : null,
});

/* ---------- days ---------- */
const starWords = (n) => `${['', 'one', 'two', 'three', 'four', 'five'][n]}-star`;
/** What a signing does for the fans: more for a bigger name than the school is used to. */
function signingBuzz(c, r) {
  const team = c.league.teams.find((t) => t.id === r.commit), s = c.season; if (!team || s.interest[team.id] === undefined) return 0;
  const by = (r.stars === 5 ? 4 : r.stars === 4 ? 2 : 0) + clamp((r.hidden.look - RECRUIT.ahead - usualFreshman(team) - 6) / 3, 0, 4) + (r.mr && r.mr === team.place.state ? MR_BUZZ : 0);
  s.interest[team.id] = clamp(s.interest[team.id] + by, 1, 99);
  return by;
}
const MR_BUZZ = 6;
const addNews = (c, text, more = {}) => { c.news.unshift({ day: c.season.day, text, ...more }); c.news.length = Math.min(c.news.length, NEWS_KEPT); };
/** Everything a list of new commitments sets off: news, buzz, and the deal he agreed to. */
function afterCommits(c, done) {
  const team = careerTeam(c), school = (id) => c.league.teams.find((t) => t.id === id).school;
  for (const r of done) {
    const b = onBoard(c, r.id), buzz = signingBuzz(c, r), day = b && !c.recruiting.staff ? decisionDay(c, r) : null;
    if (r.commit === c.teamId) {
      const next = r.after.filter(([id]) => id !== c.teamId).sort((x, y) => y[1] - x[1])[0]; if (b && next) rivalFight(c, next[0], RIVALRY.duel);
      const pipes = (c.recruiting.pipes ??= {}), club = clubOf(c.league, r); pipes[club.id] = Math.round(100 * ((pipes[club.id] ?? 0) + 1)) / 100;
      if (b) { b.joined = c.season.day + 1; b.deal = roundMoney(offerNil0(c, r, b) * recruitWorth(r)); b.hours = 0; }
      addNews(c, `${r.name}, a ${starWords(r.stars)} ${POSITION_NAMES[r.position]} from ${STATES[r.home][0]}, picks you`, { good: true });
      if (buzz >= 3) { addNews(c, `Fans are excited about ${r.name}`, { good: true }); for (const x of c.money.boosters) changeBooster(x, 2); }
      if (r.mr === team.place.state) homeHero(c, r);
      send(c, { kind: 'signed', title: `${r.name} is coming`, recruit: r.id, name: r.name, stars: r.stars, position: r.position, home: r.home, deal: b?.deal ?? null, promise: b?.promise ?? null, buzz: buzz >= 3, ...day });
    } else if (b) { addNews(c, `${r.name} picks ${school(r.commit)}`, { good: b.offer ? false : undefined }); b.hours = 0; if (b.offer) { rememberPast(c, [{ id: r.id, name: r.name, how: 'passed', to: r.commit, year: c.startYear }]); rivalFight(c, r.commit, RIVALRY.recruit); send(c, { kind: 'decision', title: r.popped === r.commit ? `${r.name} committed on his visit to ${school(r.commit)}` : `${r.name} has picked a school`, recruit: r.id, name: r.name, stars: r.stars, position: r.position, to: r.commit, popped: r.popped === r.commit, ...day }); } }
  }
}
/** Gives a recruit a development plan. Returns why not, or "". */
function setPlan(c, id, focus) { const b = onBoard(c, id); if (!b) return ''; if (focus && (c.recruiting.scout[id] ?? 0) < PLAN.scouted) return 'Scout him first, so you know what he needs.'; b.plan = FOCUS[focus] && focus !== 'balanced' ? focus : null; return ''; }
/** What's left for him, with himself not counted yet. */
function offerNil0(c, r, b) { const was = r.commit; r.commit = null; const v = offerNil(c, r, b); r.commit = was; return v; }
function homeHero(c, r) { addNews(c, `${STATES[r.mr][0]}’s Mr. Basketball is staying home with you: ${r.name}`, { good: true }); for (const x of c.money.boosters) changeBooster(x, 4); }
/** Recruiting on one day of the season. */
function recruitingDay(c, day) {
  const R = c.recruiting; if (!R.class.length) return;
  if (day % 7 === 6) {
    for (const r of rivalWobbles(c.league, R.class, c.season, day, R.staff ? null : c.teamId)) if (onBoard(c, r.id)) addNews(c, `${r.name} has backed out of his commitment to ${c.league.teams.find((t) => t.id === r.left).school}`, { good: true });
    myWobbles(c, day); rivalWeek(c.league, R.class, day); recruitingWeek(c); trackBoard(c);
  }
  if (R.booked?.length) for (const e of eventsOf(c)) if (e.day === day && R.booked.includes(e.id)) { R.booked = R.booked.filter((x) => x !== e.id); attendEvent(c, e); }
  afterCommits(c, decideRecruits(c.league, R.class, day, mySide(c)));
  if (day === MR_DAY) {
    const won = nameMr(R.class, c.season.seed), state = careerTeam(c).place.state, ours = won.find((r) => r.mr === state);
    for (const r of won) if (r.commit) { const t = c.league.teams.find((x) => x.id === r.commit); if (t.place.state !== r.mr) continue; c.season.interest[t.id] = clamp(c.season.interest[t.id] + MR_BUZZ, 1, 99); if (t.id === c.teamId) homeHero(c, r); }
    send(c, { kind: 'mr', title: ours ? `${STATES[state][0]}’s Mr. Basketball is ${ours.name}` : 'Mr. Basketball winners', state, list: won.map((r) => ({ id: r.id, name: r.name, state: r.mr, stars: r.stars, position: r.position, to: r.commit })) });
  }
}

/* ---------- tournaments ---------- */
const eventsOf = (c) => travelEvents(c.league.seed, recruitYear(c));
/** Tournaments you can still go to: July ones in the summer, the rest by date. */
const openEvents = (c) => eventsOf(c).filter((e) => !c.recruiting.events.includes(e.id) && (seasonPart(c) === 'summer' ? e.day === null : seasonPart(c) === 'season' && e.day !== null && e.day >= c.season.day));
const eventCost = (c, e) => { const t = careerTeam(c); return roundMoney(EVENT_LEVELS[e.level].cost + 3 * milesBetween(stateAt(e.state), t.place)); };
const tripsLeft = (c) => Math.max(0, recruitPlan(c).trips - c.recruiting.trips);
/** Sends the staff to a tournament, now or on the day. You see everyone there better, and they see you. Returns why not, or "". */
function goToEvent(c, id) {
  const R = c.recruiting, e = openEvents(c).find((x) => x.id === id); if (!e) return 'That one is over.';
  if (!tripsLeft(c)) return 'You’ve used all your trips for this class.';
  if (!payRecruiting(c, eventCost(c, e))) return 'There’s no money for it.';
  R.trips++; R.events.push(id);
  if (e.day !== null) { R.booked = [...(R.booked ?? []), id]; return ''; }
  attendEvent(c, e);
  return '';
}
/** What the staff brings back. */
function attendEvent(c, e) {
  const R = c.recruiting;
  const field = eventField(e, recruitClass(c)).filter((r) => !r.commit), before = new Map(field.map((r) => [r, midOf(recruitView(c, r).later)]));
  for (const r of field) { learn(c, r.id, SCOUT.event * (1 + 0.1 * dev(careerTeam(c).staff.recruiting.ratings.talentEvaluation))); (R.seen ??= {})[r.id] = 1; const b = onBoard(c, r.id); if (b) b.bond = Math.min(100, b.bond + SCOUT.seen); }
  // Those your scouts now like a good deal better than their stars suggest.
  const usual = (r) => ({ 5: 66, 4: 61, 3: 54, 2: 48, 1: 44 })[r.stars], rows = field.map((r) => ({ r, v: recruitView(c, r) })), up = (x) => midOf(x.v.later) - usual(x.r);
  const show = (x) => ({ id: x.r.id, name: x.r.name, stars: x.r.stars, position: x.r.position, home: x.r.home, now: x.v.now, later: x.v.later, moved: Math.round(midOf(x.v.later) - before.get(x.r)) });
  send(c, { kind: 'event', title: `Back from the ${e.name}`, event: e, seen: field.length, best: [...rows].sort((a, b) => midOf(b.v.later) - midOf(a.v.later)).slice(0, 5).map(show), sleepers: rows.filter((x) => x.r.stars <= 3).sort((a, b) => up(b) - up(a)).slice(0, 5).map(show) });
}
const midOf = ([a, b]) => (a + b) / 2;

/* ---------- the portal ---------- */
/** Players in the portal who haven't picked a school: [{p, from}]. */
function portalPool(c) { const o = c.spring.out, done = new Set([...o.joined, ...o.lost].map((x) => x.id)); return o.portal.filter((x) => !done.has(x.id) && x.teamId !== c.teamId).map((x) => ({ p: c.season.gone[x.id], from: x.teamId })); }
/** How good a chance you'd have with a transfer today: 0-1. */
function transferChance(c, p, from, offer = c.spring.offers[p.id] ?? { nil: 1, promise: null }) {
  const team = careerTeam(c), open = transferChance.places ?? springPlaces(c.league, c.recruiting.class), S = SPRING;
  const all = c.league.teams.filter((t) => t.id !== c.teamId && open.get(t.id)[p.position] > 0 && wouldTake(p, t, from)).map((t) => transferLikes(p, t)).sort((a, b) => b - a);
  // Each player only looks at some of the schools that want him, and some of those fill up before he decides.
  const seen = 0.28 * Math.min(1, S.looks / Math.max(1, all.length)), mine = transferLike(c, p, offer);
  return 1 / (1 + all.reduce((t, s) => t + seen * exp((s - mine) / (S.taste * 0.78)), 0));
}
const transferNil = (c, p, offer) => Math.min(offer.nil, Math.max(0, nilLeft(c)) / nilPrice(p));
const transferLike = (c, p, offer) => transferLikes(p, careerTeam(c), { nil: transferNil(c, p, offer), promise: offer.promise }) + 0.5 * dev(careerTeam(c).staff.recruiting.ratings.persuasion) + WATCH.like * (c.recruiting.watch?.[p.id] ?? 0) + 0.8 * (c.standing.word - 50) / 50;
function offerTransfer(c, id, offer) {
  const S = c.spring; if (S?.stage !== 'portal') return '';
  if (!offer) { delete S.offers[id]; return ''; }
  if (!S.offers[id] && Object.keys(S.offers).filter((k) => c.season.gone[k]).length >= 10) return 'You can have ten offers out at once.';
  S.offers[id] = { nil: 1, promise: null, ...S.offers[id], ...offer }; return '';
}
/** One week of the portal. After the last one the late recruits decide, and your staff fills what's left if you want. */
function portalWeek(c) {
  const S = c.spring, last = S.week >= SPRING.weeks.length - 1, R = c.recruiting, team = careerTeam(c); if (S.stage !== 'portal') return;
  recruitingWeek(c);
  // A coach who hasn't touched recruiting all year leaves it to the staff, and one who makes no offers by the second week leaves the portal to it.
  const handsOff = !Object.keys(S.offers).length && (S.week > 0 || !Object.keys(R.board).length);
  const mine = R.staff ? { staff: c.teamId, plan: c.plan } : {
    teamId: c.teamId, staff: c.teamId, plan: c.plan,
    offer: (p) => { const o = S.offers[p.id]; return o && !placeProblem(c, p.position) && !((p.transfers ?? 0) >= 1 && team.players.filter((x) => x.sits).length >= SPRING.mostSitting) && !team.players.some((x) => x.name === p.name) ? { like: transferLike(c, p, o) } : null; },
    fill: (p) => (last || handsOff) && c.plan !== 'freshmen' && nextYearPlayers(c).length < USUAL && !placeProblem(c, p.position),
  };
  const before = S.out.joined.length, deal = new Map(Object.entries(S.offers).filter(([id]) => c.season.gone[id]).map(([id, o]) => [id, o]));
  // Money is checked as each player signs, so the first ones to say yes are paid in full.
  if (!R.staff) { const ask = mine.offer; mine.offer = (p) => { settleTransfers(c, before, deal); return ask(p); }; }
  springWeek(c.league, c.season, S.out, S.week, R.class, mine);
  settleTransfers(c, before, deal);
  for (const x of S.out.joined.slice(before)) if (S.offers[x.id] && x.to !== c.teamId) addNews(c, `${c.league.teams.find((t) => t.id === x.to).players.find((p) => p.id === x.id).name} transfers to ${c.league.teams.find((t) => t.id === x.to).school}`, { good: false });
  S.week++;
  if (!last) return;
  for (let i = 0; i < 2; i++) afterCommits(c, decideRecruits(c.league, R.class, SPRING_DAY, mySide(c, true), springPlaces(c.league, R.class)));
  finishSpring(c);
}
function settleTransfers(c, before, offers) {
  const S = c.spring;
  for (const x of S.out.joined.slice(before)) {
    if (x.to !== c.teamId || S.deals[x.id] !== undefined) continue;
    const p = roster(c).find((y) => y.id === x.id), o = offers.get(x.id); S.deals[x.id] = o ? roundMoney(transferNil(c, p, o) * nilPrice(p)) : null;
    rivalFight(c, x.from, RIVALRY.transfer);
    addNews(c, `${p.name} transfers in from ${c.league.teams.find((t) => t.id === x.from).school}`, { good: true });
  }
}
/** What you've agreed to pay newcomers next season. */
const newDeals = (c) => c.spring?.signed ?? [...(c.recruiting?.class ?? []).filter((r) => r.commit === c.teamId).map((r) => ({ id: r.id, deal: onBoard(c, r.id)?.deal ?? null, promise: onBoard(c, r.id)?.promise ?? null, plan: onBoard(c, r.id)?.plan ?? null })), ...Object.entries(c.spring?.deals ?? {}).map(([id, deal]) => ({ id, deal, promise: c.spring.offers?.[id]?.promise ?? null }))];

/* ---------- a new year ---------- */
/** July: next year's class is out on the travel ball circuit. */
function openSummer(c) { c.recruiting.next = makeClass(c.league, c.id, c.startYear + 2, 0, false); Object.assign(c.recruiting, { trips: 0, events: [], booked: [], watch: {}, board: {}, scout: {}, seen: {} }); }
/** A new season: schools start chasing this year's class. */
function openRecruiting(c) {
  const R = c.recruiting; R.pipes = Object.fromEntries(Object.entries(R.pipes ?? {}).map(([k, v]) => [k, Math.round(100 * v * PIPE.keeps) / 100]).filter((x) => x[1] >= 0.2)); R.class = startChase(c.league, R.next ?? makeClass(c.league, c.id, c.startYear + 1, 0, false), R.staff ? null : c.teamId); R.next = null;
}
/** Tells you about the new class and how many places you have. */
function welcomeClass(c) {
  const t = careerTeam(c), n = openSpots(c), by = Object.keys(GROWTH.positions).map((k) => [+k, GROWTH.positions[k] - nextYearPlayers(c).filter((p) => p.position === +k).length]).filter((x) => x[1] > 0);
  send(c, { kind: 'class', title: `Recruiting: ${n} ${n === 1 ? 'spot' : 'spots'} to fill`, places: n, by, class: c.startYear + 1, local: c.recruiting.class.filter((r) => r.home === t.place.state && r.watch).map((r) => ({ id: r.id, name: r.name, stars: r.stars, position: r.position })), state: t.place.state });
}
