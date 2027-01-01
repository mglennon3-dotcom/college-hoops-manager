/** The simulation library. Pure functions over plain data: no DOM, no Node, no clock, no Math.random. */
export { ACTIVE_STAFF_RATINGS, STAFF_JOBS, STAFF_LABELS, STAFF_RATINGS } from './staff.ts';
export {
  DEFENSES, DEFENSE_IDS, matchup, OFFENSES, OFFENSE_IDS, rankPackages, type DefenseId, type OffenseId,
} from './packages.ts';
export { simulateGame, type Feature, type GameOptions } from './game.ts';
export { generateLeague, rosterStrength } from './league.ts';
export {
  cautiousCoach, followTrainer, HealthReport, trainerAdvice, INJURY_TUNING, midseasonReport, type Availability, type HealthStatus, type PlayHurt,
} from './injuries.ts';
export { powerRatings, type PowerRatings } from './ratings.ts';
export { Rng } from './rng.ts';
export { MENS_RULES, type Rules } from './rules.ts';
export { buildSchedule, type Fixture } from './schedule.ts';
export { replayTournament, simulateSeason, type GameRecord, type SeasonResult, type TeamRecord } from './season.ts';
export type { FieldEntry, Tournament, TournamentGame } from './tournament.ts';
export * from './types.ts';

/** Bump whenever a change would make an old seed play out differently. Shared links carry it. */
export const ENGINE_VERSION = 3;
