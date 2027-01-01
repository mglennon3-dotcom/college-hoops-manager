import { simulateGame, type GameOptions } from './game.ts';
import { followTrainer, HealthReport, type Availability, type PlayHurt } from './injuries.ts';
import { powerRatings, type PowerRatings } from './ratings.ts';
import { Rng } from './rng.ts';
import { MENS_RULES, type Rules } from './rules.ts';
import { buildSchedule } from './schedule.ts';
import {
  conferenceTournament, nationalTournament, selectionScores, type Tournament,
} from './tournament.ts';
import type { Condition, GameResult, Injury, League, Team } from './types.ts';

export type GameKind = 'nonconference' | 'conference' | 'conferenceTournament' | 'nationalTournament';

export interface GameRecord {
  /** Replays this game exactly with simulateGame, given the same `out` and `conditions`. */
  seed: string;
  /** Ids of players who missed it, and what others were carrying. */
  out: string[];
  conditions: [playerId: string, condition: Condition][];
  kind: GameKind;
  home: string;
  away: string;
  /** Days since the season opened. */
  day: number;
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
  /** Every injury that cost time, in games and practices, with the day it happened. */
  injuries: (Injury & { day: number; practice: boolean })[];
  /** Who was hurt when the national tournament field was picked. */
  healthAtSelection: HealthReport;
}

function addAvailability(into: Availability, from: Availability): void {
  for (const id of from.out) into.out.add(id);
  for (const [id, c] of from.conditions) into.conditions.set(id, c);
}

/** Days since the season opened. */
const CALENDAR = {
  /** First day; each round is a day later. */
  conferenceTournament: 127,
  national: {
    'Play-In': 135, 'First Round': 137, 'Second Round': 139, 'Regional Semifinal': 144,
    'Regional Final': 146, 'National Semifinal': 152, 'National Championship': 154,
  } as Record<string, number>,
} as const;

export interface SeasonOptions {
  seed: string;
  rules?: Rules;
  /** Whether a hurt player who could go should play. Defaults to following the trainer. */
  playHurt?: PlayHurt;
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

  const useStaff = !opts.without?.includes('staff');
  const health = opts.without?.includes('injuries') ? null : new HealthReport();
  const playHurt = opts.playHurt ?? followTrainer;
  const healthRng = new Rng(`practice|${opts.seed}`);
  const injuries: SeasonResult['injuries'] = [];
  const lastDay = new Map<string, number>();

  /** Practice injuries since the last game, then who sits and who plays hurt today. */
  const availability = (day: number, ...pair: Team[]): Availability => {
    const today: Availability = { out: new Set(), conditions: new Map() };
    if (!health) return today;
    for (const team of pair) {
      const from = lastDay.get(team.id) ?? day - 7;
      for (const i of health.practice(healthRng, team, from, day, useStaff)) injuries.push({ ...i, day, practice: true });
      lastDay.set(team.id, day);
      addAvailability(today, health.availability(team, day, playHurt));
    }
    return today;
  };

  const play = (kind: GameKind, home: string, away: string, neutral: boolean, day: number): string => {
    const seed = `${opts.seed}|g${games.length}`;
    const today = availability(day, teams.get(home)!, teams.get(away)!);
    const result = simulateGame(teams.get(home)!, teams.get(away)!, {
      seed, neutral, rules, without: opts.without, ...today,
    });
    for (const { period: _period, clock: _clock, ...injury } of result.injuries) {
      if (injury.severity === 'knock') continue;
      health?.add(injury, day);
      injuries.push({ ...injury, day, practice: false });
    }
    const record: GameRecord = {
      seed, kind, home, away, day, neutral, out: [...today.out], conditions: [...today.conditions],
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

  for (const f of buildSchedule(league, opts.seed)) play(f.kind, f.home, f.away, f.neutral, f.day);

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
    champions.set(c.id, conferenceTournament(order, (a, b, round) => {
      const [host, guest] = order.indexOf(a) < order.indexOf(b) ? [a, b] : [b, a];
      return play('conferenceTournament', host, guest, !c.campusTournament, CALENDAR.conferenceTournament + round);
    }));
  }

  const ratings = powerRatings(ids, games);
  const scores = selectionScores(ids, games, ratings, rng);
  const healthAtSelection = new HealthReport(health?.cases);
  const tournament = nationalTournament(
    league, [...champions.values()], scores, (a, b, round) => play('nationalTournament', a, b, true, CALENDAR.national[round]!),
  );
  return { games, records, standings, champions, ratings, tournament, injuries, healthAtSelection };
}

/** Selects, seeds and plays the national tournament again after the same season. */
export function replayTournament(
  league: League, season: SeasonResult, seed: string, rules: Rules = MENS_RULES,
): Tournament {
  const teams = new Map(league.teams.map((t) => [t.id, t]));
  const before = season.games.filter((g) => g.kind !== 'nationalTournament');
  const scores = selectionScores([...teams.keys()], before, season.ratings, new Rng(`selection|${seed}`));
  const health = new HealthReport(season.healthAtSelection.cases);
  let n = 0;
  return nationalTournament(league, [...season.champions.values()], scores, (a, b, round) => {
    const home = teams.get(a)!, away = teams.get(b)!;
    const day = CALENDAR.national[round]!;
    const today = health.availability(home, day, followTrainer);
    addAvailability(today, health.availability(away, day, followTrainer));
    const g = simulateGame(home, away, { seed: `${seed}|t${n++}`, neutral: true, rules, ...today });
    for (const injury of g.injuries) health.add(injury, day);
    return g.home.score > g.away.score ? a : b;
  });
}
