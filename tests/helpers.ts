import { generateLeague, type StatLine } from '../src/sim/index.ts';

export const league = generateLeague('test');
export const STAT_KEYS: (keyof StatLine)[] = [
  'pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf',
];
/** A deterministic spread of pairings across the whole league, mismatches included. */
export function pairing(i: number) {
  const n = league.teams.length;
  const home = league.teams[(i * 37) % n]!;
  const away = league.teams[(i * 101 + 1 + (i % 7)) % n]!;
  return home.id === away.id ? { home, away: league.teams[(i * 37 + 1) % n]! } : { home, away };
}
