"use strict";
/* Archetypes, the physical and mental ratings, and how well five players go together.
   An archetype moves a player's ratings around his position's usual shape without changing his overall.
   The newer ratings (strength athleticism speed iq versatility) act only on things no older rating covers;
   see TUNING.skills in rules.js. */
const ARCHETYPES = {
  floorGeneral: { name: 'Floor General', at: { 1: 0.4 }, what: 'Runs the offense and sets up everyone else',
    shift: { pass: 0.7, handle: 0.35, discipline: 0.2, three: -0.1, rim: -0.3, usage: -0.4 }, body: { iq: 0.6, strength: -0.1 } },
  scoringGuard: { name: 'Scoring Guard', at: { 1: 0.35 }, what: 'Looks for his own shot first',
    shift: { rim: 0.35, mid: 0.35, three: 0.35, drawFoul: 0.3, usage: 0.6, pass: -0.45, perimeterD: -0.3, threeTendency: 0.2 }, body: { speed: 0.2, iq: -0.2 } },
  pest: { name: 'Defensive Pest', at: { 1: 0.25 }, what: 'Hounds the ball and lives on steals',
    shift: { steal: 0.8, perimeterD: 0.6, interiorD: 0.1, three: -0.35, mid: -0.3, usage: -0.4, discipline: -0.2 }, body: { speed: 0.5, athleticism: 0.2 } },
  sharpshooter: { name: 'Sharpshooter', at: { 2: 0.36 }, what: 'Spaces the floor and punishes open looks',
    shift: { three: 0.75, ft: 0.4, threeTendency: 0.7, rim: -0.45, drawFoul: -0.3, perimeterD: -0.2, handle: -0.1 }, body: { athleticism: -0.3, strength: -0.2, iq: 0.2 } },
  slasher: { name: 'Slasher', at: { 2: 0.32 }, what: 'Gets to the rim and to the line',
    shift: { rim: 0.7, drawFoul: 0.5, handle: 0.2, three: -0.5, threeTendency: -0.7, usage: 0.2 }, body: { athleticism: 0.5, speed: 0.4, iq: -0.2 } },
  twoWay: { name: 'Two-Way Guard', at: { 2: 0.32 }, what: 'Solid at both ends, guards the other team’s best',
    shift: { perimeterD: 0.45, interiorD: 0.2, steal: 0.25, defReb: 0.1, usage: -0.3, rim: -0.15, mid: -0.15 }, body: { strength: 0.3, versatility: 0.4 } },
  threeAndD: { name: '3-and-D Wing', at: { 3: 0.42 }, what: 'Guards wings, makes open threes, needs few touches',
    shift: { three: 0.45, perimeterD: 0.5, threeTendency: 0.5, steal: 0.1, handle: -0.4, pass: -0.3, mid: -0.3, usage: -0.5, rim: -0.2 }, body: { versatility: 0.4 } },
  shotCreator: { name: 'Shot Creator', at: { 3: 0.34 }, what: 'Makes something out of nothing',
    shift: { mid: 0.6, handle: 0.35, rim: 0.25, usage: 0.6, drawFoul: 0.2, perimeterD: -0.35, interiorD: -0.2, defReb: -0.2 }, body: { athleticism: 0.3, speed: 0.2 } },
  pointForward: { name: 'Point Forward', at: { 3: 0.24, 4: 0.22 }, what: 'A forward who runs the offense',
    shift: { pass: 0.9, handle: 0.6, three: -0.25, rim: -0.1, threeTendency: -0.2, interiorD: -0.1, offReb: -0.1 }, body: { iq: 0.5, versatility: 0.5 } },
  stretchFour: { name: 'Stretch Four', at: { 4: 0.42 }, what: 'Pulls a big defender out to the line',
    shift: { three: 0.8, threeTendency: 1, ft: 0.3, offReb: -0.5, interiorD: -0.35, block: -0.2, rim: -0.2 }, body: { strength: -0.3, speed: 0.1 } },
  bruiser: { name: 'Bruiser', at: { 4: 0.36 }, what: 'Owns the paint by force',
    shift: { rim: 0.35, offReb: 0.5, defReb: 0.3, interiorD: 0.35, drawFoul: 0.2, three: -0.6, threeTendency: -0.8, handle: -0.3, perimeterD: -0.3 }, body: { strength: 0.8, speed: -0.4 } },
  rimProtector: { name: 'Rim Protector', at: { 5: 0.3 }, what: 'Erases mistakes at the basket',
    shift: { block: 0.7, interiorD: 0.5, three: -0.2, mid: -0.4, handle: -0.2, usage: -0.4, pass: -0.1, rim: -0.1 }, body: { athleticism: 0.5 } },
  postScorer: { name: 'Post Scorer', at: { 5: 0.26 }, what: 'Throw him the ball on the block',
    shift: { rim: 0.5, mid: 0.5, drawFoul: 0.4, usage: 0.6, block: -0.4, perimeterD: -0.2, interiorD: -0.25 }, body: { strength: 0.5, athleticism: -0.2 } },
  stretchBig: { name: 'Stretch Big', at: { 5: 0.18 }, what: 'A center who shoots threes',
    shift: { three: 1.2, threeTendency: 1.6, ft: 0.5, offReb: -0.45, block: -0.25, interiorD: -0.2, rim: -0.15 }, body: { strength: -0.4, iq: 0.3 } },
  glassCleaner: { name: 'Glass Cleaner', at: { 5: 0.26 }, what: 'Every miss is his',
    shift: { offReb: 0.45, defReb: 0.45, usage: -0.3, three: -0.1, mid: -0.3, pass: -0.1, handle: -0.1 }, body: { strength: 0.3, athleticism: 0.2 } },
};
const ARCHETYPE_IDS = Object.keys(ARCHETYPES);
/** The ratings that matter most to an archetype, best first: the ones he is made to be good at. */
const ARCHETYPE_KEYS = Object.fromEntries(ARCHETYPE_IDS.map((id) => [id, Object.entries({ ...ARCHETYPES[id].shift, ...ARCHETYPES[id].body })
  .filter(([k, v]) => v >= 0.3 && k !== 'usage' && k !== 'threeTendency').sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k)]));
