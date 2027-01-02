"use strict";
/* The map, each year's national recruiting class, and how recruits pick a school. Every school follows these rules;
   what you do yourself is in js/recruiting.js.
   team.place = {state, x, y}   y in degrees north, x in degrees west
   player.home = a state's code
   recruit = a player (not on a team yet) plus
     day      when he decides, or SPRING_DAY for the weeks after the season
     after    the schools chasing him, as [team id, how close he is to them (0-100)]
     commit   the school he picked, or null
     watch    true for the favorites to be their state's Mr. Basketball; mr = the state's code once he's won it, and he keeps that
   A recruit's real ratings, and hidden.look (how the country's scouts see him), are never shown on a page:
   see recruitView() in js/recruiting.js for what you get to see. */
const STATES = {
  AL: ['Alabama', 32.8, 86.8, 5.1], AZ: ['Arizona', 33.4, 112, 7.4], AR: ['Arkansas', 34.8, 92.3, 3], CA: ['California', 35.6, 119.2, 39], CO: ['Colorado', 39.6, 104.9, 5.9],
  CT: ['Connecticut', 41.6, 72.7, 3.6], DE: ['Delaware', 39.4, 75.6, 1], FL: ['Florida', 28.2, 81.8, 22.6], GA: ['Georgia', 33.3, 83.9, 11], ID: ['Idaho', 43.6, 115.6, 2],
  IL: ['Illinois', 41.2, 88.5, 12.5], IN: ['Indiana', 39.9, 86.2, 6.9], IA: ['Iowa', 41.9, 93.2, 3.2], KS: ['Kansas', 38.4, 96.4, 2.9], KY: ['Kentucky', 37.9, 85, 4.5],
  LA: ['Louisiana', 30.5, 91.3, 4.6], ME: ['Maine', 44.3, 69.8, 1.4], MD: ['Maryland', 39.1, 76.8, 6.9], MA: ['Massachusetts', 42.2, 71.5, 7], MI: ['Michigan', 42.7, 84.2, 10],
  MN: ['Minnesota', 45, 93.7, 5.7], MS: ['Mississippi', 32.5, 89.7, 2.9], MO: ['Missouri', 38.5, 92, 6.2], MT: ['Montana', 46.5, 110.5, 1.1], NE: ['Nebraska', 41.1, 97, 2],
  NV: ['Nevada', 37.5, 116, 3.2], NH: ['New Hampshire', 43.2, 71.5, 1.4], NJ: ['New Jersey', 40.4, 74.4, 9.3], NM: ['New Mexico', 34.8, 106.5, 2.1], NY: ['New York', 41.6, 74.6, 19.6],
  NC: ['North Carolina', 35.6, 79.5, 10.8], ND: ['North Dakota', 47, 98.5, 0.8], OH: ['Ohio', 40.3, 82.8, 11.8], OK: ['Oklahoma', 35.6, 97, 4.1], OR: ['Oregon', 44.8, 122.5, 4.2],
  PA: ['Pennsylvania', 40.4, 76.8, 13], RI: ['Rhode Island', 41.7, 71.5, 1.1], SC: ['South Carolina', 34, 80.9, 5.4], SD: ['South Dakota', 44, 97.8, 0.9], TN: ['Tennessee', 35.8, 86.4, 7.1],
  TX: ['Texas', 31.2, 97, 30.5], UT: ['Utah', 40.6, 111.8, 3.4], VT: ['Vermont', 44.2, 72.7, 0.6], VA: ['Virginia', 37.5, 77.8, 8.7], WA: ['Washington', 47.3, 121.8, 7.8],
  WV: ['West Virginia', 38.7, 80.9, 1.8], WI: ['Wisconsin', 43.6, 88.9, 5.9], WY: ['Wyoming', 42.3, 106, 0.6],
};
/** Where each conference's schools are. The strongest few reach across the map. */
const CONFERENCE_STATES = {
  'continental': 'KY TN AL GA FL SC LA MS TX MO AR OK', 'heartland-twelve': 'KS IA TX OK AZ UT CO OH WV FL', 'great-rivers': 'IL IN OH MI WI MN IA NE PA NJ MD OR WA CA', 'seaboard': 'NC VA SC GA FL NY MA PA KY CA TX',
  'metropolitan': 'NY NJ CT PA RI OH IN IL WI NE', 'high-country': 'NV UT WY CO NM ID CA', 'lakes-and-plains': 'IL MO OH NY PA VA RI MA IA', 'pacific-crest': 'CA WA OR', 'gateway-south': 'TX TN FL LA NC AL KS OK',
  'prairie': 'IL IA IN MO KS', 'keystone': 'PA NJ NY DE MD', 'old-line': 'NC VA DE SC NY MA PA', 'blue-ridge': 'TN NC SC VA GA', 'sunbelt-ten': 'FL TX TN KY LA NM AL', 'foundry': 'OH MI IN NY IL', 'tidewater': 'VA NC SC GA WV AL',
  'golden-coast': 'CA', 'northwoods': 'ND SD MN NE MO CO', 'mesa': 'AZ UT TX CA NM WA', 'harbor': 'MA ME NH VT NY MD NJ CT', 'ivory-tower': 'MA CT RI NY NJ PA NH', 'peachtree': 'GA FL TN KY AL NC', 'copper-basin': 'MT ID UT AZ CO WA OR',
  'commonwealth': 'KY VA OH WI IN MI', 'liberty-trail': 'PA NY NJ MD VA MA', 'bayou': 'LA TX AR MS', 'hudson': 'NY CT NJ MA', 'magnolia': 'SC NC VA GA', 'granite-state': 'NH CT NY PA IL IN', 'lowcountry': 'TX LA SC FL', 'turnpike': 'MD DE NC SC VA FL', 'delta': 'MS AL LA AR TX GA FL',
};
const SPRING_DAY = 200;
const RECRUIT = {
  /** Recruits in a class. 900 have two stars or more; see GROWTH.stars. */
  size: 1170,
  /** First and last day a recruit decides during the season, and how many wait for the spring. */
  first: 14, last: 125, spring: 0.3,
  /** Schools chasing each recruit, how far below its usual standard each will go, and how much chance there is in who chases whom. */
  chase: 6, slack: 1, lateSlack: 6, chance: 2.5,
  /** A school makes room for a recruit with this many stars even when it has no place at his position. */
  makeRoom: 4,
  /** How far scouts' first look sits above what a recruit is today: half of an average career's growth. */
  ahead: 5.85,
  /** What draws him. Points per deviation of program level, which count for more the better he is (see stage), for each thing he weighs, for closeness, and luck. */
  level: 9, best: 9, title: 1.5, weigh: 3, cares: 2, second: 1, other: 0.45, bond: 7, loyalBond: 1.6, taste: 1.6, home: 3,
  /** How close rival schools get to him, with their recruiting coach's persuasion. */
  rivalBond: [50, 12], persuasion: 3,
  /** How much their push changes in a week, and how much of the difference from usual it gives back. */
  drift: 5, settles: 0.06,
  /** Most players one school carries at a position. */
  atPosition: 5,
};

