"use strict";
/* Surprise seasons, momentum, captains and clutch players.
   state.swing[teamId]     a hidden lift or drag for the whole season, in points per 100 possessions
   state.momentum[teamId]  1-99 and 50 is steady; it follows recent results
   Both reach a game as `form`, in points per 100 possessions, and are kept with its record. */
const FORM_TUNING = {
  /** Spread of the season swing. Half of teams stay within about 1.1 points either way. */
  swing: 1.7,
  /** Momentum gained by a win nobody expected at all, and lost by the matching defeat. */
  surprise: 16,
  /** Share of momentum kept from game to game, and what a captain 10 points better than average adds or takes off. */
  keep: 0.8, captainUp: 0.06, captainDown: 0.09,
  /** Points per 100 possessions for 10 points of momentum. */
  perTen: 0.6,
  /** Leadership: how much older players have, per year, and the spread besides that. */
  perYear: 4, leadershipSpread: 10,
  /** Clutch: most players are ordinary, and a few are made for (or undone by) the end of a close game. */
  clutchSpread: 7, rare: 0.07, rareSize: 20,
};
/** Gives players their leadership rating, from its own random stream. */
function addLeadership(league) {
  for (const team of league.teams) for (const p of team.players) addLeadershipTo(league.seed, p);
  return league;
}
function addLeadershipTo(seed, p) {
  const rng = new Rng(`leadership|${seed}|${p.id}`);
  p.ratings.leadership = clamp(Math.round(50 + FORM_TUNING.perYear * (p.year - 2.5) + rng.normal(0, FORM_TUNING.leadershipSpread)), 1, 99);
}
/**
 * Gives players their hidden clutch rating: p.hidden.clutch, 1-99 and 50 average. It has nothing to do with the
 * other ratings, and no page may show it. The player finds out from late-game stats and results.
 */
function addClutch(league) {
  for (const team of league.teams) for (const p of team.players) addClutchTo(league.seed, p);
  return league;
}
function addClutchTo(seed, p) {
  const T = FORM_TUNING, rng = new Rng(`clutch|${seed}|${p.id}`), rare = rng.chance(T.rare) ? (rng.chance(0.6) ? 1 : -1) * T.rareSize : 0;
  p.hidden = { ...p.hidden, clutch: clamp(Math.round(50 - T.rare * 0.2 * T.rareSize + rare + rng.normal(0, T.clutchSpread)), 1, 99) };
}
const seasonSwings = (league, seed) => Object.fromEntries(league.teams.map((t) => [t.id, new Rng(`swing|${seed}|${t.id}`).normal(0, FORM_TUNING.swing)]));
/** The staff's captain: the best leader among the nine best players. */
const usualCaptain = (team) => [...team.players].sort((a, b) => b.overall - a.overall).slice(0, 9).sort((a, b) => b.ratings.leadership - a.ratings.leadership)[0].id;
const teamForm = (state, id) => (state.swing[id] ?? 0) + FORM_TUNING.perTen * ((state.momentum[id] ?? 50) - 50) / 10;
/** A captain leads from the floor: what his rating counts for after a game, given the seconds he played. */
function captainPull(team, captainId, box) {
  const p = team.players.find((x) => x.id === captainId); if (!p) return 0;
  const sec = box.players.find((x) => x.playerId === captainId)?.seconds ?? 0;
  const rating = dev(p.ratings.leadership);
  // A poor captain does his harm from anywhere.
  return rating > 0 ? rating * (sec >= 1200 ? 1 : sec >= 600 ? 0.6 : 0.2) : rating;
}
/** Momentum after a game. `expected` is the chance the rosters gave this team. */
function moveMomentum(now, won, expected, pull) {
  const T = FORM_TUNING, gap = now - 50;
  const keep = clamp(T.keep + (gap > 0 ? T.captainUp : -T.captainDown) * pull, 0.5, 0.95);
  return clamp(50 + gap * keep + T.surprise * ((won ? 1 : 0) - expected), 1, 99);
}
