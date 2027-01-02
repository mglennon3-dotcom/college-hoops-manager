"use strict";
/* What the tactics sliders are worth in a matchup, and how well a team knows its offense and defense.
   A slider is only as good as its fit: the kinds of players on the floor for both teams decide which way it should go.
   Nothing here asks for a rating, so a weak team can be as well suited to a setting as a strong one. */
/**
 * How each archetype leans on a slider, from -1 to 1. `own` is your five, `theirs` the five you're up against, where a plus
 * means it helps you to turn the slider up.
 */
const DIAL_LEANS = {
  pace: {
    own: { slasher: 1, shotCreator: 0.7, pest: 0.7, scoringGuard: 0.5, twoWay: 0.3, rimProtector: 0.2, sharpshooter: 0.2, glassCleaner: -0.4, stretchBig: -0.4, bruiser: -0.9, postScorer: -1 },
    theirs: { bruiser: 0.5, postScorer: 0.5, stretchBig: 0.3, glassCleaner: 0.1, slasher: -0.5, shotCreator: -0.4, pest: -0.4, scoringGuard: -0.2 },
  },
  pressure: {
    own: { pest: 1, twoWay: 0.6, threeAndD: 0.6, rimProtector: 0.5, slasher: 0.2, shotCreator: -0.4, scoringGuard: -0.4, stretchFour: -0.5, stretchBig: -0.6, postScorer: -0.7, sharpshooter: -0.7 },
    theirs: { floorGeneral: -1, pointForward: -0.9, scoringGuard: -0.4, shotCreator: -0.3, pest: 0.3, sharpshooter: 0.4, threeAndD: 0.5, bruiser: 0.4, postScorer: 0.3 },
  },
  crashBoards: {
    own: { glassCleaner: 1, bruiser: 1, rimProtector: 0.5, slasher: 0.3, postScorer: 0.2, sharpshooter: -0.5, stretchFour: -0.8, stretchBig: -0.9 },
    theirs: { stretchFour: 0.5, stretchBig: 0.5, sharpshooter: 0.2, glassCleaner: -0.5, bruiser: -0.5, slasher: -0.4, pest: -0.3 },
  },
  threes: {
    own: { sharpshooter: 1, stretchBig: 0.9, stretchFour: 0.8, threeAndD: 0.7, scoringGuard: 0.2, pointForward: -0.3, pest: -0.4, glassCleaner: -0.4, rimProtector: -0.4, postScorer: -0.6, bruiser: -0.8, slasher: -0.9 },
    theirs: { rimProtector: 0.6, bruiser: 0.4, glassCleaner: 0.2, threeAndD: -0.5, twoWay: -0.5, pest: -0.4 },
  },
  stars: {
    own: { shotCreator: 1, scoringGuard: 0.9, postScorer: 0.9, slasher: 0.4, twoWay: -0.3, threeAndD: -0.4, glassCleaner: -0.3, floorGeneral: -0.6, pointForward: -0.6 },
    theirs: { sharpshooter: 0.4, postScorer: 0.3, scoringGuard: 0.2, threeAndD: -0.5, twoWay: -0.5, pest: -0.3, rimProtector: -0.3 },
  },
};
const DIAL_KEYS = Object.keys(DIAL_LEANS);
/** What an ordinary matchup adds up to, and how far they spread, so that a fit of 1 is an ordinary good one. */
const DIAL_USUAL = Object.fromEntries(DIAL_KEYS.map((k) => {
  let middle = 0, spread = 0;
  for (const side of ['own', 'theirs']) for (let pos = 1; pos <= 5; pos++) {
    let m = 0, sq = 0, all = 0;
    for (const id of archetypesAt(pos)) { const at = ARCHETYPES[id].at[pos], x = DIAL_LEANS[k][side][id] ?? 0; m += at * x; sq += at * x * x; all += at; }
    middle += m / all; spread += sq / all - (m / all) * (m / all);
  }
  return [k, [middle, Math.sqrt(spread)]];
}));
/** How well turning each slider up suits `us` against `them`, both lists of five with archetypes: about -2 to 2, and 0 for an even one. */
function dialFits(us, them) {
  return Object.fromEntries(DIAL_KEYS.map((k) => {
    let sum = -DIAL_USUAL[k][0];
    for (const s of us) sum += DIAL_LEANS[k].own[s.archetype] ?? 0;
    for (const s of them) sum += DIAL_LEANS[k].theirs[s.archetype] ?? 0;
    return [k, clamp(sum / DIAL_USUAL[k][1], -2, 2)];
  }));
}
/** What's behind a fit: the archetypes on each side that pull hardest the way it points. */
function dialReasons(k, us, them, up) {
  const pull = (five, side) => [...new Set(five.map((s) => s.archetype))].map((id) => [id, (up ? 1 : -1) * (DIAL_LEANS[k][side][id] ?? 0)]).filter((x) => x[1] >= 0.4).sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => ARCHETYPES[x[0]].name);
  return { own: pull(us, 'own'), theirs: pull(them, 'theirs') };
}
/** Rival coaches move their usual settings this much toward what the matchup asks for. Your staff starts from the middle. */
const DIAL_LEAN = { pace: 0.6, pressure: 0.6, crashBoards: 0.6, threes: 0.3, stars: 0.6 };