/* ---------- the map ---------- */
const milesBetween = (a, b) => { const y = 69 * (a.y - b.y), x = 53 * (a.x - b.x); return Math.sqrt(x * x + y * y); };
const stateAt = (code) => ({ y: STATES[code][1], x: STATES[code][2] });
const milesHome = (p, team) => (p.home && team.place ? (p.home === team.place.state ? 0.4 : 1) * Math.max(40, milesBetween(stateAt(p.home), team.place)) : 500);
function pickState(rng, near = null) {
  const list = Object.entries(STATES).map(([k, [, y, x, people]]) => [k, people * (near ? 1 / (1 + milesBetween({ x, y }, near) / 260 * (milesBetween({ x, y }, near) / 260)) : 1)]);
  let roll = rng.next() * list.reduce((t, x) => t + x[1], 0);
  for (const [k, w] of list) { roll -= w; if (roll < 0) return k; }
  return 'TX';
}
/** Puts every school on the map, and gives players who have none a home state, mostly not far from school. */
function addPlaces(league) {
  for (const team of league.teams) {
    const rng = new Rng(`place|${league.seed}|${team.id}`), codes = (CONFERENCE_STATES[team.conferenceId] ?? 'TX OH GA').split(' ').filter((k) => STATES[k]), state = rng.pick(codes), at = stateAt(state);
    team.place = { state, y: Math.round(100 * (at.y + rng.range(-1, 1))) / 100, x: Math.round(100 * (at.x + rng.range(-1.2, 1.2))) / 100 };
    for (const p of team.players) addHome(league.seed, p, team);
  }
  return league;
}
function addHome(seed, p, team) { const rng = new Rng(`home|${seed}|${p.id}`); p.home ??= pickState(rng, rng.chance(0.8) ? team.place : null); }