const archetypesAt = (position) => ARCHETYPE_IDS.filter((id) => ARCHETYPES[id].at[position]);
/** Usual shape by position, as in league.js, for the newer ratings. */
const BODY_SHAPE = {
  strength: [-0.8, -0.5, 0, 0.5, 0.9], athleticism: [0, 0.1, 0.15, 0, -0.15], speed: [0.8, 0.5, 0.1, -0.4, -0.9],
  iq: [0.25, 0, 0, 0, 0], versatility: [-0.2, 0.1, 0.45, 0.1, -0.45],
};
const BODY_KEYS = Object.keys(BODY_SHAPE);
const SKILL_MAKING = {
  bodySpread: 0.75, bodyTalent: 0.08,
  /** Archetypes explain part of why players differ, so a player's own quirks shrink to leave room for them. */
  quirks: 0.7, tendencyQuirks: 0.3, shift: 0.92, tendencyShift: 0.5,
};
/** Each position's shifts, adjusted so that no archetype changes a player's overall and the position's average stays put. */
const ARCHETYPE_SHIFTS = Object.fromEntries([1, 2, 3, 4, 5].map((pos) => {
  const ids = archetypesAt(pos), keys = [...new Set(ids.flatMap((id) => Object.keys(ARCHETYPES[id].shift)))];
  const even = Object.fromEntries(ids.map((id) => {
    const s = ARCHETYPES[id].shift;
    let sum = 0, weights = 0;
    for (const k in OVERALL_WEIGHT) { sum += OVERALL_WEIGHT[k] * (s[k] ?? 0); weights += OVERALL_WEIGHT[k]; }
    return [id, Object.fromEntries([...new Set([...keys, ...Object.keys(OVERALL_WEIGHT)])].map((k) => [k, (s[k] ?? 0) - (OVERALL_WEIGHT[k] ? sum / weights : 0)]))];
  }));
  const total = ids.reduce((t, id) => t + ARCHETYPES[id].at[pos], 0);
  const center = (k) => ids.reduce((t, id) => t + ARCHETYPES[id].at[pos] * even[id][k], 0) / total;
  return [pos, Object.fromEntries(ids.map((id) => [id, Object.fromEntries(Object.keys(even[id]).map((k) => [k, even[id][k] - center(k)]))]))];
}));
function rollArchetype(rng, position) {
  const ids = archetypesAt(position);
  let roll = rng.next() * ids.reduce((t, id) => t + ARCHETYPES[id].at[position], 0);
  for (const id of ids) { roll -= ARCHETYPES[id].at[position]; if (roll < 0) return id; }
  return ids.at(-1);
}
/** The archetype a player's ratings look most like, for his position and ability. */
function readArchetype(p) {
  const talent = (p.overall - 50) / 10, off = (k) => dev(p.ratings[k]) - (SHAPE[k]?.[p.position - 1] ?? 0) - (TALENT_LOAD[k] ?? 0) * talent;
  let best = null, top = -Infinity;
  for (const [id, shift] of Object.entries(ARCHETYPE_SHIFTS[p.position])) {
    // Closest profile: distance to what this archetype would look like.
    let score = 0;
    for (const k in shift) score += 2 * shift[k] * off(k) - shift[k] * shift[k];
    if (score > top) { top = score; best = id; }
  }
  return best;
}
/** Bends a new player towards an archetype, before the newer ratings are added. */
function shapePlayer(rng, p) {
  p.archetype = rollArchetype(rng, p.position);
  const shift = ARCHETYPE_SHIFTS[p.position][p.archetype];
  const M = SKILL_MAKING, talent = (p.overall - 50) / 10;
  for (const k of SKILLS) {
    const usual = SHAPE[k][p.position - 1] + TALENT_LOAD[k] * talent, tendency = k === 'threeTendency';
    p.ratings[k] = toRating(usual + (tendency ? M.tendencyQuirks : M.quirks) * (dev(p.ratings[k]) - usual) + (tendency ? M.tendencyShift : M.shift) * (shift[k] ?? 0));
  }
  p.ratings.usage = clamp(Math.round(p.ratings.usage + 10 * (shift.usage ?? 0)), 1, 99);
  p.overall = overallOf(p.ratings, p.position);
}
/** Gives every player his archetype and newer ratings, from their own random stream. Older ratings don't change. */
function addSkills(league) {
  for (const team of league.teams) for (const p of team.players) addSkillsTo(league.seed, p);
  return league;
}
function addSkillsTo(seed, p) {
  const rng = new Rng(`skills|${seed}|${p.id}`);
  p.archetype ??= readArchetype(p);
  addFrame(seed, p);
  const body = ARCHETYPES[p.archetype].body;
  for (const k of BODY_KEYS)
    p.ratings[k] = clamp(Math.round(50 + 10 * (BODY_SHAPE[k][p.position - 1] + (body[k] ?? 0) + SKILL_MAKING.bodyTalent * (p.overall - 50) / 10
      + 0.1 * (GROWTH.yearly[k] ?? 0) * (p.year - 2.5) + rng.normal(0, SKILL_MAKING.bodySpread))), 1, 99);
}