/* ---------- knowing an offense or defense ---------- */
/** 0 to 100. `fresh` is a style nobody has run, `usual` what a team has run before; then shares learned in a game, lost in a game without it, and kept over a summer with nobody or everybody back. */
const KNOWING = { fresh: 20, usual: 72, game: 0.06, fade: 0.01, summer: [0.35, 0.95] };
const usualKnown = (team) => ({ offense: { [team.packages.offense]: KNOWING.usual }, defense: { [team.packages.defense]: KNOWING.usual } });
/** How well a team knows a style. `known` is what it has learned: season.known[team.id] during a season, team.known over the summer. */
const knows = (team, kind, id, known = team.known) => known?.[kind]?.[id] ?? (!known && team.packages[kind] === id ? KNOWING.usual : KNOWING.fresh);
/** What a team knows after a game with `run`: that offense and defense sink in, and anything else fades. */
function learnPackages(team, run, known = team.known) {
  const next = {}, from = known ?? usualKnown(team);
  for (const kind of ['offense', 'defense']) {
    const all = (next[kind] = { ...from[kind] }), id = run[kind]; all[id] ??= KNOWING.fresh;
    for (const x in all) {
      all[x] = Math.round(100 * (x === id ? all[x] + KNOWING.game * (100 - all[x]) : all[x] - KNOWING.fade * (all[x] - KNOWING.fresh))) / 100;
      if (x !== id && all[x] < KNOWING.fresh + 1) delete all[x];
    }
  }
  return next;
}
/** Over a summer a team forgets what the players who left knew. `back` is the share of last year's minutes that returns. */
function forgetPackages(known, back) {
  const [none, all] = KNOWING.summer, keep = none + (all - none) * clamp(back, 0, 1);
  return Object.fromEntries(['offense', 'defense'].map((kind) => [kind, Object.fromEntries(Object.entries(known[kind]).map(([x, v]) => [x, Math.round(100 * (KNOWING.fresh + keep * (v - KNOWING.fresh))) / 100]))]));
}
/** What a game needs to know: [offense, defense], or everything they know by id for a coach who might change during it. */
const knownFor = (team, run, all, known) => { const at = (kind, id) => Math.round(knows(team, kind, id, known)); return all ? { offense: Object.fromEntries(OFFENSE_IDS.map((id) => [id, at('offense', id)])), defense: Object.fromEntries(DEFENSE_IDS.map((id) => [id, at('defense', id)])) } : [at('offense', run.offense), at('defense', run.defense)]; };
/** About what a step of a slider is worth for each point of fit, and knowing a style 100 better, in points a game. Measured over 28,000 games. */
const TACTIC_POINTS = { dial: 0.55, known: 3.9 };