/* ---------- a class ---------- */
/** Next year's freshmen from the whole country: as good, taken together, as what the country's programs usually sign. */
function makeClass(league, seed, year, from = 0, chase = true) {
  const rng = new Rng(`class|${league.seed}|${seed}|${year}`), order = rng.shuffle(league.teams.map((t) => t.level)), spots = Object.entries(GROWTH.positions).flatMap(([pos, n]) => Array(n).fill(+pos)), used = new Set(), list = [];
  for (let i = 0; i < RECRUIT.size; i++) {
    let name; do name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`; while (used.has(name)); used.add(name);
    const p = newPlayer(league, `r${year}-${i}`, name, spots[i % spots.length], order[i % order.length] + GROWTH.freshman + rng.normal(0, GROWTH.freshmanSpread), 1);
    p.home = pickState(rng);
    p.second = rng.pick(Object.keys(CARES).filter((k) => k !== p.cares));
    list.push(Object.assign(p, { day: rng.chance(RECRUIT.spring) ? SPRING_DAY : rng.int(Math.max(from + 7, RECRUIT.first), Math.max(from + 14, RECRUIT.last)), after: [], commit: null }));
  }
  rateClass(new Rng(`stars|${league.seed}|${seed}|${year}`), list, undefined, true);
  planAhead(league.seed, list);
  watchList(list); addStories(league, list, `${seed}|${year}`);
  return chase ? startChase(league, list) : list;
}
/** Schools pick who they're going after. */
function startChase(league, list, mine = null) {
  const places = openPlaces(league, list, mine);
  // The most wanted are chased first, so the big programs' places aren't counted twice too often.
  for (const r of [...list].sort((a, b) => b.hidden.look - a.hidden.look)) r.after = chasers(league, r, places, new Rng(`chase|${league.seed}|${r.id}`), mine);
  return list;
}
/** Freshman rating this program usually signs, on the 1-99 scale. */
const usualFreshman = (team) => 50 + 10 * (team.level + GROWTH.freshman);
/** Places each school will have by position, as far as anyone knows: players in their last year, less the recruits already signed. */
function openPlaces(league, list, without = null) {
  const places = new Map(league.teams.map((t) => [t.id, { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }]));
  for (const t of league.teams) { if (t.id === without) continue; const n = places.get(t.id); for (const p of t.players) if (lastYear(p)) n[p.position]++; n.all = Object.keys(GROWTH.positions).filter((k) => n[k] >= GROWTH.positions[k]).map(Number); }
  for (const r of list) if (r.commit && places.has(r.commit)) places.get(r.commit)[r.position]--;
  return places;
}
const hasPlace = (places, id, r) => places.get(id).left !== 0 && places.get(id)[r.position] > (r.stars >= RECRUIT.makeRoom && r.day < SPRING_DAY && !places.get(id).all?.includes(r.position) ? -1 : 0);
const lastYear = (p) => p.year >= 4 && !(p.sits && !p.redshirted);
/** The schools that go after a recruit: those that want him and have a place, leaning to the ones he'd like. */
function chasers(league, r, places, rng, skip = null, late = false) {
  const R = RECRUIT, worth = r.hidden.look - R.ahead, pull = stage(r), list = [];
  for (const t of league.teams) {
    const luck = rng.normal(0, R.chance);
    if (t.id === skip || !hasPlace(places, t.id, r) || worth < usualFreshman(t) - (late ? R.lateSlack : R.slack)) continue;
    list.push([t, pull * t.level + R.home * closeness(r, t) + luck]);
  }
  return list.sort((a, b) => b[1] - a[1]).slice(0, R.chase).map(([t]) => [t.id, Math.round(clamp(rng.normal(...R.rivalBond) + R.persuasion * dev(t.staff.recruiting.ratings.persuasion), 10, 95))]);
}

/* ---------- what a school looks like to a recruit ---------- */
const closeness = (p, t) => 1 / (1 + milesHome(p, t) / 450);
/** Who's still there next season, as far as he can see: everyone with time left and the recruits already signed. */
function nextRoster(t, list = []) { return [...t.players.filter((p) => !lastYear(p) && !(p.oneAndDone && p.year === 1)), ...list.filter((r) => r.commit === t.id)]; }
/**
 * Roles you can pitch: how he sees his minutes and his part in the offense (0-1), minutes a game for a transfer, and what
 * you're held to. Pitching a small role to someone who'd get more on his own puts him off.
 */
const ROLES = {
  reserve: { name: 'Key reserve', minutes: 0.46, role: 0.45, mins: 15, target: 12 },
  starter: { name: 'Starter', minutes: 0.8, role: 0.6, mins: 26, target: 22 },
  star: { name: 'Go-to scorer', minutes: 0.85, role: 0.88, mins: 28, target: 24 },
};
/** The role behind a promise. Saves from the first day of recruiting had two other names for them. */
const roleId = (x) => ({ minutes: 'starter', role: 'star' })[x] ?? (ROLES[x] ? x : null);
/**
 * How a school suits a recruit or transfer. Each part runs from 0 to 1 with 0.5 as ordinary. `offer` is {nil: his money as
 * a share of what he's worth, promise: the role you've pitched, see ROLES, or null}.
 */
function fitParts(p, t, mates, offer = {}) {
  const better = mates.filter((x) => x.overall > p.overall), ahead = better.filter((x) => x.position === p.position), star = [...better].sort((a, b) => b.overall * 2 + b.ratings.usage - a.overall * 2 - a.ratings.usage)[0] ?? null;
  const minutes = ((PEOPLE.expected[better.length] ?? 1) + [28, 17, 8, 3][Math.min(3, ahead.length)]) / 2, d = t.staff.development.ratings, pitched = ROLES[roleId(offer.promise)];
  return {
    minutes: pitched ? pitched.minutes : minutes / 30,
    role: pitched ? (pitched === ROLES.star ? pitched.role : Math.max(pitched.role, [0.8, 0.7, 0.62][better.length] ?? 0)) : [1, 0.8, 0.62, 0.5, 0.4, 0.3][better.length] ?? 0.2,
    title: clamp(0.5 + winningAt(p, t) / 2.5, 0, 1),
    growth: clamp((d.skillTeaching + d.youngPlayers + (t.facilities.practice ?? 50)) / 300, 0, 1),
    money: clamp(0.5 + 0.9 * ((offer.nil ?? 1) - 1), 0, 1.2),
    home: clamp(closeness(p, t) * 1.15, 0, 1),
    loyal: 0.5,
    academics: 0.5 + 0.5 * academicPull(t),
    ahead: ahead.sort((a, b) => b.overall - a.overall)[0] ?? null, star,
  };
}
/** How much a program's standing matters to him: the most wanted want the biggest stage. */
const stage = (r) => RECRUIT.level * clamp(1 + (r.hidden.look - RECRUIT.ahead - 42) / RECRUIT.best, 0.7, 2.5);
/**
 * Awards won at a school, as team.honors: what each is worth, how much carries over a year, the most it can reach, and what a
 * point means to a recruit or transfer. It means more to those who want to get better or to win. Same rules for every school.
 */
const HONORS = { points: { player: 1, freshman: 0.6, defender: 0.6, sixth: 0.3, improved: 0.5, mop: 0.6, coach: 0.6, team: 0.5, second: 0.35, third: 0.25, conf: 0.3 }, keeps: 0.5, most: 2.5, worth: 0.5, keen: 1.5 };
const honorsPull = (p, t) => HONORS.worth * (t.honors ?? 0) * (p.cares === 'growth' || p.cares === 'title' ? HONORS.keen : 1);
/** How much a recruit likes a school. Differences of a point or two are close calls. */
function appeal(r, t, parts, bond) {
  const R = RECRUIT; let score = stage(r) * (t.level + (r.cares === 'title' ? (R.title - 1) * winningAt(r, t) : 0)) + R.bond * (bond - 50) / 50 * (r.cares === 'loyal' ? R.loyalBond : 1);
  for (const k of Object.keys(CARES)) score += R.weigh * (k === r.cares ? R.cares : k === r.second ? R.second : R.other) * (parts[k] - 0.5);
  return score + honorsPull(r, t) + storyPull(r, t, parts, bond);
}
const taste = (r, teamId) => new Rng(`taste|${r.id}|${teamId}`).normal(0, RECRUIT.taste);
/** What a rival pays him, as a share of what he's worth. */
const rivalNil = (r, teamId) => clamp(new Rng(`nil|${r.id}|${teamId}`).normal(1, 0.15), 0.6, 1.5);
const rivalScore = (r, t, bond, list) => appeal(r, t, fitParts(r, t, nextRoster(t, list), { nil: rivalNil(r, t.id) }), bond);

/** A week of other schools' recruiting: some push harder and some lose interest. */
function rivalWeek(league, list, week, mine = null) {
  const rng = new Rng(`push|${league.seed}|${list[0]?.id}|${week}`), R = RECRUIT;
  for (const r of list) if (!r.commit) for (const x of r.after) if (x[0] !== mine) {
    const style = rivalCoach(league, x[0]).style, late = style === 'closer' && r.day - week <= 14 ? LATE_PUSH : 0;
    x[1] = Math.round(clamp(x[1] + R.settles * (COACH_STYLES[style].target(r) - x[1]) + late + rng.normal(0, R.drift), 5, 98));
  }
}
/* ---------- decisions ---------- */
/**
 * Everyone due to decide on `day` picks a school. `mine` is your own program, unless the staff recruits for you:
 * {teamId, offer: recruit -> {score} or null}. Returns the recruits who committed.
 */
function decideRecruits(league, list, day, mine = null, places = openPlaces(league, list, mine?.teamId)) {
  const teams = new Map(league.teams.map((t) => [t.id, t])), out = [];
  for (const r of list) {
    if (r.commit || r.day !== day) continue;
    const open = r.after.filter(([id]) => id !== mine?.teamId && hasPlace(places, id, r)), yours = mine?.offer(r);
    let best = yours ? mine.teamId : null, top = yours ? yours.score + taste(r, mine.teamId) : -Infinity;
    for (const [id, bond] of open) { const s = rivalScore(r, teams.get(id), bond, list) + taste(r, id); if (s > top) { top = s; best = id; } }
    if (!best) {  // everyone after him has filled up: others come in, and he takes more time
      r.after = chasers(league, r, places, new Rng(`chase|${league.seed}|${r.id}|${day}`), mine?.teamId, day >= SPRING_DAY); r.day = day >= SPRING_DAY ? day : day + 10 > RECRUIT.last || !r.after.length ? SPRING_DAY : day + 10;
      // Your staff can go after him too, but it has to beat the others.
      const staff = mine?.fill?.(r) ? [[mine.teamId, RECRUIT.rivalBond[0]]] : [];
      if (day < SPRING_DAY || !(r.after.length + staff.length)) continue;
      for (const [id, bond] of [...r.after, ...staff]) { const s = rivalScore(r, teams.get(id), bond, list) + taste(r, id); if (s > top) { top = s; best = id; } }
    }
    r.commit = best; if (best !== mine?.teamId) { const n = places.get(best); n[r.position]--; if (n.left !== undefined) n.left--; }
    tellTwin(list, r); out.push(r);
  }
  return out;
}
/** A recruit becomes a player: what only mattered while he was being recruited goes. */
function enroll(r) { for (const k of ['day', 'after', 'commit', 'second', 'watch', 'story', 'ear', 'twin', 'twinAt', 'legacy', 'left', 'popped']) delete r[k]; delete r.hidden.look; return r; }

/* ---------- Mr. Basketball ---------- */
/** Early March, when each state names its Mr. Basketball. */
const MR_DAY = 118;
const inState = (list) => { const by = new Map(); for (const r of list) by.set(r.home, [...(by.get(r.home) ?? []), r]); return by; };
/** The favorites in each state: the three the country's scouts like best. */
function watchList(list) { for (const l of inState(list).values()) for (const r of l.sort((a, b) => b.hidden.look - a.hidden.look).slice(0, 3)) r.watch = true; }
/** Names the winners: [recruit]. His senior season counts as well as his name. */
function nameMr(list, seed) {
  const out = [];
  for (const [state, l] of inState(list)) {
    const rng = new Rng(`mr|${seed}|${state}`), score = new Map(l.map((r) => [r, r.hidden.look + 0.5 * r.overall + rng.normal(0, 3)])), r = l.sort((a, b) => score.get(b) - score.get(a))[0];
    r.mr = state; out.push(r);
  }
  return out;
}

/* ---------- travel ball ---------- */
/** Tournaments where scouts go. `stars` is who mostly plays there, `size` how many, and `near` how much they draw from close by. */
const EVENT_LEVELS = {
  elite: { name: 'Elite', who: 'The country’s best: mostly four- and five-stars', stars: { 5: 1, 4: 0.75, 3: 0.03, 2: 0, 1: 0 }, size: 60, near: 0, cost: 12_000 },
  national: { name: 'National', who: 'Mostly three- and four-stars from all over', stars: { 5: 0.15, 4: 0.5, 3: 0.35, 2: 0.05, 1: 0.02 }, size: 80, near: 0.35, cost: 8_000 },
  regional: { name: 'Regional', who: 'Two- and three-stars, mostly from nearby', stars: { 5: 0, 4: 0.06, 3: 0.45, 2: 0.45, 1: 0.1 }, size: 80, near: 1, cost: 4_000 },
  open: { name: 'Open', who: 'Players few people watch: one- and two-stars from nearby', stars: { 5: 0, 4: 0, 3: 0.08, 2: 0.55, 1: 0.7 }, size: 80, near: 1, cost: 2_000 },
};
const EVENT_NAMES = [['Lakefront', 'Iron City', 'Gold Rush', 'Red Clay', 'Big Sky', 'Harbor Lights', 'Crossroads', 'River Bend', 'Desert Heat', 'Steel Rim', 'Pine Tree', 'Peach State', 'High Plains', 'Gulf Breeze', 'Liberty', 'Summit', 'Cornerstone', 'Backyard', 'Midnight', 'First Light'], ['Classic', 'Showcase', 'Invitational', 'Jam', 'Shootout', 'Festival', 'Summer League', 'Challenge']];
/** One year's tournaments: most in July, between seasons (day null), and a few showcases during the season. */
function travelEvents(seed, year) {
  const rng = new Rng(`events|${seed}|${year}`), first = rng.shuffle([...EVENT_NAMES[0]]), big = ['FL', 'TX', 'CA', 'GA', 'IL', 'NC', 'PA', 'NV', 'AZ', 'IN'], all = ['OH', 'MI', 'NY', 'VA', 'TN', 'MO', 'MN', 'CO', 'WA', 'LA', 'AL', 'KY', 'MA', 'NJ', 'OK', 'SC', 'WI', 'MD', 'KS', 'UT', 'IA', 'MS', ...big];
  const plan = [['elite', null], ['elite', null], ['national', null], ['national', null], ['national', null], ['regional', null], ['regional', null], ['regional', null], ['regional', null], ['open', null], ['open', null], ['open', null], ['national', 24], ['elite', 50], ['regional', 50], ['open', 52], ['regional', 75], ['national', 78], ['open', 95], ['regional', 97]];
  const homes = { big: rng.shuffle([...big]), all: rng.shuffle([...new Set(all)]) };
  return plan.map(([level, day], i) => { const last = EVENT_NAMES[1].filter((x) => day === null || x !== 'Summer League'); return { id: `e${year}-${i}`, name: `${first[i % first.length]} ${rng.pick(last)}`, level, day, state: level === 'elite' || level === 'national' ? homes.big[i % homes.big.length] : homes.all[i % homes.all.length] }; });
}
/** Who plays at a tournament. */
function eventField(e, list) {
  const L = EVENT_LEVELS[e.level], at = stateAt(e.state);
  return list.map((r) => [r, L.stars[r.stars] * (L.near ? (1 - L.near) + L.near * 3 / (1 + milesBetween(stateAt(r.home), at) / 250 * (milesBetween(stateAt(r.home), at) / 250)) : 1) * (0.35 + new Rng(`field|${e.id}|${r.id}`).next())]).filter((x) => x[1] > 0.02).sort((a, b) => b[1] - a[1]).slice(0, L.size).map((x) => x[0]);
}
