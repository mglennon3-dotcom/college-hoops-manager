"use strict";
/* School. Every program has one academic rating, team.academics: how good the school is and how much it asks of its players.
   Every player has p.grades, how good a student he is. Both run 1-99 with 50 as ordinary. Grades come out before Christmas and
   in the spring. Somebody who fails can't play until he has put it right: state.failed is player id -> the first day he can. */
const ACADEMICS = {
  spread: 13, conference: { 'ivory-tower': 36 },
  /** Students: how much they differ, and how much better they are at a demanding school and with a good head for the game. */
  student: 10, fits: 0.2, iq: 0.15,
  /** Day of the warnings, and of the grades. Days count from the first Monday of November. */
  warn: 21, grades: 46,
  /** Log odds of failing a term for an ordinary student at an ordinary school, then per ten points of the school's and his own, and with a tutor. */
  fail: -3.9, school: 0.35, own: 0.75, tutor: -1.6, tutors: 4,
  /** Share of failures that cost the rest of the season, and days until a make-up course counts for the others. Springs fail fewer: there's summer school. */
  serious: 0.3, makeUp: 28, spring: 0.5,
  /** Most players one school loses at once, and how many it needs left. */
  most: 2, left: 9,
  /** Chances that put a player on the list of those to watch, and in danger. */
  shaky: 0.05, danger: 0.14,
  /** How strongly those who care look at it: points of rating for the whole range a recruit sees, and happiness points at most. */
  range: 60, happy: 6, transfer: 4,
};
const academicsOf = (t) => t.academics ?? 50;
function addAcademics(league) {
  for (const t of league.teams) t.academics ??= clamp(Math.round(50 + (ACADEMICS.conference[t.conferenceId] ?? 0) + new Rng(`academics|${league.seed}|${t.id}`).normal(0, ACADEMICS.spread)), 1, 99);
  for (const t of league.teams) for (const p of t.players) addGrades(league.seed, p, t);
  return league;
}
/** `t` is the school he's at already, for players who didn't come through recruiting. */
function addGrades(seed, p, t = null) { const A = ACADEMICS; p.grades ??= clamp(Math.round(50 + A.iq * ((p.ratings.iq ?? 50) - 50) + (t ? A.fits * (academicsOf(t) - 50) : 0) + (p.cares === 'academics' ? 12 : 0) + new Rng(`grades|${seed}|${p.id}`).normal(0, A.student)), 1, 99); return p; }
/** Chance he fails a term. */
const failChance = (t, p, tutored = false) => logistic(ACADEMICS.fail + ACADEMICS.school * dev(academicsOf(t)) - ACADEMICS.own * dev(p.grades ?? 50) + (tutored ? ACADEMICS.tutor : 0));
/**
 * A term's grades for the whole country. Returns {player id: first day he can play}. `tutored` are ids with a tutor, `skip` ids who are
 * failing already. After a fall term most are back in a few weeks; after a spring one they sit until the next fall grades.
 */
function termGrades(league, seed, term, tutored = [], skip = {}) {
  const A = ACADEMICS, out = {};
  for (const t of league.teams) {
    const rng = new Rng(`term|${seed}|${t.id}|${term}`), failed = [];
    for (const p of t.players) { const roll = rng.next(), bad = rng.chance(A.serious); if (!p.sits && !(p.id in skip) && roll < failChance(t, p, tutored.includes(p.id)) * (term === 'spring' ? A.spring : 1)) failed.push([p, bad]); }
    for (const [p, bad] of failed.slice(0, Math.max(0, Math.min(A.most, t.players.length - A.left)))) out[p.id] = term === 'spring' ? A.grades : bad ? 999 : A.grades + A.makeUp;
  }
  return out;
}
const cantPlay = (state, id, day) => (state.failed?.[id] ?? -1) > day;
/** What it's worth to somebody who cares about it, from -1 to 1. */
const academicPull = (t) => clamp((academicsOf(t) - 50) / (ACADEMICS.range / 2), -1, 1);
