"use strict";
/* Arenas, fan interest and crowds. Every rating runs 1-99 with 50 as average.
   team.arena = {name, seats, opened, atmosphere, condition, base, support, project}
     atmosphere  how loud the building gets when it's full
     condition   wears down each year; a tired building draws smaller crowds
     base        people who'd come to an ordinary game at interest 50
     support     where fan interest settles when results are what fans expect
     project     {kind, summers} while building work is under way
   Fan interest itself changes all season, so it lives in the season: state.interest[teamId]. */
const ARENA_TUNING = {
  /** Log of the crowd at a middling school, then what a stronger conference and a stronger team add. */
  crowd: 7.67, perConference: 0.33, perTeam: 0.08, crowdSpread: 0.42,
  /** Share of seats an ordinary game fills: small programs, and how much fuller big ones are. */
  fill: 0.325, fillPerConference: 0.077, fillSpread: 0.1,
  /** Log crowd per point of fan interest, and per point of condition. */
  interest: 0.018, condition: 0.003,
  conferenceGame: 1.08, otherGame: 0.88, tournamentGame: 1.2, bigOpponent: 0.1, nightly: 0.1,
  /** Interest gained by a win nobody expected at all, and how fast it settles back. */
  result: 2.4, settle: 0.04, overSummer: 0.6,
  /**
   * The part of the home edge that comes from the crowd. Home teams won by 4.29 in 2019-20 and by 3.1 in
   * 2020-21, when few fans could attend; the rest is travel, habit and the building.
   */
  crowdShare: 0.28,
  /** Keeps the league's average home edge at 1. */
  noise: 1.66, noiseFill: 0.8, noiseSize: 0.3, noiseAtmosphere: 0.025, noiseMost: 3,
  wear: 2,
};
const ARENA_KINDS = ['Arena', 'Arena', 'Center', 'Center', 'Fieldhouse', 'Coliseum', 'Pavilion', 'Gymnasium'];
const roundSeats = (n) => (n >= 5000 ? Math.round(n / 100) * 100 : Math.round(n / 50) * 50);
/** Gives every team in a league its arena, from its own random stream so nothing else about the league changes. */
function addArenas(league) {
  const T = ARENA_TUNING, strength = new Map(league.teams.map((t) => [t.id, rosterStrength(t)]));
  for (const c of league.conferences) {
    const level = c.teamIds.reduce((s, id) => s + strength.get(id), 0) / c.teamIds.length;
    for (const team of league.teams) {
      if (team.conferenceId !== c.id) continue;
      const rng = new Rng(`arena|${league.seed}|${team.id}`), above = strength.get(team.id) - level;
      const base = exp(T.crowd + T.perConference * (level - 50) + T.perTeam * above + rng.normal(0, T.crowdSpread));
      const fill = clamp(T.fill + T.fillPerConference * Math.max(0, level - 48) + rng.normal(0, T.fillSpread), 0.25, 0.95);
      const seats = roundSeats(clamp(base / fill, 800, 23000));
      const opened = Math.round(clamp(rng.normal(1982, 20), 1926, 2024));
      const kind = seats < 2500 && rng.chance(0.5) ? 'Gymnasium' : rng.pick(ARENA_KINDS.slice(0, 7));
      team.arena = {
        name: `${team.school.replace(/ (State|Tech|Christian|A&T|A&M|College|University|Southern|Northern|Eastern|Western|Central)$/, '').replace(/^(North|South|East|West|Central) /, '')} ${kind}`,
        seats, opened, atmosphere: clamp(Math.round(rng.normal(50, 10)), 1, 99),
        condition: clamp(Math.round(78 - 0.6 * (2024 - opened) + rng.normal(8, 14)), 15, 99),
        base: Math.round(base), support: clamp(Math.round(rng.normal(50, 7)), 1, 99), project: null,
      };
    }
  }
  return league;
}
/** Seats open now: big building work closes some. */
const openSeats = (a) => Math.round(a.seats * (1 - (a.project?.started ? ARENA_PROJECTS[a.project.kind].closes ?? 0 : 0)));
/** How many people want to see an ordinary game here. */
const demand = (a, interest) => a.base * exp(ARENA_TUNING.interest * (interest - 50) + ARENA_TUNING.condition * (a.condition - 50));
/** What a crowd is worth: 1 is an ordinary home edge. */
function crowdEdge(a, crowd) {
  const T = ARENA_TUNING, fill = crowd / openSeats(a);
  const noise = T.noise * exp(T.noiseFill * ln(Math.max(0.02, fill)) + T.noiseSize * ln(Math.max(50, crowd) / 4231) + T.noiseAtmosphere * (a.atmosphere - 50));
  return 1 - T.crowdShare + T.crowdShare * Math.min(T.noiseMost, noise);
}
/** The crowd for a home game: {crowd, edge}. */
function gameCrowd(home, away, fixture, interest, seed) {
  const T = ARENA_TUNING, a = home.arena, rng = new Rng(`crowd|${seed}`);
  const kind = fixture.cup ? T.tournamentGame : fixture.kind === 'conference' ? T.conferenceGame : T.otherGame;
  const draw = clamp(exp(T.bigOpponent * ln(away.arena.base / a.base)), 0.8, 1.35);
  const crowd = Math.min(openSeats(a), Math.round(demand(a, interest) * kind * draw * exp(rng.normal(0, T.nightly))));
  return { crowd, edge: Math.round(1000 * crowdEdge(a, crowd)) / 1000 };
}
/** Fan interest after a game. `expected` is the chance this team had; fans half expect what the rosters say. */
function moveInterest(now, support, won, expected, big) {
  const T = ARENA_TUNING;
  return clamp(now + T.result * (big ? 1.6 : 1) * ((won ? 1 : 0) - 0.25 - 0.5 * expected) - T.settle * (now - support), 1, 99);
}

