import type { GameRecord } from './season.ts';

export interface PowerRatings {
  /** Points per 100 possessions better than an average team, adjusted for opponents and venue. */
  net: Map<string, number>;
  /** Estimated home edge in points per 100 possessions. */
  homeEdge: number;
}

/**
 * Opponent-adjusted efficiency margin, the same idea as the public ratings: least
 * squares on each game's margin per 100 possessions, solved by repeated averaging.
 */
export function powerRatings(teamIds: readonly string[], games: readonly GameRecord[]): PowerRatings {
  const index = new Map(teamIds.map((id, i) => [id, i]));
  const n = teamIds.length;
  const h = new Int32Array(games.length);
  const a = new Int32Array(games.length);
  const margin = new Float64Array(games.length);
  games.forEach((g, i) => {
    h[i] = index.get(g.home)!;
    a[i] = index.get(g.away)!;
    margin[i] = (100 * (g.homeScore - g.awayScore)) / g.possessions;
  });
  const r = new Float64Array(n);
  let edge = 0;
  for (let pass = 0; pass < 60; pass++) {
    const sum = new Float64Array(n);
    const count = new Float64Array(n).fill(0.5); // a light pull toward average
    let edgeSum = 0;
    let edgeCount = 0;
    for (let i = 0; i < games.length; i++) {
      const x = h[i]!, y = a[i]!;
      const e = games[i]!.neutral ? 0 : edge;
      sum[x]! += margin[i]! - e + r[y]!;
      sum[y]! += -margin[i]! + e + r[x]!;
      count[x]!++;
      count[y]!++;
      if (!games[i]!.neutral) {
        edgeSum += margin[i]! - r[x]! + r[y]!;
        edgeCount++;
      }
    }
    let mean = 0;
    for (let t = 0; t < n; t++) mean += sum[t]! / count[t]!;
    mean /= n;
    for (let t = 0; t < n; t++) r[t] = 0.5 * r[t]! + 0.5 * (sum[t]! / count[t]! - mean);
    if (edgeCount) edge = edgeSum / edgeCount;
  }
  return { net: new Map(teamIds.map((id, i) => [id, r[i]!])), homeEdge: edge };
}