/* ---------- five players together ---------- */
const SPACERS = ['sharpshooter', 'threeAndD', 'stretchFour', 'stretchBig'], INSIDE = ['slasher', 'postScorer'], PASSERS = ['floorGeneral', 'pointForward'];
/** What a usual five scores, so that an ordinary group comes out at zero. */
const CHEMISTRY_USUAL = { offense: 0.06, defense: 0.05 };
/** Who can bring the ball up, who rebounds, and who defends the paint. */
const HANDLERS = ['floorGeneral', 'scoringGuard', 'pointForward', 'shotCreator'], REBOUNDERS = ['bruiser', 'glassCleaner'], PAINT = ['rimProtector', 'bruiser', 'glassCleaner'];
/** Names of the archetypes among `ids` that these players have: "Bruiser and Glass Cleaner". */
const archetypesIn = (five, ids) => andList([...new Set(five.map((s) => s.archetype))].filter((id) => ids.includes(id)).map((id) => ARCHETYPES[id].name));
const andList = (list, and = 'and') => (list.length < 3 ? list.join(` ${and} `) : `${list.slice(0, -1).join(', ')} ${and} ${list.at(-1)}`);
/**
 * How the five on the floor go together: {offense, defense, notes: [{good, side, text}]}. The numbers are added to
 * package fit, in deviations. Only archetypes count: ratings already decide how well each player does his job.
 * With `roles` off it is as it was in older games, which also asked for ratings (handle, defReb and block, in deviations).
 */
