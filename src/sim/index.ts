/** The simulation library. Pure functions over plain data: no DOM, no Node, no clock, no Math.random. */
export { simulateGame, type GameOptions } from './game.ts';
export { generateLeague, rosterStrength } from './league.ts';
export { powerRatings, type PowerRatings } from './ratings.ts';
export { Rng } from './rng.ts';
export { MENS_RULES, type Rules } from './rules.ts';
export { buildSchedule, type Fixture } from './schedule.ts';
export { replayTournament, simulateSeason, type GameRecord, type SeasonResult, type TeamRecord } from './season.ts';
export type { FieldEntry, Tournament, TournamentGame } from './tournament.ts';
export * from './types.ts';

/** Bump whenever a change would make an old seed play out differently. Shared links carry it. */
export const ENGINE_VERSION = 1;
