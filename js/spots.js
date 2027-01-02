"use strict";
/* Positions: how comfortable each player is at all five, and who plays where when five are on the floor.
   p.wingspan  inches
   p.spots     what he's learned: position -> comfort gained by playing and practicing there (never at his own position)
   Comfort runs 1-99. At his own position a player is at home; elsewhere it comes from his size, wingspan, strength, speed,
   athleticism, ball skills, range, what he can defend and versatility, plus what he's learned. */
const SPOTS = {
  home: 95,
  /** Comfort lost by moving one, two, three or four positions away. */
  steps: [0, 18, 42, 66, 84],
  /** Per inch too small for a bigger position, counting half of extra wingspan, and per deviation of the skills that position asks for. */
  small: 4, skills: 8, versatility: 4, athletic: 3,
  most: 92, least: 5,
  /** Rating points lost on everything he does: for every point of comfort under `fine`, and more for every point under `lost`. */
  fine: 78, cost: 0.14, lost: 50, lostCost: 0.2,
  /** Learning: comfort per hour on the floor there, per check during the season for someone practicing it, and for a summer of it. */
  hour: 1.6, check: 4, summer: 9, mostLearned: 40, teaching: 0.2, quick: 0.12, practicing: 3,
  /** Good enough to be used there by the staff without being asked. */
  ready: 66,
  /** Wingspan over height, in inches. */
  reach: [4, 1.9],
};
/** What each position asks of someone who moves there, as [rating, weight]. */
const SPOT_NEEDS = {
  1: [['handle', 1.2], ['pass', 1], ['speed', 0.8], ['three', 0.5], ['perimeterD', 0.6]], 2: [['handle', 0.7], ['three', 0.8], ['speed', 0.7], ['perimeterD', 0.9]], 3: [['three', 0.7], ['perimeterD', 0.8], ['athleticism', 0.5], ['defReb', 0.3]],
  4: [['strength', 0.8], ['interiorD', 0.8], ['defReb', 0.6]], 5: [['strength', 1], ['interiorD', 1], ['defReb', 0.7], ['block', 0.5]],
};
const spotShape = (k, pos) => (SHAPE[k] ?? BODY_SHAPE[k])[pos - 1];
/** Comfort at a position, 1-99. */
function comfortAt(p, pos) {
  if (pos === p.position) return SPOTS.home;
  const S = SPOTS, r = p.ratings, away = Math.abs(pos - p.position), up = pos > p.position;
  let sum = 0, weights = 0; for (const [k, w] of SPOT_NEEDS[pos]) { sum += w * clamp(dev(r[k] ?? 50) - spotShape(k, pos), -2.5, 2.5); weights += w; }
  const reach = (p.wingspan ?? p.heightInches + S.reach[0]) - p.heightInches - S.reach[0], short = up ? Math.max(0, HEIGHTS[pos - 1] - p.heightInches - 0.5 * reach - 1.2) : 0;
  return clamp(Math.round(S.home - S.steps[away] - S.small * short + S.skills * (sum / weights) + S.versatility * dev(r.versatility ?? 50) + S.athletic * (up ? 0 : dev(r.athleticism ?? 50)) + (p.spots?.[pos] ?? 0)), S.least, S.most);
}
const comfortOf = (p) => [1, 2, 3, 4, 5].map((pos) => comfortAt(p, pos));
/** Rating points he loses there. */
const spotCost = (comfort) => Math.max(0, SPOTS.fine - comfort) * SPOTS.cost + Math.max(0, SPOTS.lost - comfort) * SPOTS.lostCost;
/** What he plays like there: his skills weighed the way that position is, less what being out of place costs. */
const playsLike = (p, pos) => clamp(Math.round(overallOf(p.ratings, pos) - spotCost(comfortAt(p, pos))), 1, 99);
/** Where five players should line up to lose the least, as an order of their indexes from point guard to center. `cost[i][k]` is player i at position k. */
function bestSpots(cost) {
  const n = cost.length, order = [], used = Array(n).fill(false); let best = null, top = Infinity;
  const go = (k, sum) => {
    if (sum >= top) return; if (k === n) { top = sum; best = [...order]; return; }
    for (let i = 0; i < n; i++) if (!used[i]) { used[i] = true; order[k] = i; go(k + 1, sum + cost[i][k]); used[i] = false; }
  };
  go(0, 0); return best;
}
/** Five players in order of the positions they'd play. `pins` is player id -> the position the coach wants him at, and `comfort` can remember what comfortOf says. */
function lineUp(five, pins = {}, comfort = comfortOf) {
  const list = [...five].sort((a, b) => a.position - b.position || a.heightInches - b.heightInches); if (list.length !== 5 || (list.every((p, k) => p.position === k + 1) && !five.some((p) => pins[p.id]))) return list;
  return bestSpots(list.map((p) => comfort(p).map((c, k) => spotCost(c) + (pins[p.id] ? (pins[p.id] === k + 1 ? -50 : 50) : 0)))).map((i) => list[i]);
}
/** comfortOf for a while: each player is only worked out once. */
function rememberComfort() { const known = new Map(); return (p) => { if (!known.has(p)) known.set(p, comfortOf(p)); return known.get(p); }; }
/** The five who'd be best wherever they play, point guard to center: nobody at a position he can't handle if that can be helped. */
function bestAnywhere(players) {
  const at = players.map((p) => comfortOf(p).map((c, k) => playsLike(p, k + 1) - (c < 50 ? 15 : 0))), top = [0, 1, 2, 3, 4].map((k) => Math.max(...at.map((x) => x[k]))), used = new Set(), pick = []; let best = null, most = -Infinity;
  const go = (k, sum) => {
    if (k === 5) { if (sum > most) { most = sum; best = [...pick]; } return; } let room = 0; for (let j = k; j < 5; j++) room += top[j]; if (sum + room <= most) return;
    for (const i of players.map((_, j) => j).sort((a, b) => at[b][k] - at[a][k])) if (!used.has(i)) { used.add(i); pick[k] = i; go(k + 1, sum + at[i][k]); used.delete(i); }
  };
  if (players.length >= 5) go(0, 0); return best?.map((i) => players[i]) ?? null;
}
/** Gives a player his wingspan, from his own stream. */
function addFrame(seed, p) { p.wingspan ??= Math.round(p.heightInches + new Rng(`frame|${seed}|${p.id}`).normal(...SPOTS.reach)); return p; }
/** What time at other positions and practice teach, at a check during the season or over a summer. Returns {position: gained}. */
function learnSpots(p, { hours = {}, practicing = null, teaching = 50, summer = false }) {
  const S = SPOTS, out = {}, rate = (1 + S.teaching * dev(teaching)) * (1 + S.quick * dev(p.ratings.versatility ?? 50) + 0.06 * dev(p.ratings.iq ?? 50));
  for (const pos of [1, 2, 3, 4, 5]) {
    if (pos === p.position) continue; const had = p.spots?.[pos] ?? 0, by = Math.round(rate * (S.hour * (hours[pos] ?? 0) + (practicing === pos ? (summer ? S.summer : S.check) : 0)));
    const now = clamp(had + by, 0, S.mostLearned); if (now > had) { (p.spots ??= {})[pos] = now; out[pos] = now - had; }
  }
  return out;
}
/** Moves a player to a new natural position. What he knew of the old one stays with him. */
function movePosition(p, pos) {
  const from = p.position; p.position = pos; const { [pos]: _was, ...spots } = p.spots ?? {}; p.spots = { ...spots, [from]: Math.max(20, spots[from] ?? 0) };
  p.overall = overallOf(p.ratings, pos); p.archetype = readArchetype(p); p.hidden.potential = Math.max(p.overall, p.hidden.potential); return p;
}
