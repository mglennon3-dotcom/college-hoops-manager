"use strict";
/* Helpers shared by everything. Scripts load in the order listed in index.html and share one scope.

   The sim (every file up to season.js) never touches the page, the clock or Math.random, so the same
   seed always gives the same result, in any browser and from tools/.

   The main pieces of data, all plain objects that can be saved as JSON:
   - player:  id, name, position (1 PG ... 5 C), heightInches, wingspan, spots (js/spots.js), year (1-4), overall, ratings (1-99, 50 average):
              rim mid three ft handle pass steal block perimeterD interiorD offReb defReb drawFoul discipline
              stamina durability leadership strength athleticism speed iq versatility usage threeTendency; an
              archetype (see js/skills.js); hidden {clutch, potential, pace},
              never shown on a page; stars and past overalls (see js/growth.js); cares
              and oneAndDone (js/people.js); and transfers and sits (js/portal.js)
   - team:    id, school, nickname, abbr, color, conferenceId, style (pace threes crashBoards pressure, in
              deviations), packages {offense, defense}, staff (one person per job), players
   - league:  seed, teams, conferences [{id, name, teamIds, campusTournament}]
   - result:  seed, neutral, overtimes, injuries, home and away {teamId, score, byPeriod, possessions, totals,
              players [stat lines]}, and events when asked for
   - injury:  teamId, playerId, name, severity (knock minor moderate serious season), kind, days, playThrough,
              penalty (rating points lost playing hurt), lingerDays */

/**
 * Exponential and logarithm built only from IEEE-754 basic arithmetic.
 *
 * Math.exp, Math.log and friends may differ in the last bit between browsers,
 * which would let one shared link play out differently on two machines. Basic
 * arithmetic and Math.sqrt are exactly specified, so these do not.
 */
const LN2 = 0.6931471805599453;
function exp(x) {
  if (x > 700)
    return Infinity;
  if (x < -700)
    return 0;
  const k = Math.round(x / LN2);
  const r = x - k * LN2;
  let term = 1;
  let sum = 1;
  for (let i = 1; i <= 13; i++) {
    term *= r / i;
    sum += term;
  }
  let scale = 1;
  const step = k < 0 ? 0.5 : 2;
  for (let i = k < 0 ? -k : k; i > 0; i--)
    scale *= step;
  return sum * scale;
}
function ln(x) {
  if (!(x > 0))
    return -Infinity;
  let k = 0;
  while (x > 1.5) {
    x /= 2;
    k++;
  }
  while (x < 0.75) {
    x *= 2;
    k--;
  }
  const s = (x - 1) / (x + 1);
  const s2 = s * s;
  let term = s;
  let sum = 0;
  for (let i = 1; i < 30; i += 2) {
    sum += term / i;
    term *= s2;
  }
  return 2 * sum + k * LN2;
}
const logistic = (x) => 1 / (1 + exp(-x));
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

/** Seeded random numbers (sfc32). The same seed text always gives the same stream. */
class Rng {
  constructor(seed) {
    // cyrb128: spreads any string over 128 bits of state.
    let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
    for (let i = 0; i < seed.length; i++) {
      const k = seed.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    h1 ^= h2 ^ h3 ^ h4;
    this.a = h1 | 0;
    this.b = (h2 ^ h1) | 0;
    this.c = (h3 ^ h1) | 0;
    this.d = (h4 ^ h1) | 0;
    for (let i = 0; i < 12; i++)
      this.next();
  }
  /** Uniform in [0, 1). */
  next() {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  chance(p) {
    return this.next() < p;
  }
  /** Integer in [lo, hi], both ends included. */
  int(lo, hi) {
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }
  range(lo, hi) {
    return lo + this.next() * (hi - lo);
  }
  normal(mean = 0, sd = 1) {
    let u, v, s;
    do {
      u = this.next() * 2 - 1;
      v = this.next() * 2 - 1;
      s = u * u + v * v;
    } while (s >= 1 || s === 0);
    return mean + sd * u * Math.sqrt((-2 * ln(s)) / s);
  }
  pick(items) {
    return items[Math.floor(this.next() * items.length)];
  }
  shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const t = items[i];
      items[i] = items[j];
      items[j] = t;
    }
    return items;
  }
}

/** A 1-99 rating in deviations from average. */
const dev = (r) => (r - 50) / 10;

const POSITION_NAMES = ['', 'PG', 'SG', 'SF', 'PF', 'C'];

/** Bump whenever a change would make an old seed play out differently. Shared links carry it. */
const ENGINE_VERSION = 10;
