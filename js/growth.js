"use strict";
/* Player growth, graduation and new classes: everything that happens to rosters between seasons.
   Hidden, and never shown on a page (only estimates are, from potentialView):
     p.hidden.potential  the overall he's on course for by the end of college
     p.hidden.pace       'quick', 'normal' or 'late': when most of his growth comes
   Shown: p.stars (1-5, how he was rated out of high school) and p.past (his overall in earlier years).
   team.level is the program's standing, in deviations: how good the players it attracts are. Pages show it as a
   1-99 reputation. team.homeLevel is what it drifts back to, and that moves too, only slower. */
const GROWTH = {
  /** Share of players, and of their growth, by pace: the summers after the first, second and third years. */
  paces: {
    quick: { chance: 0.25, shares: [0.6, 0.27, 0.13] },
    normal: { chance: 0.5, shares: [0.37, 0.34, 0.29] },
    late: { chance: 0.25, shares: [0.12, 0.28, 0.6] },
  },
  /** Overall gained over a whole college career. A few are finished products, and a few go far past it. */
  career: 11.7, careerSpread: 4.2, finished: 0.1, leap: 0.06, leapSize: 9,
  /** Potential above this line counts for less. */
  topLine: 62, aboveLine: 0.5,
  /** How far one summer strays from plan. In some summers a player stands still, and in a few he goes backwards. */
  summer: 1.4, still: 0.12, slip: 0.08, slipSize: [1, 4],
  /** Most growth comes in the offseason. Twice a season, after these days, players also gain this share of a year's worth. */
  checks: [50, 100], inSeason: 0.13, inSeasonSpread: 0.6,
  /** Extra growth per deviation from the development coach's teaching, his work with freshmen and sophomores, and the practice facility. */
  teaching: 0.05, young: 0.04, practice: 0.04,
  /** Growth for someone who never played, and what a full 40 minutes a game adds. */
  benchRate: 0.84, minutes: 0.5,
  /** New players against the program's level, in deviations, and how much they vary. */
  freshman: -1.07, freshmanSpread: 0.5,
  /** How much better than freshmen players moving up from smaller colleges are, by year of school. */
  movingUp: { 2: 0.3, 3: 0.65 },
  /** How loosely stars follow real potential. */
  starNoise: 6,
  /** Recruits of each star rating a year; everyone else has one. Set by the project owner. */
  stars: [[5, 25], [4, 75], [3, 400], [2, 400]],
  /**
   * A program's level follows its results, and drifts back to what it's known for. That changes as well, slowly:
   * win for long enough and it becomes the new normal. Making the national tournament, each win in it and a title
   * count on top of the season's strength.
   */
  /** `shownShare` is how much of a season's strength counts: enough that big names don't fade by themselves. */
  levelShare: 0.6, shownShare: 0.7, levelResults: 0.15, levelHome: 0.1, homeFollows: 0.2,
  /** A name is easier to keep than to earn: how much of a disappointing season counts. */
  badYears: 0.65,
  /** A strong conference props up a member that has slipped below the rest of it: share of the gap made up each year. */
  conference: 0.02,
  invited: 0.1, tournamentWin: 0.08, title: 0.15,
  /** Reputation points for one deviation of level. */
  reputation: 40,
  /** A redshirt year: how much of a normal summer's growth a player gets, and how often other schools redshirt someone who never played. */
  redshirt: 0.75, rivalsRedshirt: 0.35, mostRedshirts: 3, medicalGames: 9,
  positions: { 1: 3, 2: 3, 3: 2, 4: 3, 5: 2 },
  /** Most players on a team. Schools usually carry the 13 above and go past that only for somebody special. Set by the project owner. */
  mostPlayers: 15,
  /** Ratings that change with age, per year: body and mind. Strength and athleticism also follow the strength coach. */
  yearly: { strength: 3, athleticism: 0.6, speed: 0, stamina: 1, iq: 1.5, versatility: 0.5, leadership: 4 },
  strengthCoach: 0.8, weightRoom: 0.5,
  /** Working on one thing: points added there (the rest gives way), and how much slower body work makes the skills. */
  focus: 3.5, bodyFocus: 2.5, bodyCost: 0.8,
  /** Scouts: error in overall points for an average evaluator looking at a freshman, and how it narrows by year. */
  scoutError: 6.5, scoutSkill: 0.25, byYear: [1, 0.75, 0.5, 0], rivals: 1.4,
};
const FOCUS = {
  balanced: { name: 'Everything', keys: [] },
  shooting: { name: 'Shooting', keys: ['three', 'mid', 'ft'] },
  inside: { name: 'Inside game', keys: ['rim', 'drawFoul', 'offReb'] },
  ball: { name: 'Ball skills', keys: ['handle', 'pass'] },
  defense: { name: 'Defense', keys: ['perimeterD', 'interiorD', 'steal'] },
  body: { name: 'Body', keys: ['strength', 'athleticism', 'speed', 'stamina'] },
};
function rollPace(rng) {
  let roll = rng.next();
  for (const [id, p] of Object.entries(GROWTH.paces)) { roll -= p.chance; if (roll < 0) return id; }
  return 'normal';
}
function rollCareer(rng) {
  const G = GROWTH, kind = rng.next(), usual = Math.max(0, rng.normal(G.career, G.careerSpread));
  return kind < G.finished ? usual * 0.15 : kind < G.finished + G.leap ? usual + G.leapSize : usual;
}
/** Share of a career's growth still ahead for someone in this year of school. */
const growthLeft = (pace, year) => GROWTH.paces[pace].shares.slice(year - 1).reduce((a, b) => a + b, 0);
/** Gives a player his potential and pace. `scale` shrinks it for rosters made before players grew. */
function addPotential(rng, p, scale = 1) {
  const pace = rollPace(rng), ahead = rollCareer(rng) * growthLeft(pace, p.year) * scale;
  // The very top is harder to reach.
  const end = p.overall + ahead, line = GROWTH.topLine;
  p.hidden = { ...p.hidden, pace, potential: clamp(Math.round(end > line ? Math.max(p.overall, line + (end - line) * GROWTH.aboveLine) : end), 1, 99) };
}
/** Hands out stars to one class: by what scouts think of them, which is only loosely the truth. `keep` remembers it in hidden.look. */
function rateClass(rng, players, arrived = (p) => p.overall, keep = false) {
  const look = new Map(players.map((p) => [p, 0.5 * arrived(p) + 0.5 * p.hidden.potential + rng.normal(0, GROWTH.starNoise)]));
  const order = [...players].sort((a, b) => look.get(b) - look.get(a));
  if (keep) for (const p of players) p.hidden.look = Math.round(10 * look.get(p)) / 10;
  let i = 0;
  for (const [stars, n] of GROWTH.stars) for (const end = i + n; i < end && i < order.length; i++) order[i].stars = stars;
  for (; i < order.length; i++) order[i].stars = 1;
}
/** Part of any roster's strength is luck that new classes won't repeat, so a program's level is less extreme than its team. */
const levelOf = (team) => GROWTH.levelShare * (rosterStrength(team) - 50) / 10;
const reputation = (team) => clamp(Math.round(50 + GROWTH.reputation * team.level), 1, 99);
/** What a national tournament run adds to a team's results, less what the average team gets. */
function tournamentCredit(cup) {
  const G = GROWTH, credit = new Map(cup.field.map((e) => [e.teamId, G.invited]));
  for (const g of cup.games) credit.set(g.winner, credit.get(g.winner) + G.tournamentWin);
  credit.set(cup.champion, credit.get(cup.champion) + G.title);
  return credit;
}
/** Moves every program's level after a season. `net` is team id -> points per 100 possessions better than average. */
function moveLevels(league, net, cup) {
  const G = GROWTH, credit = cup?.champion ? tournamentCredit(cup) : new Map(), usual = [...credit.values()].reduce((a, b) => a + b, 0) / league.teams.length;
  const mean = () => league.teams.reduce((t, x) => t + x.level, 0) / league.teams.length, before = mean();
  const peers = new Map(league.conferences.map((c) => [c.id, 0]));
  for (const t of league.teams) peers.set(t.conferenceId, peers.get(t.conferenceId) + t.level / league.conferences.find((c) => c.id === t.conferenceId).teamIds.length);
  for (const team of league.teams) {
    const shown = G.shownShare * (net.get(team.id) ?? 0) / LEAGUE_TUNING.pointsPerDeviation + (credit.get(team.id) ?? 0) - usual;
    team.level += G.levelResults * (shown < team.level ? G.badYears : 1) * (shown - team.level) + G.levelHome * (team.homeLevel - team.level);
    team.level += G.conference * Math.max(0, peers.get(team.conferenceId) - team.level);
    team.homeLevel += G.homeFollows * (team.level - team.homeLevel);
  }
  // Reputation is against everyone else, so it can't rise for the whole country.
  const up = mean() - before;
  for (const team of league.teams) { team.level -= up; team.homeLevel -= up; }
}
/** Years for a new league's players: older ones are usually better. */
function orderYears(rng, players) {
  const years = rng.shuffle([1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3, 4, rng.int(1, 4)]).sort((a, b) => a - b);
  players.map((p) => [p, p.overall + rng.normal(0, 9)]).sort((a, b) => a[1] - b[1]).forEach(([p], i) => { p.year = years[i]; });
}
/** Everything a league needs for its players to grow. `settled` is false for rosters made before years meant anything. */
function addGrowth(league, settled = true) {
  for (const team of league.teams) {
    team.level = team.homeLevel = levelOf(team);
    for (const p of team.players) { addPotential(new Rng(`growth|${league.seed}|${p.id}`), p, settled ? 1 : 0.55); p.past = []; }
  }
  for (const year of [1, 2, 3, 4])
    rateClass(new Rng(`stars|${league.seed}|${year}`), league.teams.flatMap((t) => t.players.filter((p) => p.year === year)), (p) => p.overall - GROWTH.career * (1 - growthLeft(p.hidden.pace, p.year)));
  planAhead(league.seed, league.teams.flatMap((t) => t.players.filter((p) => p.year === 1)));
  return league;
}
/** One summer of growth. Changes the player and returns his biggest rating changes. A redshirt keeps his year of school. */
function growPlayer(rng, p, { rate, focus = 'balanced', strengthCoach = null, weight = 50, redshirt = false }) {
  const ratings = { ...p.ratings };
  const G = GROWTH, left = growthLeft(p.hidden.pace, p.year), before = p.overall, body = focus === 'body';
  const due = left > 0 ? (p.hidden.potential - before) * Math.min(1.1, rate * G.paces[p.hidden.pace].shares[p.year - 1] / left) : 0;
  const fate = rng.next(), usual = due * (body ? G.bodyCost : 1) + rng.normal(0, G.summer);
  const change = fate < G.slip ? -rng.int(...G.slipSize) : fate < G.slip + G.still ? Math.min(0, rng.normal(0, 0.7)) : usual;
  const target = clamp(Math.round(before + change), 1, 99);
  p.past = [...(p.past ?? []), before];
  for (const k of SKILLS) if (k !== 'threeTendency') p.ratings[k] += (target - before) * TALENT_LOAD[k] + rng.normal(0, 1.5) + (!body && FOCUS[focus].keys.includes(k) ? G.focus : 0);
  // Bring the skills that make up his overall to where the summer left him.
  const off = () => target - 50 - 10 * SKILLS.reduce((s, k) => s + (OVERALL_WEIGHT[k] ?? 0) * ((p.ratings[k] - 50) / 10 - SHAPE[k][p.position - 1]), 0) / SKILLS.reduce((s, k) => s + (OVERALL_WEIGHT[k] ?? 0), 0);
  const gap = off();
  for (const k of SKILLS) { if (OVERALL_WEIGHT[k]) p.ratings[k] += gap; p.ratings[k] = clamp(Math.round(p.ratings[k]), 1, 99); }
  for (const [k, n] of Object.entries(G.yearly)) {
    const coach = k === 'strength' ? strengthCoach?.strength : k === 'athleticism' || k === 'speed' ? strengthCoach?.athleticism : k === 'stamina' ? strengthCoach?.conditioning : 50;
    const more = (coach === undefined ? 0 : G.strengthCoach * dev(coach)) + (k === 'strength' ? G.weightRoom * dev(weight) : 0) + (body && FOCUS.body.keys.includes(k) ? G.bodyFocus : 0);
    p.ratings[k] = clamp(Math.round(p.ratings[k] + n + more + rng.normal(0, 0.8)), 1, 99);
  }
  p.overall = overallOf(p.ratings, p.position);
  p.summer = p.overall - before;
  p.gain = 0;
  if (redshirt) p.redshirted = true;
  else p.year++;
  return keyChanges(ratings, p.ratings);
}
/** The ratings that changed most, biggest first: [[key, before, after]]. */
const keyChanges = (was, now) => Object.keys(now).filter((k) => k !== 'usage' && k !== 'threeTendency' && Math.abs(now[k] - was[k]) >= 3)
  .sort((a, b) => Math.abs(now[b] - was[b]) - Math.abs(now[a] - was[a])).slice(0, 4).map((k) => [k, was[k], now[k]]);