/** An ordinary conference night: {crowd, fill, edge}. */
function arenaForecast(a, interest) {
  const crowd = Math.min(openSeats(a), Math.round(demand(a, interest) * ARENA_TUNING.conferenceGame));
  return { crowd, fill: crowd / openSeats(a), edge: crowdEdge(a, crowd) };
}

/* ---------- building work ---------- */
/**
 * What a school can build, one project at a time. Work is done over the summer, so `summers` is how long it
 * takes, and `closes` is the share of seats shut during a season that falls in the middle of it.
 */
const ARENA_PROJECTS = {
  student: { name: 'Bigger student section', summers: 1, what: 'Students stand right by the floor. Louder, for a few fewer seats.', needs: (x) => (x.arena.atmosphere < 85 ? '' : 'It’s already as loud as a building gets.') },
  renovate: { name: 'Renovate', summers: 1, what: 'New seats, lights and concourses. People come more often to a better building.', needs: (x) => (x.arena.condition < 75 ? '' : 'The building is in good shape already.') },
  small: { name: 'Add 10% more seats', summers: 1, what: 'Room for bigger crowds. The payoff is ticket money, once finances are in the game.', needs: (x) => needFill(x, 0.85) },
  large: { name: 'Add 25% more seats', summers: 2, closes: 0.15, what: 'A new deck, and ticket money once finances are in the game. 15% of seats close for the season in between.', needs: (x) => needFill(x, 0.95) },
  fewer: { name: 'Close off the upper seats', summers: 1, what: 'A fifth fewer seats. A smaller, fuller building is louder.', needs: (x) => (x.fill === null ? 'The school wants to see a few home crowds first.' : x.fill < 0.6 ? '' : 'The school only does this when the arena is under 60% full.') },
  fresh: { name: 'Build a new arena', summers: 3, what: 'Sized for your crowds, in perfect shape, and built to be loud. You stay in the old one until it opens.',
    needs: (x) => (x.interest < 60 ? 'The school wants fan interest at 60 or more first.' : x.arena.condition < 40 || (x.fill ?? 0) >= 0.95 ? '' : 'The school wants a building in poor shape (under 40) or 95% full first.') },
};
const needFill = (x, share) => (x.fill === null ? 'The school wants to see a few home crowds first.' : x.fill >= share ? '' : `The school wants ${Math.round(100 * share)}% of seats filled first. You’re at ${Math.round(100 * x.fill)}%.`);
/** An arena as a finished project leaves it. */
function afterProject(a, kind, interest = 50) {
  const b = { ...a, project: null };
  if (kind === 'student') { b.atmosphere = Math.min(99, a.atmosphere + Math.max(3, Math.round(0.2 * (99 - a.atmosphere)))); b.seats = roundSeats(a.seats * 0.97); }
  if (kind === 'renovate') b.condition = Math.min(95, a.condition + 35);
  if (kind === 'small') b.seats = roundSeats(a.seats * 1.1);
  if (kind === 'large') b.seats = roundSeats(a.seats * 1.25);
  if (kind === 'fewer') b.seats = roundSeats(a.seats * 0.8);
  if (kind === 'fresh') { b.condition = 99; b.atmosphere = Math.max(68, a.atmosphere); b.seats = roundSeats(clamp(1.1 * demand({ ...a, condition: 99 }, interest), 1000, 23000)); }
  return b;
}
/** A summer at one arena: wear, and building work. Returns the project that finished, if one did. */
function arenaSummer(team, interest, year) {
  const a = team.arena, p = a.project;
  a.condition = Math.max(10, a.condition - ARENA_TUNING.wear);
  if (!p) return null;
  p.started = true;
  if (--p.summers > 0) return null;
  team.arena = afterProject(a, p.kind, interest);
  if (p.kind === 'fresh') team.arena.opened = year;
  return p.kind;
}
/** Other schools look after their buildings too, and add seats when they keep filling them. */
function otherArenas(league, season, mine, rng) {
  for (const t of league.teams) {
    if (t.id === mine) continue;
    const a = t.arena, x = season.crowds[t.id], fill = x ? x.total / x.seats : 0;
    a.condition = Math.max(10, a.condition - ARENA_TUNING.wear);
    if (a.condition < 45 && rng.chance(0.12)) t.arena = afterProject(a, 'renovate');
    else if (fill > 0.97 && a.seats < 20000 && rng.chance(0.2)) t.arena = afterProject(a, 'small');
  }
}
