"use strict";
/* Rivalries, which come and go. league.rivalries["a|b"] = {heat 0-100, base, wins: {a, b}, last: the year they last met}.
   Every school starts with a natural rival or two: near it, in the same conference, and about as good. After that, heat
   follows what happens: close games, tournament meetings, upsets, and fights over recruits and transfers. Every summer it
   cools towards its base. Careers only; exhibition games and calibration don't have rivalries. */
const RIVALRY = {
  /** From here on two schools are rivals, and the words for more than that. */
  shows: 40, heated: 58, bitter: 76,
  natural: [44, 80], second: 0.45,
  /** What a meeting adds: any game, one decided by four or less or in overtime, a tournament, the national tournament, and an upset. Routs are dull. */
  game: 0, close: 10, closeBy: 4, cup: 11, national: 14, upset: 3, rout: -3, routBy: 18,
  recruit: 5, duel: 2, transfer: 6,
  /** Share of the heat above its base lost each summer, and a little more on top, or a lot more if they never met. */
  cool: 0.3, fades: 1, apart: 6,
  /** How much of the base holds without anything new happening, and how fast the base itself follows the heat. */
  deep: 0.6, settles: 0.3,
  /** Bigger crowds at the hottest rivalry, how much more fans care about the result, and what it does to your boosters. */
  crowd: 0.3, cares: 0.6, won: 4, lost: -3,
};
const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const rivalryOf = (league, a, b) => league.rivalries?.[pairKey(a, b)] ?? null;
const heatOf = (league, a, b) => rivalryOf(league, a, b)?.heat ?? 0;
const rivalWord = (heat) => (heat >= RIVALRY.bitter ? 'Bitter' : heat >= RIVALRY.heated ? 'Heated' : heat >= RIVALRY.shows ? 'Rivals' : '');
/** A school's rivals, hottest first: [{id, heat, won, lost}]. */
function rivalsOf(league, id) {
  return Object.entries(league.rivalries ?? {}).filter(([k, r]) => r.heat >= RIVALRY.shows && k.split('|').includes(id)).map(([k, r]) => { const other = k.split('|').find((x) => x !== id); return { id: other, heat: r.heat, won: r.wins[id] ?? 0, lost: r.wins[other] ?? 0 }; }).sort((a, b) => b.heat - a.heat);
}
/** The rivalries a league starts with. */
function naturalRivals(league) {
  const out = {};
  for (const t of league.teams) {
    const rng = new Rng(`rivals|${league.seed}|${t.id}`), near = league.teams.filter((x) => x !== t && x.conferenceId === t.conferenceId).map((x) => [x, milesBetween(x.place, t.place) + 900 * Math.abs(x.level - t.level) + rng.range(0, 150)]).sort((a, b) => a[1] - b[1]);
    for (const [x] of near.slice(0, rng.chance(RIVALRY.second) ? 2 : 1)) out[pairKey(t.id, x.id)] ??= Math.round(rng.range(...RIVALRY.natural));
  }
  return out;
}
function addRivalries(league) { league.rivalries = Object.fromEntries(Object.entries(naturalRivals(league)).map(([k, heat]) => [k, { heat, base: heat, wins: {}, last: null }])); return league; }
/** Warms up two schools. Returns true if that makes them rivals. */
function heatUp(league, a, b, by) {
  const r = (league.rivalries[pairKey(a, b)] ??= { heat: 0, base: 0, wins: {}, last: null }), was = r.heat;
  r.heat = Math.round(10 * clamp(r.heat + by, 0, 100)) / 10;
  return was < RIVALRY.shows && r.heat >= RIVALRY.shows;
}
/** What a game does to a rivalry. `strength` is team id -> rating on opening day. Returns true if it starts one. */
function rivalGame(league, g, year, strength) {
  const R = RIVALRY, won = g.homeScore > g.awayScore ? g.home : g.away, lost = won === g.home ? g.away : g.home;
  const by = R.game + (Math.abs(g.homeScore - g.awayScore) <= R.closeBy || g.overtimes ? R.close : Math.abs(g.homeScore - g.awayScore) >= R.routBy ? R.rout : 0) + (g.kind === 'nationalTournament' ? R.national : g.cup ? R.cup : 0) + (strength && strength[lost] - strength[won] > 4 ? R.upset : 0);
  const fresh = heatUp(league, won, lost, by), r = rivalryOf(league, won, lost); r.wins[won] = (r.wins[won] ?? 0) + 1; r.last = year;
  return fresh;
}
/** Summer: everything cools, and what has gone cold is forgotten. A rivalry that lasts becomes part of who they are. */
function coolRivalries(league, year) {
  const R = RIVALRY;
  for (const [k, r] of Object.entries(league.rivalries)) {
    r.heat = Math.round(10 * Math.max(0, r.heat - R.cool * Math.max(0, r.heat - R.deep * r.base) - (r.last === year ? R.fades : R.apart))) / 10;
    r.base = Math.round(10 * (r.base + R.settles * (r.heat - r.base))) / 10;
    if (r.heat < 3 && r.base < 3) delete league.rivalries[k];
  }
}
/** What a rivalry does to a crowd, and to how much fans care. */
const rivalPull = (heat, most) => (heat >= RIVALRY.shows ? 1 + most * heat / 100 : 1);

/* ---------- yours ---------- */
/** One of the day's games in a career. */
function careerRivalry(c, g) {
  const fresh = rivalGame(c.league, g, c.startYear, c.season.strength); if (g.home !== c.teamId && g.away !== c.teamId) return;
  const other = g.home === c.teamId ? g.away : g.home, heat = heatOf(c.league, c.teamId, other), name = c.league.teams.find((t) => t.id === other).school, won = (g.home === c.teamId) === (g.homeScore > g.awayScore);
  if (fresh) addNews(c, `${name} is becoming a rival`);
  if (heat < RIVALRY.shows || fresh) return;
  addNews(c, won ? `You beat your rival ${name}, and the fans love it` : `Losing to your rival ${name} stings`, { game: g.id, good: won });
  for (const b of c.money.boosters) changeBooster(b, (won ? RIVALRY.won : RIVALRY.lost) * (b.wants.includes('rival') ? 1.5 : 1) * heat / 100);
}
/** A recruit or transfer you both wanted. */
function rivalFight(c, other, by) { if (other !== c.teamId && heatUp(c.league, c.teamId, other, by)) addNews(c, `${c.league.teams.find((t) => t.id === other).school} is becoming a rival`); }
