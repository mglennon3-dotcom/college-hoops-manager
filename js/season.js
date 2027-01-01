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
function buildSchedule(league, seed) {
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
  let day = 0;
  for (let round = 0; round < 60; round++, day += SCHEDULE_TUNING.nonconferenceGap) {
    const open = league.teams.filter((t) => need.get(t.id) > 0);
    if (open.length < 2)
      break;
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
  // Late rounds only fill gaps, so squeeze them in before conference play.
  const end = SCHEDULE_TUNING.conferenceDay - 2;
  const stretch = Math.min(1, end / Math.max(1, ...nonconference.map((g) => g.day)));
  for (const g of nonconference)
    g.day = Math.round(g.day * stretch);
  return [...nonconference, ...conference].sort((a, b) => a.day - b.day);
}

const TOURNAMENT = {
  fieldSize: 68,
  regions: 4,
  seedsPerRegion: 16,
  rounds: ['First Round', 'Second Round', 'Regional Semifinal', 'Regional Final'],
  /** First-round order within a region, so winners meet in the right places. */
  bracketOrder: [1, 16, 8, 9, 5, 12, 4, 13, 6, 11, 3, 14, 7, 10, 2, 15],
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
/** Single elimination with byes for the top of the standings. */
function conferenceTournament(standings, play) {
  let size = 1;
  while (size < standings.length)
    size *= 2;
  let order = [0];
  while (order.length < size) {
    const n = order.length * 2;
    order = order.flatMap((s) => [s, n - 1 - s]);
  }
  let alive = order.map((i) => standings[i]);
  for (let round = 0; alive.length > 1; round++) {
    const next = [];
    for (let i = 0; i < alive.length; i += 2) {
      const a = alive[i], b = alive[i + 1];
      next.push(a && b ? play(a, b, round) : a ?? b);
    }
    alive = next;
  }
  return alive[0];
}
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
/** Picks, seeds and plays the national tournament. */
function nationalTournament(league, champions, scores, play) {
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
  const R = TOURNAMENT.regions;
  const S = TOURNAMENT.seedsPerRegion;
  // lines[seed - 1][region], dealt in a snake so the regions are balanced.
  const lines = [];
  for (let s = 0; s < S; s++) {
    const line = slots.slice(s * R, s * R + R);
    lines.push(s % 2 ? line.reverse() : line);
  }
  // Avoid first-round games inside a conference by swapping along the lower line.
  const clash = (x, y) => x.teams.some((t) => y.teams.some((u) => conf.get(t) === conf.get(u)));
  for (let s = S / 2; s < S; s++) {
    const low = lines[s];
    const high = lines[S - 1 - s];
    for (let r = 0; r < R; r++) {
      if (!clash(low[r], high[r]))
        continue;
      for (let q = 0; q < R; q++) {
        if (q !== r && !clash(low[q], high[r]) && !clash(low[r], high[q])) {
          [low[r], low[q]] = [low[q], low[r]];
          break;
        }
      }
    }
  }
  const entries = [];
  const games = [];
  const meet = (round, region, a, b) => {
    const winner = play(a.teamId, b.teamId, round);
    games.push({ round, region, a, b, winner });
    return winner === a.teamId ? a : b;
  };
  const regionWinners = [];
  const openers = [];
  for (let region = 0; region < R; region++) {
    const bySeed = new Map();
    for (let s = 0; s < S; s++) {
      const made = lines[s][region].teams.map((teamId) => ({
        teamId, seed: s + 1, region, autoBid: auto.has(teamId),
      }));
      entries.push(...made);
      bySeed.set(s + 1, made.length === 2 ? meet('Play-In', region, made[0], made[1]) : made[0]);
    }
    openers.push(bySeed);
  }
  for (let region = 0; region < R; region++) {
    let alive = TOURNAMENT.bracketOrder.map((s) => openers[region].get(s));
    for (const round of TOURNAMENT.rounds) {
      const next = [];
      for (let i = 0; i < alive.length; i += 2)
        next.push(meet(round, region, alive[i], alive[i + 1]));
      alive = next;
    }
    regionWinners.push(alive[0]);
  }
  const x = meet('National Semifinal', null, regionWinners[0], regionWinners[3]);
  const y = meet('National Semifinal', null, regionWinners[1], regionWinners[2]);
  const champion = meet('National Championship', null, x, y).teamId;
  return { field: entries, games, champion };
}

function addAvailability(into, from) {
  for (const id of from.out)
    into.out.add(id);
  for (const [id, c] of from.conditions)
    into.conditions.set(id, c);
}
/** Days since the season opened. */
const CALENDAR = {
  /** First day; each round is a day later. */
  conferenceTournament: 127,
  national: {
    'Play-In': 135, 'First Round': 137, 'Second Round': 139, 'Regional Semifinal': 144,
    'Regional Final': 146, 'National Semifinal': 152, 'National Championship': 154,
  },
};
function simulateSeason(league, opts) {
  const rules = opts.rules ?? MENS_RULES;
  const teams = new Map(league.teams.map((t) => [t.id, t]));
  const ids = league.teams.map((t) => t.id);
  const games = [];
  const records = new Map(ids.map((id) => [id, { wins: 0, losses: 0, confWins: 0, confLosses: 0 }]));
  const useStaff = !opts.without?.includes('staff');
  const health = opts.without?.includes('injuries') ? null : new HealthReport();
  const playHurt = opts.playHurt ?? followTrainer;
  const healthRng = new Rng(`practice|${opts.seed}`);
  const injuries = [];
  const lastDay = new Map();
  /** Practice injuries since the last game, then who sits and who plays hurt today. */
  const availability = (day, ...pair) => {
    const today = { out: new Set(), conditions: new Map() };
    if (!health)
      return today;
    for (const team of pair) {
      const from = lastDay.get(team.id) ?? day - 7;
      for (const i of health.practice(healthRng, team, from, day, useStaff))
        injuries.push({ ...i, day, practice: true });
      lastDay.set(team.id, day);
      addAvailability(today, health.availability(team, day, playHurt));
    }
    return today;
  };
  const play = (kind, home, away, neutral, day) => {
    const seed = `${opts.seed}|g${games.length}`;
    const today = availability(day, teams.get(home), teams.get(away));
    const result = simulateGame(teams.get(home), teams.get(away), {
      seed, neutral, rules, without: opts.without, ...today,
    });
    for (const { period: _period, clock: _clock, ...injury } of result.injuries) {
      if (injury.severity === 'knock')
        continue;
      health?.add(injury, day);
      injuries.push({ ...injury, day, practice: false });
    }
    const record = {
      seed, kind, home, away, day, neutral, out: [...today.out], conditions: [...today.conditions],
      homeScore: result.home.score, awayScore: result.away.score, overtimes: result.overtimes,
      possessions: (result.home.possessions + result.away.possessions) / 2,
    };
    games.push(record);
    const homeWon = result.home.score > result.away.score;
    const winner = homeWon ? home : away;
    const w = records.get(winner);
    const l = records.get(homeWon ? away : home);
    w.wins++;
    l.losses++;
    if (kind === 'conference') {
      w.confWins++;
      l.confLosses++;
    }
    opts.onGame?.(result, record);
    return winner;
  };
  for (const f of buildSchedule(league, opts.seed))
    play(f.kind, f.home, f.away, f.neutral, f.day);
  const rng = new Rng(`postseason|${opts.seed}`);
  const standings = new Map();
  const champions = new Map();
  for (const c of league.conferences) {
    const pct = (id) => {
      const r = records.get(id);
      return r.confWins / (r.confWins + r.confLosses);
    };
    const coin = new Map(c.teamIds.map((id) => [id, rng.next()]));
    const order = [...c.teamIds].sort((a, b) => pct(b) - pct(a) || records.get(b).wins - records.get(a).wins || coin.get(a) - coin.get(b));
    standings.set(c.id, order);
    champions.set(c.id, conferenceTournament(order, (a, b, round) => {
      const [host, guest] = order.indexOf(a) < order.indexOf(b) ? [a, b] : [b, a];
      return play('conferenceTournament', host, guest, !c.campusTournament, CALENDAR.conferenceTournament + round);
    }));
  }
  const ratings = powerRatings(ids, games);
  const scores = selectionScores(ids, games, ratings, rng);
  const healthAtSelection = new HealthReport(health?.cases);
  const tournament = nationalTournament(league, [...champions.values()], scores, (a, b, round) => play('nationalTournament', a, b, true, CALENDAR.national[round]));
  return { games, records, standings, champions, ratings, tournament, injuries, healthAtSelection };
}
/** Selects, seeds and plays the national tournament again after the same season. */
function replayTournament(league, season, seed, rules = MENS_RULES) {
  const teams = new Map(league.teams.map((t) => [t.id, t]));
  const before = season.games.filter((g) => g.kind !== 'nationalTournament');
  const scores = selectionScores([...teams.keys()], before, season.ratings, new Rng(`selection|${seed}`));
  const health = new HealthReport(season.healthAtSelection.cases);
  let n = 0;
  return nationalTournament(league, [...season.champions.values()], scores, (a, b, round) => {
    const home = teams.get(a), away = teams.get(b);
    const day = CALENDAR.national[round];
    const today = health.availability(home, day, followTrainer);
    addAvailability(today, health.availability(away, day, followTrainer));
    const g = simulateGame(home, away, { seed: `${seed}|t${n++}`, neutral: true, rules, ...today });
    for (const injury of g.injuries)
      health.add(injury, day);
    return g.home.score > g.away.score ? a : b;
  });
}
