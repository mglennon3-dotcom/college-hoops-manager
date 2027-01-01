import { logistic } from './mathx.ts';
import type { Rng } from './rng.ts';
import type { PowerRatings } from './ratings.ts';
import type { GameRecord } from './season.ts';
import type { League } from './types.ts';

/** Plays a tournament game and returns the winner's id. */
export type PlayGame = (a: string, b: string, round: string) => string;

export interface FieldEntry {
  teamId: string;
  seed: number;
  /** 0-3. Regions 0 and 3 meet in one semifinal, 1 and 2 in the other. */
  region: number;
  autoBid: boolean;
}

export interface TournamentGame {
  round: string;
  region: number | null;
  a: FieldEntry;
  b: FieldEntry;
  winner: string;
}

export interface Tournament {
  field: FieldEntry[];
  games: TournamentGame[];
  champion: string;
}

export const TOURNAMENT = {
  fieldSize: 68,
  regions: 4,
  seedsPerRegion: 16,
  rounds: ['First Round', 'Second Round', 'Regional Semifinal', 'Regional Final'],
  /** First-round order within a region, so winners meet in the right places. */
  bracketOrder: [1, 16, 8, 9, 5, 12, 4, 13, 6, 11, 3, 14, 7, 10, 2, 15],
} as const;

export const SELECTION_TUNING = {
  /** Weight on results against a bubble team's expectation; the rest is the power rating. */
  resumeWeight: 0.25,
  pointsPerWin: 2.6,
  /** The committee sees teams a little differently than any formula does. */
  committeeNoise: 0.6,
  /** Margin spread of one game in points per 100 possessions, for expected wins. */
  logisticScale: 9.3,
} as const;

/** Single elimination with byes for the top of the standings. */
export function conferenceTournament(
  standings: readonly string[], play: (a: string, b: string, round: number) => string,
): string {
  let size = 1;
  while (size < standings.length) size *= 2;
  let order = [0];
  while (order.length < size) {
    const n = order.length * 2;
    order = order.flatMap((s) => [s, n - 1 - s]);
  }
  let alive: (string | undefined)[] = order.map((i) => standings[i]);
  for (let round = 0; alive.length > 1; round++) {
    const next: (string | undefined)[] = [];
    for (let i = 0; i < alive.length; i += 2) {
      const a = alive[i], b = alive[i + 1];
      next.push(a && b ? play(a, b, round) : a ?? b);
    }
    alive = next;
  }
  return alive[0]!;
}

/** Ranks every team the way a selection committee might: power rating plus results. */
export function selectionScores(
  teamIds: readonly string[], games: readonly GameRecord[], ratings: PowerRatings, rng: Rng,
): Map<string, number> {
  const net = ratings.net;
  const bubble = [...net.values()].sort((a, b) => b - a)[44] ?? 0;
  const above = new Map(teamIds.map((id) => [id, 0]));
  const credit = (id: string, opp: string, venue: number, won: boolean): void => {
    const p = logistic((bubble - net.get(opp)! + venue * ratings.homeEdge) / SELECTION_TUNING.logisticScale);
    above.set(id, above.get(id)! + (won ? 1 : 0) - p);
  };
  for (const g of games) {
    const v = g.neutral ? 0 : 1;
    const homeWon = g.homeScore > g.awayScore;
    credit(g.home, g.away, v, homeWon);
    credit(g.away, g.home, -v, !homeWon);
  }
  const w = SELECTION_TUNING.resumeWeight;
  return new Map(teamIds.map((id) => [
    id,
    (1 - w) * net.get(id)!
      + w * (bubble + SELECTION_TUNING.pointsPerWin * above.get(id)!)
      + rng.normal(0, SELECTION_TUNING.committeeNoise),
  ]));
}

interface Slot { teams: string[]; rank: number }