/**
 * A little growth during the season, for everyone at once. Each player's skills all move by the same whole number,
 * kept in state.growth, so a game from before it can still be shown as it was played (see playersAt).
 */
function seasonGrowth(league, state, practicing = {}) {
  const G = GROWTH, day = state.day - 1, changes = {}, spots = {};
  for (const team of league.teams) {
    const rng = new Rng(`practice|${state.seed}|${team.id}|${day}|growth`), r = state.records[team.id], games = Math.max(1, r.wins + r.losses);
    for (const p of team.players) {
      const learned = learnSpots(p, { hours: hoursAt(state, p), practicing: practicing[p.id] ?? null, teaching: team.staff.development.ratings.positionTraining }); if (Object.keys(learned).length) spots[p.id] = learned;
      const left = growthLeft(p.hidden.pace, p.year), share = Math.min(1, (state.stats[p.id]?.sec ?? 0) / (games * 2400));
      const due = left > 0 ? (p.hidden.potential - p.overall) * growthRate(team, p, share) * G.paces[p.hidden.pace].shares[p.year - 1] / left * G.inSeason : 0;
      const d = Math.floor(due + rng.normal(0, G.inSeasonSpread) + rng.next());
      if (!d || SKILLS.some((k) => p.ratings[k] + d < 1 || p.ratings[k] + d > 99)) continue;
      changes[p.id] = d;
      shiftPlayer(p, d);
      p.gain = (p.gain ?? 0) + d;
    }
  }
  (state.growth ??= []).push({ day, changes, spots });
  return changes;
}
/** Hours he's played away from his position since the last check. */
function hoursAt(state, p) { const x = state.stats[p.id]; if (!x?.at) return {}; const out = Object.fromEntries(Object.entries(x.at).map(([k, sec]) => [k, (sec - (x.atSeen?.[k] ?? 0)) / 3600])); x.atSeen = { ...x.at }; return out; }
function shiftPlayer(p, d) {
  for (const k of SKILLS) if (k !== 'threeTendency') p.ratings[k] += d;
  p.overall = overallOf(p.ratings, p.position);
}
/** A team as it was on a day this season, before any growth since. `everyone` finds players who have moved on since. */
function teamAt(team, state, day, everyone = null) {
  // The staff as it was that day: the first one remembered after it.
  const then = (state.staffWas ?? []).find((x) => x.team === team.id && x.day > day); if (then) team = { ...team, staff: then.staff };
  if (state.rosters && everyone) team = { ...team, players: state.rosters[team.id].map(everyone) };
  const since = (state.growth ?? []).filter((g) => g.day >= day);
  if (!since.length) return team;
  return { ...team, players: team.players.map((p) => {
    const d = since.reduce((t, g) => t + (g.changes[p.id] ?? 0), 0), learned = since.filter((g) => g.spots?.[p.id]);
    if (!d && !learned.length) return p;
    const q = { ...p, ratings: { ...p.ratings } };
    if (learned.length) { q.spots = { ...p.spots }; for (const g of learned) for (const k in g.spots[p.id]) q.spots[k] -= g.spots[p.id][k]; }
    if (d) shiftPlayer(q, -d);
    return q;
  }) };
}
/** How fast a player learns at this school. `share` is the part of his team's minutes he played. */
function growthRate(team, p, share) {
  const G = GROWTH, d = team.staff.development.ratings;
  return (G.benchRate + G.minutes * share) * (1 + G.teaching * dev(d.skillTeaching) + (p.year <= 2 ? G.young * dev(d.youngPlayers) : 0) + G.practice * dev(team.facilities.practice ?? 50));
}
/** A new player: a freshman, or with `grade` 2 or 3 someone moving up from a smaller college. */
function makeFreshman(league, team, year, n, position, used, grade = 1) {
  const id = `${team.id}-${year}-${n}`, rng = new Rng(`freshman|${league.seed}|${id}`);
  let name;
  do name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`; while (used.has(name));
  used.add(name);
  const p = newPlayer(league, id, name, position, team.level + GROWTH.freshman + (GROWTH.movingUp[grade] ?? 0) + rng.normal(0, GROWTH.freshmanSpread), grade, rng);
  addHome(league.seed, p, team);
  if (grade > 1) Object.assign(p, { stars: 1, movedUp: true });
  return p;
}
/** A player of a given quality, in deviations, with everything he needs but a team and a home. */
function newPlayer(league, id, name, position, quality, grade, rng = new Rng(`recruit|${league.seed}|${id}`)) {
  const p = makePlayer(rng, id, name, position, quality, grade);
  shapePlayer(new Rng(`archetype|${league.seed}|${id}`), p);
  p.ratings.durability = toRating(rng.normal());
  addSkillsTo(league.seed, p);
  addLeadershipTo(league.seed, p);
  addClutchTo(league.seed, p);
  addCaresTo(league.seed, p);
  addGrades(league.seed, p);
  addPotential(new Rng(`growth|${league.seed}|${id}`), p);
  p.past = [];
  return p;
}
/** How much better a scorer each player is than his team's rotation, in deviations of usage. */
function usageOf(players) {
  const score = (p) => (p.ratings.rim + p.ratings.mid * 0.6 + p.ratings.three + p.ratings.handle * 0.4) / 30;
  const top = [...players].sort((a, b) => b.overall - a.overall).slice(0, 9), avg = top.reduce((s, p) => s + score(p), 0) / top.length;
  return new Map(players.map((p) => [p, 8 * (score(p) - avg)]));
}
/**
 * Turns one season's rosters into the next one's. `year` is the season about to start. `focus(team, player)` is what
 * he worked on. `portal` says the spring has been played (see js/portal.js), so some spots go to older players. `recruits` is the recruiting class (js/recruits.js); places it leaves open are filled by players nobody was chasing. `redshirts` is {team, ids}: who sat out at one school; the others decide for themselves.
 * Returns {reputation, left, grew, arrived} by team id: reputation before and after, seniors gone, [id, before, after, key changes], and new players' ids.
 */
function summerRosters(league, season, year, focus = () => 'balanced', results = null, redshirts = null, portal = false, recruits = null) {
  const report = {}, freshmen = [], known = new Map(league.teams.map((t) => [t.id, reputation(t)]));
  if (results) moveLevels(league, results, season.cups?.national);
  const signed = new Map(); for (const r of recruits ?? []) if (r.commit) signed.set(r.commit, [...(signed.get(r.commit) ?? []), r]);
  for (const team of league.teams) {
    const rng = new Rng(`summer|${season.seed}|${team.id}`), r = season.records[team.id], games = Math.max(1, r.wins + r.losses);
    const quirk = usageOf(team.players);
    for (const [p, u] of quirk) quirk.set(p, p.ratings.usage - u);
    const sat = new Set(redshirts?.team === team.id ? redshirts.ids : []);
    if (redshirts?.team !== team.id) for (const p of team.players) if (p.year <= 2 && !p.redshirted && !season.stats[p.id]?.sec && rng.chance(GROWTH.rivalsRedshirt)) sat.add(p.id);
    for (const p of team.players) { if (p.satOut && !p.redshirted) sat.add(p.id); delete p.satOut; }
    const goes = (p) => p.year >= 4 && !sat.has(p.id), left = team.players.filter(goes), stay = team.players.filter((p) => !goes(p)), grew = [];
    for (const p of stay) {
      const before = p.overall, share = Math.min(1, (season.stats[p.id]?.sec ?? 0) / (games * 2400));
      const redshirt = sat.has(p.id), changes = growPlayer(rng, p, { redshirt, rate: growthRate(team, p, share) * (redshirt ? GROWTH.redshirt / GROWTH.benchRate : 1), focus: focus(team, p), strengthCoach: team.staff.strength.ratings, weight: team.facilities.weight });
      grew.push([p.id, before, p.overall, changes, redshirt]);
    }
    const used = new Set(stay.map((p) => p.name)), arrived = (signed.get(team.id) ?? []).map(enroll), size = Object.values(GROWTH.positions).reduce((a, b) => a + b, 0), older = recruits ? SPRING.movers : 1 - SPRING.freshmen;
    for (const p of arrived) used.add(p.name);
    const have = (pos) => [...stay, ...arrived].filter((p) => p.position === +pos).length, add = (pos) => arrived.push(makeFreshman(league, team, year, arrived.length + 1, +pos, used, portal && rng.chance(older) ? rng.int(2, 3) : 1));
    for (const pos in GROWTH.positions) if (!have(pos)) {
      // A full roster with nobody at a position lets its weakest returning player go.
      if (stay.length + arrived.length >= GROWTH.mostPlayers) { const cut = [...stay].sort((a, b) => a.overall - b.overall).find((p) => have(p.position) > 1); if (cut) { stay.splice(stay.indexOf(cut), 1); grew.splice(grew.findIndex((g) => g[0] === cut.id), 1); } }
      add(pos);
    }
    for (const [pos, want] of Object.entries(GROWTH.positions)) while (have(pos) < want && stay.length + arrived.length < size) add(pos);
    for (const p of arrived) quirk.set(p, 50 + 6 * rng.normal() + 10 * (ARCHETYPE_SHIFTS[p.position][p.archetype].usage ?? 0));
    team.players = [...stay, ...arrived];
    if (season.known?.[team.id] ?? team.known) team.known = forgetPackages(season.known?.[team.id] ?? team.known, stay.reduce((t, p) => t + (season.stats[p.id]?.sec ?? 0), 0) / (games * 12000));
    for (const [p, u] of usageOf(team.players)) p.ratings.usage = clamp(Math.round(u + quirk.get(p)), 1, 99);
    freshmen.push(...arrived);
    report[team.id] = { reputation: [known.get(team.id), reputation(team)], left: left.map((p) => ({ name: p.name, position: p.position, overall: p.overall, stars: p.stars })), grew, arrived: arrived.map((p) => p.id) };
  }
  if (recruits) for (const p of freshmen) p.stars ??= 1;
  else { rateClass(new Rng(`stars|${season.seed}`), freshmen.filter((p) => !p.movedUp)); planAhead(league.seed, freshmen); }
  return report;
}
/** Other schools change offense and defense when their new roster clearly suits another better. */
function summerPackages(league, seed, mine) {
  for (const team of league.teams) {
    if (team.id === mine) continue;
    const rng = new Rng(`plans|${seed}|${team.id}`), next = choosePackages(team.players, () => rng.normal(0, 0.15)), fits = packageFits(startingSkills(team.players));
    for (const k of ['offense', 'defense']) if (fits[k](next[k]) > fits[k](team.packages[k]) + 0.15) team.packages[k] = next[k];
  }
}
/**
 * What a team's scouts think a player can become: {low, high}, in overall points, or null once he's a senior.
 * The error is fixed for a player, a school and a year, so looking again never gives the truth away.
 */
function potentialView(scouts, p, ours) {
  const G = GROWTH, error = G.scoutError * exp(-G.scoutSkill * dev(scouts.staff.recruiting.ratings.potentialEvaluation)) * G.byYear[p.year - 1] * (ours ? 1 : G.rivals);
  if (!error) return null;
  const miss = 0.8 * new Rng(`scout|${scouts.id}|${p.id}`).normal() + 0.6 * new Rng(`scout|${scouts.id}|${p.id}|${p.year}`).normal();
  const middle = p.hidden.potential + error * miss, low = clamp(Math.round(middle - error), p.overall, 99);
  return { low, high: clamp(Math.round(middle + error), low, 99) };
}
