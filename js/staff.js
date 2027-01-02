"use strict";
/* Coaching staffs. */

/** Every job's own ratings, in display order. All run 1-99 with 50 as the Division I average. */
const STAFF_RATINGS = {
  offense: ['playDesign', 'shootingInstruction', 'adjustments'],
  defense: ['scheme', 'opponentPrep', 'adjustments'],
  recruiting: ['talentEvaluation', 'potentialEvaluation', 'persuasion'],
  development: ['skillTeaching', 'youngPlayers', 'positionTraining'],
  strength: ['strength', 'athleticism', 'conditioning'],
  trainer: ['prevention', 'diagnosis', 'rehab'],
};
const STAFF_JOBS = Object.keys(STAFF_RATINGS);
const STAFF_LABELS = {
  offense: 'Offensive coordinator',
  defense: 'Defensive coordinator',
  recruiting: 'Recruiting coordinator',
  development: 'Player development coach',
  strength: 'Strength coach',
  trainer: 'Athletic trainer',
};
/**
 * Ratings that do something today, in games or over the summer. The rest wait for
 * playing out of position.
 */
const ACTIVE_STAFF_RATINGS = new Set([
  'offense.playDesign', 'offense.shootingInstruction', 'offense.adjustments',
  'defense.scheme', 'defense.opponentPrep', 'defense.adjustments',
  'strength.conditioning',
  'trainer.prevention', 'trainer.diagnosis', 'trainer.rehab',
  'development.skillTeaching', 'development.youngPlayers', 'strength.strength', 'strength.athleticism', 'recruiting.talentEvaluation', 'recruiting.potentialEvaluation', 'recruiting.persuasion',
]);
const STAFF_TUNING = {
  /** Better programs hire better people, but not reliably. Deviations per point of team quality. */
  programPull: 0.025,
  personSpread: 0.7,
  ratingSpread: 0.6,
  averageSalary: 120_000,
};
/** `quality` is the program's strength in points per 100 possessions. */
function makeStaff(rng, teamId, quality) {
  const staff = {};
  for (const job of STAFF_JOBS) {
    const level = STAFF_TUNING.programPull * quality + rng.normal(0, STAFF_TUNING.personSpread);
    const ratings = {};
    for (const key of STAFF_RATINGS[job]) {
      ratings[key] = clamp(Math.round(50 + 10 * (level + rng.normal(0, STAFF_TUNING.ratingSpread))), 1, 99);
    }
    const pay = STAFF_TUNING.averageSalary * exp(0.5 * level + 0.03 * quality + rng.normal(0, 0.15));
    staff[job] = {
      id: `${teamId}-${job}`,
      name: `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`,
      ratings,
      experience: clamp(Math.round(rng.normal(12 + 3 * level, 6)), 1, 40),
      salary: Math.round(pay / 5000) * 5000,
    };
  }
  return staff;
}
