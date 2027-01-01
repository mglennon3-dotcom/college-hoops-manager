import { simulateGame, type GameOptions } from './game.ts';
import { powerRatings, type PowerRatings } from './ratings.ts';
import { Rng } from './rng.ts';
import { MENS_RULES, type Rules } from './rules.ts';
import { buildSchedule } from './schedule.ts';
import {
  conferenceTournament, nationalTournament, selectionScores, type Tournament,
} from './tournament.ts';
import type { GameResult, League } from './types.ts';

export type GameKind = 'nonconference' | 'conference' | 'conferenceTournament' | 'nationalTournament';

export interface GameRecord {
  /** Seed that replays this game exactly with simulateGame. */
  seed: string;
  kind: GameKind;
  home: string;
  away: string;
  neutral: boolean;
  homeScore: number;
  awayScore: number;
  overtimes: number;
  /** Average of the two teams' possessions. */
  possessions: number;
}

export interface TeamRecord {
  wins: number;
  losses: number;
  confWins: number;
  confLosses: number;
}

export interface SeasonResult {
  games: GameRecord[];
  records: Map<string, TeamRecord>;
  /** Conference id -> team ids, best first. */
  standings: Map<string, string[]>;
  /** Conference id -> winner of the conference tournament. */
  champions: Map<string, string>;
  /** As of selection, before the national tournament. */
  ratings: PowerRatings;
  tournament: Tournament;
}

export interface SeasonOptions {
  seed: string;
  rules?: Rules;
  /** Features to leave out, to measure what they change. */
  without?: GameOptions['without'];
  /** Called after every game with the full box score, which is not kept. */
  onGame?: (result: GameResult, record: GameRecord) => void;
}

export function simulateSeason(league: League, opts: SeasonOptions): SeasonResult {
  const rules = opts.rules ?? MENS_RULES;
  const teams = new Map(league.teams.map((t) => [t.id, t]));
  const ids = league.teams.map((t) => t.id);
  const games: GameRecord[] = [];
  const records = new Map<string, TeamRecord>(
    ids.map((id) => [id, { wins: 0, losses: 0, confWins: 0, confLosses: 0 }]),
  );

  const play = (kind: GameKind, home: string, away: string, neutral: boolean): string => {
    const seed = `${opts.seed}|g${games.length}`;
    const result = simulateGame(teams.get(home)!, teams.get(away)!, { seed, neutral, rules, without: opts.without });
    const record: GameRecord = {
      seed, kind, home, away, neutral,
      homeScore: result.home.score, awayScore: result.away.score, overtimes: result.overtimes,
      possessions: (result.home.possessions + result.away.possessions) / 2,
    };
    games.push(record);
    const homeWon = result.home.score > result.away.score;
    const winner = homeWon ? home : away;
    const w = records.get(winner)!;
    const l = records.get(homeWon ? away : home)!;
    w.wins++;
    l.losses++;
    if (kind === 'conference') { w.confWins++; l.confLosses++; }
    opts.onGame?.(result, record);
    return winner;
  };

  for (const f of buildSchedule(league, opts.seed)) play(f.kind, f.home, f.away, f.neutral);

  const rng = new Rng(`postseason|${opts.seed}`);
  const standings = new Map<string, string[]>();
  const champions = new Map<string, string>();
  for (const c of league.conferences) {
    const pct = (id: string): number => {
      const r = records.get(id)!;
      return r.confWins / (r.confWins + r.confLosses);
    };
    const coin = new Map(c.teamIds.map((id) => [id, rng.next()]));
    const order = [...c.teamIds].sort((a, b) =>
      pct(b) - pct(a) || records.get(b)!.wins - records.get(a)!.wins || coin.get(a)! - coin.get(b)!);
    standings.set(c.id, order);
    champions.set(c.id, conferenceTournament(order, (a, b) => {
      const [host, guest] = order.indexOf(a) < order.indexOf(b) ? [a, b] : [b, a];
      return play('conferenceTournament', host, guest, !c.campusTournament);
    }));
  }

  const ratings = powerRatings(ids, games);
  const scores = selectionScores(ids, games, ratings, rng);
  const tournament = nationalTournament(
    league, [...champions.values()], scores, (a, b) => play('nationalTournament', a, b, true),
  );
  return { games, records, standings, champions, ratings, tournament };
}

/** Selects, seeds and plays the national tournament again after the same season. */
export function replayTournament(
  league: League, season: SeasonResult, seed: string, rules: Rules = MENS_RULES,
): Tournament {
  const teams = new Map(league.teams.map((t) => [t.id, t]));
  const before = season.games.filter((g) => g.kind !== 'nationalTournament');
  const scores = selectionScores([...teams.keys()], before, season.ratings, new Rng(`selection|${seed}`));
  let n = 0;
  return nationalTournament(league, [...season.champions.values()], scores, (a, b) => {
    const g = simulateGame(teams.get(a)!, teams.get(b)!, { seed: `${seed}|t${n++}`, neutral: true, rules });
    return g.home.score > g.away.score ? a : b;
  });
}