/** Picks, seeds and plays the national tournament. */
export function nationalTournament(
  league: League, champions: readonly string[], scores: Map<string, number>, play: PlayGame,
): Tournament {
  const auto = new Set(champions);
  const ranked = league.teams.map((t) => t.id).sort((a, b) => scores.get(b)! - scores.get(a)!);
  const atLarge = ranked.filter((id) => !auto.has(id)).slice(0, TOURNAMENT.fieldSize - auto.size);
  const chosen = new Set([...auto, ...atLarge]);
  const field = ranked.filter((id) => chosen.has(id));
  const rank = new Map(field.map((id, i) => [id, i]));

  // Play-in: the last four at-large teams, and the last four teams overall.
  const bubble = atLarge.slice(-4);
  const bottom = field.filter((id) => !bubble.includes(id)).slice(-4);
  const pairs = [bubble, bottom].flatMap((g) => [[g[0]!, g[3]!], [g[1]!, g[2]!]]);
  const inPairs = new Set(pairs.flat());
  const slots: Slot[] = [
    ...field.filter((id) => !inPairs.has(id)).map((id) => ({ teams: [id], rank: rank.get(id)! })),
    ...pairs.map((teams) => ({ teams, rank: (rank.get(teams[0]!)! + rank.get(teams[1]!)!) / 2 })),
  ].sort((x, y) => x.rank - y.rank);

  const conf = new Map(league.teams.map((t) => [t.id, t.conferenceId]));
  const R = TOURNAMENT.regions;
  const S = TOURNAMENT.seedsPerRegion;
  // lines[seed - 1][region], dealt in a snake so the regions are balanced.
  const lines: Slot[][] = [];
  for (let s = 0; s < S; s++) {
    const line = slots.slice(s * R, s * R + R);
    lines.push(s % 2 ? line.reverse() : line);
  }
  // Avoid first-round games inside a conference by swapping along the lower line.
  const clash = (x: Slot, y: Slot): boolean =>
    x.teams.some((t) => y.teams.some((u) => conf.get(t) === conf.get(u)));
  for (let s = S / 2; s < S; s++) {
    const low = lines[s]!;
    const high = lines[S - 1 - s]!;
    for (let r = 0; r < R; r++) {
      if (!clash(low[r]!, high[r]!)) continue;
      for (let q = 0; q < R; q++) {
        if (q !== r && !clash(low[q]!, high[r]!) && !clash(low[r]!, high[q]!)) {
          [low[r], low[q]] = [low[q]!, low[r]!];
          break;
        }
      }
    }
  }

  const entries: FieldEntry[] = [];
  const games: TournamentGame[] = [];
  const meet = (round: string, region: number | null, a: FieldEntry, b: FieldEntry): FieldEntry => {
    const winner = play(a.teamId, b.teamId, round);
    games.push({ round, region, a, b, winner });
    return winner === a.teamId ? a : b;
  };
  const regionWinners: FieldEntry[] = [];
  const openers: Map<number, FieldEntry>[] = [];
  for (let region = 0; region < R; region++) {
    const bySeed = new Map<number, FieldEntry>();
    for (let s = 0; s < S; s++) {
      const made = lines[s]![region]!.teams.map((teamId): FieldEntry => ({
        teamId, seed: s + 1, region, autoBid: auto.has(teamId),
      }));
      entries.push(...made);
      bySeed.set(s + 1, made.length === 2 ? meet('Play-In', region, made[0]!, made[1]!) : made[0]!);
    }
    openers.push(bySeed);
  }
  for (let region = 0; region < R; region++) {
    let alive = TOURNAMENT.bracketOrder.map((s) => openers[region]!.get(s)!);
    for (const round of TOURNAMENT.rounds) {
      const next: FieldEntry[] = [];
      for (let i = 0; i < alive.length; i += 2) next.push(meet(round, region, alive[i]!, alive[i + 1]!));
      alive = next;
    }
    regionWinners.push(alive[0]!);
  }
  const x = meet('National Semifinal', null, regionWinners[0]!, regionWinners[3]!);
  const y = meet('National Semifinal', null, regionWinners[1]!, regionWinners[2]!);
  const champion = meet('National Championship', null, x, y).teamId;
  return { field: entries, games, champion };
}
