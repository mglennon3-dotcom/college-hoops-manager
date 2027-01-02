"use strict";
/* A full season: ratings, schedule, conference and national tournaments. */

/**
 * Opponent-adjusted efficiency margin, the same idea as the public ratings: least
 * squares on each game's margin per 100 possessions, solved by repeated averaging.
 */
function powerRatings(teamIds, games) {
  const index = new Map(teamIds.map((id, i) => [id, i]));
  const n = teamIds.length;
  const h = new Int32Array(games.length);
  const a = new Int32Array(games.length);
  const margin = new Float64Array(games.length);
  games.forEach((g, i) => {
    h[i] = index.get(g.home);
    a[i] = index.get(g.away);
    margin[i] = (100 * (g.homeScore - g.awayScore)) / g.possessions;
  });
  const r = new Float64Array(n);
  let edge = 0;
  for (let pass = 0; pass < 60; pass++) {
    const sum = new Float64Array(n);
    const count = new Float64Array(n).fill(0.5); // a light pull toward average
    let edgeSum = 0;
    let edgeCount = 0;
    for (let i = 0; i < games.length; i++) {
      const x = h[i], y = a[i];
      const e = games[i].neutral ? 0 : edge;
      sum[x] += margin[i] - e + r[y];
      sum[y] += -margin[i] + e + r[x];
      count[x]++;
      count[y]++;
      if (!games[i].neutral) {
        edgeSum += margin[i] - r[x] + r[y];
        edgeCount++;
      }
    }
    let mean = 0;
    for (let t = 0; t < n; t++)
      mean += sum[t] / count[t];
    mean /= n;
    for (let t = 0; t < n; t++)
      r[t] = 0.5 * r[t] + 0.5 * (sum[t] / count[t] - mean);
    if (edgeCount)
      edge = edgeSum / edgeCount;
  }
  return { net: new Map(teamIds.map((id, i) => [id, r[i]])), homeEdge: edge };
}

const SCHEDULE_TUNING = {
  gamesPerTeam: 31,
  maxConferenceGames: 20,
  /** Conference play starts on this day and has a round every few days. */
  conferenceDay: 58,
  conferenceGap: 3.5,
  nonconferenceGap: 4,
  /** Share of non-conference rounds where stronger programs host weaker ones. */
  buyGameShare: 0.8,
  neutralShare: 0.1,
};
/** Circle method: every round pairs each team at most once. Byes appear with an odd count. */
function roundRobin(ids) {
  const list = [...ids];
  if (list.length % 2)
    list.push(null);
  const n = list.length;
  const rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const round = [];
    for (let i = 0; i < n / 2; i++) {
      const x = list[i];
      const y = list[n - 1 - i];
      if (x && y)
        round.push((i === 0 ? r : i) % 2 ? [x, y] : [y, x]);
    }
    rounds.push(round);
    list.splice(1, 0, list.pop());
  }
  return rounds;
}
/** Home-and-home where it fits, otherwise a partial second round. */
function conferenceFixtures(rng, ids) {
  const single = roundRobin(rng.shuffle([...ids]));
  const rounds = [...single, ...single.map((r) => r.map(([h, a]) => [a, h]))];
  const games = ids.length % 2 ? rounds.length : Math.min(rounds.length, SCHEDULE_TUNING.maxConferenceGames);
  // Every league finishes together, just before the conference tournaments.
  const last = SCHEDULE_TUNING.conferenceDay + (SCHEDULE_TUNING.maxConferenceGames - 1) * SCHEDULE_TUNING.conferenceGap;
  return rounds.slice(0, games).flatMap((round, r) => round.map(([home, away]) => ({
    home, away, neutral: false, kind: 'conference',
    day: Math.round(last - (games - 1 - r) * SCHEDULE_TUNING.conferenceGap),
  })));
}
/**
 * Everybody's regular season, as fixtures in order with `.events` on the list. `dates` are games to play whatever else happens:
 * [[home id, away id, neutral]] from different conferences. `mine` is {teamId, event}: the November tournament you chose, or null for none.
 */
