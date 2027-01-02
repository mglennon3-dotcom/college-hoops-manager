"use strict";
/* What players care about and how happy they are. Happiness runs 1-99, and about 50 is content.
   p.cares is the one thing that matters most to a player (see CARES). Happiness is worked out from the season so
   far, plus a mood that only your own players have: talks, promises and your decisions (see js/career.js). */
const CARES = {
  minutes: { name: 'Playing time', chance: 0.2 }, role: { name: 'A big role in the offense', chance: 0.14 }, title: { name: 'Winning', chance: 0.15 },
  growth: { name: 'Getting better', chance: 0.12 }, loyal: { name: 'Loyalty to his school', chance: 0.11 }, money: { name: 'Money', chance: 0.11 },
  home: { name: 'Being close to home', chance: 0.09 }, academics: { name: 'A good education', chance: 0.08 },
};
/**
 * What winning means depends on how good he is: the most wanted want a national title, three-star players want to play in
 * the national tournament, and the rest want to win their conference.
 */
const GOALS = { national: 'Winning a national title', tournament: 'Making the national tournament', conference: 'Winning the conference' };
const goalOf = (p) => (p.stars >= 4 ? 'national' : p.stars === 3 ? 'tournament' : 'conference');
const caresName = (p, k = p.cares) => (k === 'title' ? GOALS[goalOf(p)] : CARES[k].name);
/** Keeps how far each program stands above its own conference, in deviations of level, as team.edge. */
function setEdges(league) {
  const by = new Map(); for (const t of league.teams) by.set(t.conferenceId, [...(by.get(t.conferenceId) ?? []), t]);
  for (const list of by.values()) { const mean = list.reduce((a, t) => a + t.level, 0) / list.length; for (const t of list) t.edge = Math.round(1000 * (t.level - mean)) / 1000; }
  return league;
}
/** A school's chance at what he calls winning, on the scale of team.level. Programs differ less inside a conference, so that counts for more. */
function winningAt(p, t) {
  const goal = goalOf(p), edge = 1.7 * (t.edge ?? 0);
  return goal === 'national' ? t.level : goal === 'conference' ? edge : (t.level + edge) / 2;
}
const PEOPLE = {
  /** Minutes a game a player expects, by where he ranks on his own team. Stars and seniors expect more. */
  expected: [31, 30, 29, 27, 25, 20, 16, 12, 8, 4, 2, 1, 1],
  starBonus: 3, seniorBonus: 2, freshmanPatience: 4,
  /** How much each part weighs for everyone, and how much more when it's what he cares about. */
  weights: { minutes: 1.25, role: 0.45, winning: 0.55, growth: 0.35, money: 0.3 }, caresMore: 2.1,
  base: 51, scale: 9,
  /** Games before the season's facts count fully. */
  settle: 3,
  /** Chance that a recruit plans on leaving after one season, by stars. */
  oneAndDone: { 5: 0.55, 4: 0.2, 3: 0.02 },
  captain: 5,
  /** Points per 100 possessions for ten points of team happiness, and the most it can be worth. */
  spirit: 0.4, mostSpirit: 1,
};
function addCares(league) {
  for (const team of league.teams) for (const p of team.players) addCaresTo(league.seed, p);
  return league;
}
function addCaresTo(seed, p) {
  let roll = new Rng(`cares|${seed}|${p.id}`).next();
  p.cares = Object.keys(CARES).find((k) => (roll -= CARES[k].chance) < 0) ?? 'money';
}
/** Freshmen who plan on one season and then the draft: p.oneAndDone. Mostly the most wanted ones. */
function planAhead(seed, players) {
  for (const p of players) if (new Rng(`plans|${seed}|${p.id}`).chance(PEOPLE.oneAndDone[p.stars] ?? 0)) p.oneAndDone = true;
}
/** Games each player on a team couldn't play, from the season's records: injuries and redshirts. */
function missedGames(state, teamId) {
  const missed = new Map();
  for (const g of state.games) if (g.home === teamId || g.away === teamId) for (const id of g.out) missed.set(id, (missed.get(id) ?? 0) + 1);
  return missed;
}
const expectedMinutes = (team, p) => {
  const P = PEOPLE, rank = team.players.filter((x) => x.overall > p.overall || (x.overall === p.overall && x.id < p.id)).length;
  return clamp((P.expected[rank] ?? 1) + (p.stars >= 4 ? P.starBonus : 0) + (p.year >= 4 ? P.seniorBonus : 0) - (p.year === 1 ? P.freshmanPatience : 0), 0, 34);
};
/**
 * How happy a player is: {score, parts, minutes, expects}. Each part is about -2.5 to 2, weighed for him. `mood` is
 * added at the end. `out` is true for someone who agreed to sit the season out.
 */
function happiness(team, state, p, { missed = missedGames(state, team.id), mood = 0, captain = false, out = false, fair = null } = {}) {
  const P = PEOPLE, r = state.records[team.id], played = r.wins + r.losses, x = state.stats[p.id], t = state.teamStats[team.id];
  const could = Math.max(0, played - (missed.get(p.id) ?? 0)), sure = played / (played + P.settle), had = could / (could + P.settle);
  const minutes = could ? (x?.sec ?? 0) / 60 / could : 0, expects = expectedMinutes(team, p);
  const share = x && t && x.sec > 3000 ? ((x.fga + 0.44 * x.fta + x.tov) / (t.us.fga + 0.44 * t.us.fta + t.us.tov)) * (played * 2400) / x.sec : null;
  const wants = p.cares === 'role' ? 0.235 : 0.19 + 0.0012 * (p.ratings.usage - 50);
  // Somebody who wants to win the conference looks at the conference record once there is one.
  const inConf = r.confWins + r.confLosses, won = p.cares === 'title' && goalOf(p) === 'conference' && inConf >= 3 ? r.confWins / inConf : r.wins / played;
  const step = (v) => clamp(v, -2.5, 2);
  const parts = {
    minutes: out ? 0 : had * step((minutes - expects) / 7),
    role: out || share === null ? 0 : had * step((share - wants) / 0.045),
    winning: sure * step((played ? won - 0.52 : 0) / 0.2),
    growth: step(((p.summer ?? 2) + 2 * (p.gain ?? 0) - 2) / 3.5) * 0.8,
  };
  // Your own players know what they're worth. `fair` is a deal as a share of that.
  if (fair !== null) parts.money = clamp(ln(Math.max(0.01, fair) / 0.85) / 0.35, -2.5, 1);
  const key = { title: 'winning' }[p.cares] ?? p.cares;
  let score = P.base + mood + (captain ? P.captain : 0) + (p.cares === 'loyal' ? 5 : 0) + (p.cares === 'home' ? clamp(6 - milesHome(p, team) / 120, -6, 6) : 0) + (p.cares === 'academics' ? ACADEMICS.happy * academicPull(team) : 0);
  for (const k in parts) { parts[k] *= P.weights[k] * (k === key ? P.caresMore : 1); score += P.scale * parts[k]; }
  return { score: Math.round(clamp(score, 1, 99)), parts, minutes, expects };
}
/** The part that bothers a player most, or null if nothing does. */
const complaint = (parts) => { const [k, v] = Object.entries(parts).sort((a, b) => a[1] - b[1])[0]; return v < -0.35 ? k : null; };