function chemistry(five, roles = true) {
  const count = (ids) => five.filter((s) => ids.includes(s.archetype)).length, has = (ids) => count(ids) > 0, your = (ids) => `Your ${archetypesIn(five, ids)}`;
  const many = (ids) => new Set(five.map((s) => s.archetype).filter((id) => ids.includes(id))).size > 1;
  const notes = [];
  let offense = 0, defense = 0;
  const say = (side, value, text) => { if (side === 'offense') offense += value; else defense += value; notes.push({ good: value > 0, side, text }); };
  const spacers = count(SPACERS), inside = count(INSIDE), stoppers = ['twoWay', 'threeAndD', 'pest'], wantBall = ['scoringGuard', 'shotCreator', 'postScorer'];
  if (inside && spacers >= 2) say('offense', 0.35, `${your(SPACERS)}${many(SPACERS) ? '' : 's'} open up the paint for your ${archetypesIn(five, INSIDE)}`);
  if (inside && !spacers) say('offense', -0.45, `${your(INSIDE)} will see a crowded paint: there are no shooters to spread the floor`);
  if (count(['postScorer', 'bruiser']) >= 2) say('offense', -0.3, 'Two big men want the same spot in the paint');
  if (spacers && has(PASSERS)) say('offense', 0.25, `${your(PASSERS)} can find your open shooters`);
  if (roles ? !has(HANDLERS) : !five.some((s) => s.handle >= 0.6)) say('offense', -0.6, 'Nobody here is made to run the offense: try a Floor General, Scoring Guard, Point Forward or Shot Creator');
  if (roles && has(PASSERS)) say('offense', 0.05, `You have a ${archetypesIn(five, PASSERS)} to run the offense`);
  if (count(wantBall) >= 3) say('offense', -0.35, `Too many players want the ball: ${count(wantBall)} are scorers first`);
  if (roles) {
    if (has(REBOUNDERS)) say('defense', 0.15, `You have a ${archetypesIn(five, REBOUNDERS)} to rebound`);
    else say('defense', -0.15, 'Nobody here is made to rebound: try a Bruiser or Glass Cleaner');
    if (has(['rimProtector'])) say('defense', 0.15, 'You have a Rim Protector to guard the basket');
    else if (!has(PAINT)) say('defense', -0.3, 'Nobody here is made to defend the paint: try a Rim Protector, Bruiser or Glass Cleaner');
  } else {
    if (!five.some((s) => s.defReb >= 0.6)) say('defense', -0.5, 'No good rebounder');
    if (!five.some((s) => s.block >= 0.6)) say('defense', -0.45, 'Nobody protects the rim');
  }
  if (has(['pest']) && has(['rimProtector'])) say('defense', 0.35, 'Your Defensive Pest can go for steals with a Rim Protector behind him');
  if (count(stoppers) >= 2) say('defense', 0.25, `${count(stoppers)} players made to guard the perimeter: ${archetypesIn(five, stoppers)}`);
  return { offense: offense - (roles ? CHEMISTRY_USUAL.offense : 0), defense: defense - (roles ? CHEMISTRY_USUAL.defense : 0), notes };
}
/** Fit for having players made for a package: each one adds a little, and the usual number of them adds nothing. */
const SUIT = 0.14;
function suitFit(five, plan) {
  if (!plan.suits) return 0;
  let usual = 0;
  for (const id of plan.suits) for (const pos in ARCHETYPES[id].at) usual += ARCHETYPES[id].at[pos];
  return SUIT * (five.filter((s) => plan.suits.includes(s.archetype)).length - usual);
}