function buildSchedule(league, seed, dates = [], mine = null) {
  const rng = new Rng(`schedule|${seed}`);
  const conference = league.conferences.flatMap((c) => conferenceFixtures(rng, c.teamIds));
  const need = new Map(league.teams.map((t) => [t.id, SCHEDULE_TUNING.gamesPerTeam]));
  const spend = (id) => { need.set(id, need.get(id) - 1); };
  for (const g of conference) {
    spend(g.home);
    spend(g.away);
  }
  const strength = new Map(league.teams.map((t) => [t.id, rosterStrength(t)]));
  const played = new Set();
  const key = (a, b) => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`);
  const ok = (a, b) => a.conferenceId !== b.conferenceId && !played.has(key(a, b));
  const nonconference = [];
  const add = (home, away, neutral) => {
    played.add(key(home, away));
    spend(home.id);
    spend(away.id);
    nonconference.push({ home: home.id, away: away.id, neutral, day, kind: 'nonconference' });
  };
  let day = 2; const by = new Map(league.teams.map((t) => [t.id, t])), count = new Map();
  const events = makeEvents(league, seed, strength, mine), away = new Map(events.flatMap((e) => e.teams.map((id) => [id, e.day])));
  for (const v of events) for (const a of v.teams) { for (const b of v.teams) if (a < b) played.add(`${a}|${b}`); for (let i = 0; i < 3; i++) spend(a); }
  for (const [h, a, neutral] of dates) { const n = Math.max(count.get(h) ?? 0, count.get(a) ?? 0); day = 3 + (n * 5) % 50; if (need.get(h) > 0 && need.get(a) > 0 && ok(by.get(h), by.get(a))) { count.set(h, n + 1); count.set(a, n + 1); add(by.get(h), by.get(a), !!neutral); } }
  day = 0;
  for (let round = 0; round < 60; round++, day += SCHEDULE_TUNING.nonconferenceGap) {
    const open = league.teams.filter((t) => need.get(t.id) > 0 && !(away.get(t.id) <= day + 2 && away.get(t.id) + 4 >= day));
    if (open.length < 2) {
      if (league.teams.some((t) => need.get(t.id) > 0)) continue;
      break;
    }
    if (rng.chance(SCHEDULE_TUNING.buyGameShare)) {
      // The stronger half hosts the weaker half.
      const ranked = open
        .map((t) => ({ t, s: strength.get(t.id) + rng.normal(0, 3) }))
        .sort((x, y) => y.s - x.s).map((x) => x.t);
      const half = Math.floor(ranked.length / 2);
      const hosts = ranked.slice(0, half);
      const guests = rng.shuffle(ranked.slice(half));
      for (const h of hosts) {
        const i = guests.findIndex((g) => ok(h, g));
        if (i >= 0)
          add(h, guests.splice(i, 1)[0], false);
      }
    }
    else {
      // Peers play each other, some of them at neutral-floor events.
      const ranked = open
        .map((t) => ({ t, s: strength.get(t.id) + rng.normal(0, 3) }))
        .sort((x, y) => y.s - x.s).map((x) => x.t);
      while (ranked.length > 1) {
        const a = ranked.shift();
        const i = ranked.findIndex((b) => ok(a, b));
        if (i < 0)
          continue;
        const b = ranked.splice(i, 1)[0];
        const neutral = rng.chance(SCHEDULE_TUNING.neutralShare / (1 - SCHEDULE_TUNING.buyGameShare));
        if (rng.chance(0.5))
          add(a, b, neutral);
        else
          add(b, a, neutral);
      }
    }
  }
  // Late rounds only fill gaps, so they go wherever there's room before conference play.
  const end = SCHEDULE_TUNING.conferenceDay - 2;
  for (const g of nonconference) g.day = Math.min(end, g.day);
  // Teams with fewer of these games space them out, so December isn't empty.
  const last = new Map(); for (const g of nonconference) for (const id of [g.home, g.away]) last.set(id, Math.max(last.get(id) ?? 1, g.day));
  for (const g of nonconference) g.day = Math.round(g.day * clamp(Math.min(...[g.home, g.away].map((id) => (end - 4) / last.get(id))), 1, 1.7));
  spreadOut(nonconference, events, end);
  const list = [...nonconference, ...events.flatMap(eventFixtures), ...conference].sort((a, b) => a.day - b.day); list.events = events; return list;
}

/** Moves games off days when either team is at its November tournament, or plays the day before or after. */
function spreadOut(games, events, end) {
  const taken = new Map(), days = (id) => { if (!taken.has(id)) taken.set(id, new Set()); return taken.get(id); };
  for (const e of events) for (const id of e.teams) for (let d = -1; d < 4; d++) days(id).add(e.day + d);
  const free = (g, d, gap) => { for (let x = d - gap; x <= d + gap; x++) if (days(g.home).has(x) && (x === d || !isEdge(x, g.home)) || days(g.away).has(x) && (x === d || !isEdge(x, g.away))) return false; return true; };
  const edges = new Map(); for (const e of events) for (const id of e.teams) edges.set(id, [e.day - 1, e.day + 3]); const isEdge = (x, id) => edges.get(id)?.includes(x) ?? false;
  for (const g of games) {
    let best = null; for (const gap of [1, 0]) { for (let k = 0; k <= end && best === null; k++) for (const d of [g.day - k, g.day + k]) if (d >= 0 && d <= end && free(g, d, gap)) { best = d; break; } if (best !== null) break; }
    if (best !== null) g.day = best; days(g.home).add(g.day); days(g.away).add(g.day);
  }
}

/* ---------- picking and seeding the tournaments ---------- */
const TOURNAMENT = {
  fieldSize: 68,
  regions: 4,
  seedsPerRegion: 16,
  /** First-round order within a region, so winners meet in the right places. */
  bracketOrder: [1, 16, 8, 9, 5, 12, 4, 13, 6, 11, 3, 14, 7, 10, 2, 15],
  /** Bracket order of the regions: 0 meets 3 and 1 meets 2 in the semifinals. */
  regionOrder: [0, 3, 1, 2],
};
const SELECTION_TUNING = {
  /** Weight on results against a bubble team's expectation; the rest is the power rating. */
  resumeWeight: 0.25,
  pointsPerWin: 2.6,
  /** The committee sees teams a little differently than any formula does. */
  committeeNoise: 0.6,
  /** Margin spread of one game in points per 100 possessions, for expected wins. */
  logisticScale: 9.3,
};
/** Days since the season opened. The two smaller tournaments fit around the national one. */
const CALENDAR = {
  /** First day; each round is a day later. */
  conferenceTournament: 127,
  playIn: 135,
  national: [
    { name: 'First Round', day: 137 }, { name: 'Second Round', day: 139 }, { name: 'Regional Semifinal', day: 144 },
    { name: 'Regional Final', day: 146 }, { name: 'National Semifinal', day: 152 }, { name: 'National Championship', day: 154 },
  ],
  smaller: [
    { name: 'First Round', day: 138 }, { name: 'Quarterfinal', day: 141 }, { name: 'Semifinal', day: 145 }, { name: 'Final', day: 149 },
  ],
};
/** The teams that miss the national field fill these, 16 at a time, best first. */
const SMALLER_TOURNAMENTS = [{ id: 'founders', name: 'Founders Tournament' }, { id: 'pioneer', name: 'Pioneer Tournament' }];

/** Ranks every team the way a selection committee might: power rating plus results. */
function selectionScores(teamIds, games, ratings, rng) {
  const net = ratings.net;
  const bubble = [...net.values()].sort((a, b) => b - a)[44] ?? 0;
  const above = new Map(teamIds.map((id) => [id, 0]));
  const credit = (id, opp, venue, won) => {
    const p = logistic((bubble - net.get(opp) + venue * ratings.homeEdge) / SELECTION_TUNING.logisticScale);
    above.set(id, above.get(id) + (won ? 1 : 0) - p);
  };
  for (const g of games) {
    const v = g.neutral ? 0 : 1;
    const homeWon = g.homeScore > g.awayScore;
    credit(g.home, g.away, v, homeWon);
    credit(g.away, g.home, -v, !homeWon);
  }
  const w = SELECTION_TUNING.resumeWeight;
  return new Map(teamIds.map((id) => [
    id,
    (1 - w) * net.get(id)
      + w * (bubble + SELECTION_TUNING.pointsPerWin * above.get(id))
      + rng.normal(0, SELECTION_TUNING.committeeNoise),
  ]));
}

/**
 * A single-elimination tournament, as plain data. `slots` is the bracket from top to bottom: each
 * slot holds the teams that could fill it (none for a bye, two before a play-in game). Entries are
 * {teamId, seed, region, autoBid}. `hosted` is how many rounds the better seed plays at home.
 */
function makeCup(fields) {
  return { playIn: null, hosted: 0, round: 0, games: [], champion: null, ...fields };
}
/** The games due next: [entry, entry, slot index]. */
function cupPairs(cup) {
  const playIns = cup.slots.flatMap((s, i) => (s.length === 2 ? [[s[0], s[1], i]] : []));
  if (playIns.length) return playIns;
  const pairs = [];
  for (let i = 0; i < cup.slots.length; i += 2) {
    const a = cup.slots[i][0], b = cup.slots[i + 1][0];
    if (a && b) pairs.push([a, b, i / 2]);
  }
  return pairs;
}
const cupRound = (cup) => (cup.slots.some((s) => s.length === 2) ? cup.playIn : cup.rounds[cup.round]);
/** Records a round's winners, in the order cupPairs gave the games, and moves the bracket on. */
function cupAdvance(cup, winners, details = []) {
  const pairs = cupPairs(cup), playIn = cup.slots.some((s) => s.length === 2), round = cupRound(cup).name;
  const next = playIn ? cup.slots.map((s) => [...s])
    : Array.from({ length: cup.slots.length / 2 }, (_, i) => [...cup.slots[2 * i], ...cup.slots[2 * i + 1]]);
  pairs.forEach(([a, b, slot], i) => {
    const winner = winners[i] === a.teamId ? a : b;
    next[slot] = [winner];
    cup.games.push({ round, region: a.region === b.region ? a.region : null, a, b, winner: winner.teamId, ...details[i] });
  });
  cup.slots = next;
  if (!playIn) cup.round++;
  if (next.length === 1) cup.champion = next[0][0].teamId;
}

/** Top of the standings get the byes. */
function conferenceCup(conference, standings) {
  let size = 1;
  while (size < standings.length) size *= 2;
  let order = [0];
  while (order.length < size) {
    const n = order.length * 2;
    order = order.flatMap((s) => [s, n - 1 - s]);
  }
  const rounds = [];
  for (let left = size, day = CALENDAR.conferenceTournament; left > 1; left /= 2, day++) {
    rounds.push({ name: left === 2 ? 'Final' : left === 4 ? 'Semifinal' : left === 8 ? 'Quarterfinal' : 'First Round', day });
  }
  return makeCup({
    id: conference.id, name: `${conference.name} Tournament`, kind: 'conferenceTournament', rounds,
    hosted: conference.campusTournament ? rounds.length : 0,
    slots: order.map((i) => (standings[i] ? [{ teamId: standings[i], seed: i + 1, region: 0, autoBid: false }] : [])),
  });
}

/** Picks and seeds the national field. */
function nationalCup(league, champions, scores) {
  const auto = new Set(champions);
  const ranked = league.teams.map((t) => t.id).sort((a, b) => scores.get(b) - scores.get(a));
  const atLarge = ranked.filter((id) => !auto.has(id)).slice(0, TOURNAMENT.fieldSize - auto.size);
  const chosen = new Set([...auto, ...atLarge]);
  const field = ranked.filter((id) => chosen.has(id));
  const rank = new Map(field.map((id, i) => [id, i]));
  // Play-in: the last four at-large teams, and the last four teams overall.
  const bubble = atLarge.slice(-4);
  const bottom = field.filter((id) => !bubble.includes(id)).slice(-4);
  const pairs = [bubble, bottom].flatMap((g) => [[g[0], g[3]], [g[1], g[2]]]);
  const inPairs = new Set(pairs.flat());
  const slots = [
    ...field.filter((id) => !inPairs.has(id)).map((id) => ({ teams: [id], rank: rank.get(id) })),
    ...pairs.map((teams) => ({ teams, rank: (rank.get(teams[0]) + rank.get(teams[1])) / 2 })),
  ].sort((x, y) => x.rank - y.rank);
  const conf = new Map(league.teams.map((t) => [t.id, t.conferenceId]));
  const R = TOURNAMENT.regions, N = TOURNAMENT.seedsPerRegion;
  // lines[seed - 1][region], dealt in a snake so the regions are balanced.
  const lines = [];
  for (let s = 0; s < N; s++) {
    const line = slots.slice(s * R, s * R + R);
    lines.push(s % 2 ? line.reverse() : line);
  }
  // Avoid first-round games inside a conference by swapping along the lower line.
  const clash = (x, y) => x.teams.some((t) => y.teams.some((u) => conf.get(t) === conf.get(u)));
  for (let s = N / 2; s < N; s++) {
    const low = lines[s], high = lines[N - 1 - s];
    for (let r = 0; r < R; r++) {
      if (!clash(low[r], high[r])) continue;
      for (let q = 0; q < R; q++) {
        if (q !== r && !clash(low[q], high[r]) && !clash(low[r], high[q])) {
          [low[r], low[q]] = [low[q], low[r]];
          break;
        }
      }
    }
  }
  const bracket = TOURNAMENT.regionOrder.flatMap((region) => TOURNAMENT.bracketOrder.map((seed) =>
    lines[seed - 1][region].teams.map((teamId) => ({ teamId, seed, region, autoBid: auto.has(teamId) }))));
  return makeCup({
    id: 'national', name: 'National Tournament', kind: 'nationalTournament',
    playIn: { name: 'Play-In', day: CALENDAR.playIn }, rounds: CALENDAR.national, slots: bracket, field: bracket.flat(),
  });
}
function smallerCups(league, field, scores) {
  const taken = new Set(field.map((e) => e.teamId));
  const left = league.teams.map((t) => t.id).filter((id) => !taken.has(id)).sort((a, b) => scores.get(b) - scores.get(a));
  return SMALLER_TOURNAMENTS.map(({ id, name }, i) => {
    const teams = left.slice(16 * i, 16 * i + 16).map((teamId, k) => ({ teamId, seed: k + 1, region: 0, autoBid: false }));
    return makeCup({
      id, name, kind: 'smallerTournament', rounds: CALENDAR.smaller, hosted: 2, field: teams,
      slots: TOURNAMENT.bracketOrder.map((seed) => [teams[seed - 1]]),
    });
  });
}

/* ---------- playing a season ---------- */
function addAvailability(into, from) {
  for (const id of from.out) into.out.add(id);
  for (const [id, c] of from.conditions) into.conditions.set(id, c);
}
/** Order of the numbers kept for each player and team over a season. */
const STAT_KEYS = ['pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf'];

/** simulateGame's options for a game in the records, so any game can be shown again. */
const replayOptions = (g) => ({
  seed: g.seed, neutral: g.neutral, out: new Set(g.out), conditions: new Map(g.conditions), packages: g.packages, orders: g.orders, edge: g.edge, rooms: g.rooms, form: g.form, clutch: g.clutch, skills: g.skills, spots: g.spots, share: g.share, roles: g.roles, tactics: g.tactics, known: g.known,
});

/**
 * A season that plays one day at a time. `state` is plain data, so it can be saved after any day and
 * picked up again with new Season(league, state): nothing is carried between days except what is in it.
 *   state.day       the next day to play
 *   state.fixtures  games still to come, in order
 *   state.games     games played; replayOptions(game) plays one again
 *   state.records   team id -> wins, losses, confWins, confLosses
 *   state.stats     player id -> {gp, gs, sec, pm, ...STAT_KEYS}
 *   state.teamStats team id -> {us, them: STAT_KEYS, poss}
 *   state.cases     who is hurt
 *   state.failed    who failed his classes: player id -> the first day he can play again (js/academics.js)
 *   state.cups      every tournament so far, by id
 *   state.interest  team id -> fan interest, 1-99
 *   state.crowds    team id -> {games, total, seats, full} at home
 *   state.known     team id -> how well it knows each offense and defense (js/tactics.js)
 *   state.swing, state.momentum  see js/form.js
 *   state.strength  every roster's strength on opening day
 *   state.growth    growth during the season (see js/growth.js)
 *   state.selection ratings when the national field was picked, or null
 */
class Season {
  constructor(league, state, opts = {}) {
    this.league = league;
    this.state = state;
    this.opts = opts;
    this.rules = opts.rules ?? MENS_RULES;
    this.teams = new Map(league.teams.map((t) => [t.id, t]));
    this.useStaff = !opts.without?.includes('staff');
    /** Facilities are averaged out with the 'facilities' option. */
    this.rooms = (t) => (opts.without?.includes('facilities') ? {} : t.facilities);
    // As it was on opening day, so it stays put when players grow during the season.
    state.strength ??= Object.fromEntries(league.teams.map((t) => [t.id, rosterStrength(t)]));
    this.strength = new Map(Object.entries(state.strength));
    this.health = opts.without?.includes('injuries') ? null : new HealthReport(new Map(Object.entries(state.cases)));
  }
  static start(league, seed, interest) {
    return {
      seed, day: 0, nextId: 0, done: false, fixtures: [], games: [], lastDay: {}, cases: {}, cups: {}, standings: null, selection: null,
      records: Object.fromEntries(league.teams.map((t) => [t.id, { wins: 0, losses: 0, confWins: 0, confLosses: 0 }])),
      stats: {}, teamStats: {}, ready: false, crowds: {},
      swing: seasonSwings(league, seed), momentum: {},
      interest: interest ?? Object.fromEntries(league.teams.map((t) => [t.id, t.arena.support])),
    };
  }
  /** Puts a whole season on an empty calendar. */
  setSchedule(list) { const s = this.state; s.fixtures = []; s.nextId = 0; s.events = list.events; this.add(list); s.ready = true; }
  /** Adds games to the calendar, which stays sorted by day. */
  add(fixtures) {
    const s = this.state;
    for (const f of fixtures) s.fixtures.push({ id: s.nextId++, ...f });
    s.fixtures.sort((a, b) => a.day - b.day || a.id - b.id);
  }
  /** Plays every game on the next day. Returns what happened: {day, games, injuries}. */
  playDay() {
    const s = this.state;
    if (!s.ready) this.setSchedule(buildSchedule(this.league, s.seed));
    const today = { day: s.day, games: [], injuries: [] };
    while (s.fixtures.length && s.fixtures[0].day <= s.day) this.playFixture(s.fixtures.shift(), today);
    this.advanceCups(today.games); this.add(advanceEvents(s.events, today.games));
    s.day++;
    if (s.day === CALENDAR.conferenceTournament) this.startConferenceCups();
    if (s.standings && !s.selection && this.league.conferences.every((c) => s.cups[c.id].champion)) this.selectFields();
    if (s.selection && Object.values(s.cups).every((c) => c.champion)) s.done = true;
    // Practice looks back to a team's last game, so healed injuries stay until no game could be that old.
    if (this.health) s.cases = Object.fromEntries([...this.health.cases].filter(([, c]) => c.backOn + c.injury.lingerDays > s.day - 40));
    return today;
  }
  /** The record of a game about to be played: who is out, and both teams' plans. */
  prepare(f, today) {
    const s = this.state, home = this.teams.get(f.home), away = this.teams.get(f.away);
    const now = this.availability(f.day, today, home, away);
    for (const t of [home, away]) {
      for (const id of this.opts.redshirts?.(t) ?? []) now.out.add(id);
      for (const p of t.players) if (p.sits || cantPlay(s, p.id, f.day)) now.out.add(p.id);
      // Nobody takes the floor with fewer than seven: the least hurt play after all, then anyone else who was sitting.
      const going = () => t.players.filter((p) => !now.out.has(p.id)).length, hurt = [...now.out].filter((id) => t.players.some((p) => p.id === id && !p.sits));
      while (going() < Math.min(7, t.players.length) && hurt.length) now.out.delete(hurt.pop());
      for (const p of t.players) if (going() < Math.min(7, t.players.length)) now.out.delete(p.id);
    }
    const plan = this.opts.plan?.(f) ?? {}, seed = `${s.seed}|g${f.id}`;
    return {
      id: f.id, seed, kind: f.kind, home: f.home, away: f.away, day: f.day, neutral: f.neutral,
      rooms: [home, away].map((t) => { const r = this.rooms(t); return [r.weight ?? 50, r.medical ?? 50]; }),
      ...(!this.opts.without?.includes('form') && { form: [home, away].map((t) => Math.round(1000 * (teamForm(s, t.id) + (this.opts.spirit?.(t) ?? 0))) / 1000) }),
      ...(!this.opts.without?.includes('form') && { clutch: true }),
      ...(!this.opts.without?.includes('skills') && { skills: true }),
      ...(!this.opts.without?.includes('spots') && { spots: true }),
      ...(!this.opts.without?.includes('share') && { share: true }), roles: true,
      ...(!this.opts.without?.includes('tactics') && { tactics: true, known: [[home, 'home'], [away, 'away']].map(([t, side]) => knownFor(t, { ...t.packages, ...plan.packages?.[side] }, !!plan.packages?.[side], s.known?.[t.id] ?? t.known)) }),
      out: [...now.out], conditions: [...now.conditions],
      ...(!f.neutral && gameCrowd(home, away, f, s.interest[f.home], seed, rivalPull(this.opts.heat?.(f.home, f.away) ?? 0, RIVALRY.crowd) * (this.opts.show?.(f, 'crowd') ?? 1))),
      ...(f.cup && { cup: f.cup, round: f.round }), ...(f.event && { event: f.event, round: f.round }), ...(plan.packages && { packages: plan.packages }), ...(plan.orders && { orders: plan.orders }),
    };
  }
  playFixture(f, today) {
    const s = this.state, home = this.teams.get(f.home), away = this.teams.get(f.away), game = this.prepare(f, today);
    const result = simulateGame(home, away, { ...replayOptions(game), rules: this.rules, without: this.opts.without });
    for (const { period: _period, clock: _clock, ...injury } of result.injuries) {
      if (injury.severity === 'knock') continue;
      this.health?.add(injury, f.day);
      today.injuries.push({ ...injury, day: f.day, practice: false });
    }
    Object.assign(game, {
      homeScore: result.home.score, awayScore: result.away.score, overtimes: result.overtimes,
      possessions: (result.home.possessions + result.away.possessions) / 2,
    });
    if (game.tactics) for (const [t, side] of [[home, 'home'], [away, 'away']]) (s.known ??= {})[t.id] = learnPackages(t, { ...t.packages, ...game.packages?.[side] }, s.known?.[t.id] ?? t.known);
    s.games.push(game);
    today.games.push(game);
    const homeWon = game.homeScore > game.awayScore;
    const w = s.records[homeWon ? f.home : f.away], l = s.records[homeWon ? f.away : f.home];
    w.wins++;
    l.losses++;
    if (f.kind === 'conference') { w.confWins++; l.confLosses++; }
    this.keepStats(result);
    if (this.opts.heroes) this.opts.heroes(game, [...result.home.players, ...result.away.players].filter((p) => p.late.pts >= 8));
    this.keepFans(f, game, homeWon, result);
    this.opts.onGame?.(result, game);
  }
  /** Practice injuries since each team's last game, then who sits and who plays hurt today. */
  availability(day, today, ...pair) {
    const now = { out: new Set(), conditions: new Map() };
    if (!this.health) return now;
    for (const team of pair) {
      const from = this.state.lastDay[team.id] ?? day - 7;
      const rng = new Rng(`practice|${this.state.seed}|${team.id}|${day}`);
      for (const i of this.health.practice(rng, team, from, day, this.useStaff, this.rooms(team))) today.injuries.push({ ...i, day, practice: true });
      this.state.lastDay[team.id] = day;
      addAvailability(now, this.health.availability(team, day, this.opts.playHurt ?? followTrainer));
    }
    return now;
  }
  keepFans(f, game, homeWon, result) {
    const s = this.state, home = this.teams.get(f.home), away = this.teams.get(f.away);
    if (!f.neutral) {
      const x = (s.crowds[f.home] ??= { games: 0, total: 0, seats: 0, full: 0 }), seats = openSeats(home.arena);
      x.games++; x.total += game.crowd; x.seats += seats;
      if (game.crowd >= seats) x.full++;
    }
    const points = 0.69 * LEAGUE_TUNING.pointsPerDeviation / 10 * (this.strength.get(f.home) - this.strength.get(f.away)) + (f.neutral ? 0 : 3);
    const expected = logistic(points / 6);
    const captain = this.opts.captain ?? usualCaptain;
    for (const [t, box, won, p] of [[home, result.home, homeWon, expected], [away, result.away, !homeWon, 1 - expected]])
      s.momentum[t.id] = moveMomentum(s.momentum[t.id] ?? 50, won, p, captainPull(t, captain(t), box));
    const pull = rivalPull(this.opts.heat?.(f.home, f.away) ?? 0, RIVALRY.cares) * (this.opts.show?.(f, 'cares') ?? 1);
    s.interest[f.home] = moveInterest(s.interest[f.home], settlesAt(home.arena), homeWon, expected, !!f.cup, pull);
    s.interest[f.away] = moveInterest(s.interest[f.away], settlesAt(away.arena), !homeWon, 1 - expected, !!f.cup, pull);
  }
  keepStats(result) {
    const s = this.state, zero = () => Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
    for (const [us, them] of [[result.home, result.away], [result.away, result.home]]) {
      const t = (s.teamStats[us.teamId] ??= { us: zero(), them: zero(), poss: 0 });
      t.poss += us.possessions;
      for (const k of STAT_KEYS) { t.us[k] += us.totals[k]; t.them[k] += them.totals[k]; }
      for (const p of us.players) {
        if (!p.seconds) continue;
        const x = (s.stats[p.playerId] ??= { gp: 0, gs: 0, sec: 0, pm: 0, ...zero() });
        x.gp++;
        if (p.started) x.gs++;
        x.sec += p.seconds;
        x.pm += p.plusMinus;
        if (p.late.pts || p.late.fga) {
          const l = (x.late ??= { pts: 0, fgm: 0, fga: 0 });
          for (const k of Object.keys(l)) l[k] += p.late[k];
        }
        for (const pos in p.at) (x.at ??= {})[pos] = (x.at[pos] ?? 0) + p.at[pos];
        for (const k of STAT_KEYS) x[k] += p[k];
      }
    }
  }
  /** Puts a tournament's next round on the calendar. */
  scheduleCup(cup) {
    const { name, day } = cupRound(cup), hosted = cup.round < cup.hosted;
    this.add(cupPairs(cup).map(([a, b]) => {
      const [home, away] = !hosted || a.seed < b.seed ? [a, b] : [b, a];
      return { day, kind: cup.kind, home: home.teamId, away: away.teamId, neutral: !hosted, cup: cup.id, round: name };
    }));
  }
  advanceCups(games) {
    const byCup = new Map();
    for (const g of games) if (g.cup) byCup.set(g.cup, [...(byCup.get(g.cup) ?? []), g]);
    for (const [id, played] of byCup) {
      const cup = this.state.cups[id];
      const found = cupPairs(cup).map(([a, b]) => played.find((g) => (g.home === a.teamId && g.away === b.teamId) || (g.home === b.teamId && g.away === a.teamId)));
      cupAdvance(cup, found.map((g) => (g.homeScore > g.awayScore ? g.home : g.away)), found.map((g) => ({ game: g.id })));
      if (!cup.champion) this.scheduleCup(cup);
    }
  }
  startConferenceCups() {
    const s = this.state;
    s.standings = {};
    for (const c of this.league.conferences) {
      s.standings[c.id] = conferenceStandings(c, s);
      s.cups[c.id] = conferenceCup(c, s.standings[c.id]);
      this.scheduleCup(s.cups[c.id]);
    }
  }
  selectFields() {
    const s = this.state, ids = this.league.teams.map((t) => t.id);
    const ratings = powerRatings(ids, s.games);
    const scores = selectionScores(ids, s.games, ratings, new Rng(`selection|${s.seed}`));
    s.selection = { net: Object.fromEntries(ratings.net), homeEdge: ratings.homeEdge, day: s.day };
    const national = nationalCup(this.league, this.league.conferences.map((c) => s.cups[c.id].champion), scores);
    for (const cup of [national, ...smallerCups(this.league, national.field, scores)]) {
      s.cups[cup.id] = cup;
      this.scheduleCup(cup);
    }
    this.opts.onSelection?.(ratings, this.health);
  }
}
/** Team ids, best first: conference record, then overall wins, then a coin that stays put all season. */
function conferenceStandings(conference, state) {
  const rng = new Rng(`coin|${state.seed}|${conference.id}`);
  const coin = new Map(conference.teamIds.map((id) => [id, rng.next()]));
  const pct = (id) => { const r = state.records[id], n = r.confWins + r.confLosses; return n ? r.confWins / n : 0.5; };
  return [...conference.teamIds].sort((a, b) => pct(b) - pct(a) || state.records[b].wins - state.records[a].wins || coin.get(a) - coin.get(b));
}

/** Plays a whole season at once. Used by the tools. */
function simulateSeason(league, opts) {
  const injuries = [];
  let ratings, healthAtSelection;
  const season = new Season(league, Season.start(league, opts.seed), {
    ...opts, onSelection: (r, health) => { ratings = r; healthAtSelection = new HealthReport(health?.cases); },
  });
  const s = season.state;
  while (!s.done) injuries.push(...season.playDay().injuries);
  const national = s.cups.national;
  return {
    state: s, games: s.games, records: new Map(Object.entries(s.records)), standings: new Map(Object.entries(s.standings)),
    champions: new Map(league.conferences.map((c) => [c.id, s.cups[c.id].champion])),
    ratings, tournament: { field: national.field, games: national.games, champion: national.champion }, injuries, healthAtSelection,
  };
}
/** Selects, seeds and plays the national tournament again after the same season. */
function replayTournament(league, season, seed, rules = MENS_RULES) {
  const teams = new Map(league.teams.map((t) => [t.id, t]));
  const before = season.games.filter((g) => g.kind !== 'nationalTournament' && g.kind !== 'smallerTournament');
  const scores = selectionScores([...teams.keys()], before, season.ratings, new Rng(`selection|${seed}`));
  const health = new HealthReport(season.healthAtSelection.cases);
  const cup = nationalCup(league, [...season.champions.values()], scores);
  let n = 0;
  while (!cup.champion) {
    const { day } = cupRound(cup);
    cupAdvance(cup, cupPairs(cup).map(([a, b]) => {
      const home = teams.get(a.teamId), away = teams.get(b.teamId);
      const now = health.availability(home, day, followTrainer);
      addAvailability(now, health.availability(away, day, followTrainer));
      const g = simulateGame(home, away, { seed: `${seed}|t${n++}`, neutral: true, rules, ...now });
      for (const injury of g.injuries) health.add(injury, day);
      return g.home.score > g.away.score ? a.teamId : b.teamId;
    }));
  }
  return { field: cup.field, games: cup.games, champion: cup.champion };
}
