import { describe, expect, test } from 'vitest';
import { buildSchedule, replayTournament, simulateGame, simulateSeason } from '../src/sim/index.ts';
import { league } from './helpers.ts';

const season = simulateSeason(league, { seed: 'season' });

test('the schedule gives every team a full slate without repeats out of conference', () => {
  const count = new Map<string, number>();
  const met = new Set<string>();
  for (const g of buildSchedule(league, 'schedule')) {
    expect(g.home).not.toBe(g.away);
    for (const id of [g.home, g.away]) count.set(id, (count.get(id) ?? 0) + 1);
    if (g.kind === 'nonconference') {
      const key = [g.home, g.away].sort().join('|');
      expect(met.has(key)).toBe(false);
      met.add(key);
    }
  }
  const games = [...count.values()];
  expect(games).toHaveLength(360);
  expect(Math.max(...games)).toBe(31);
  expect(Math.min(...games)).toBeGreaterThanOrEqual(28);
});

test('wins and losses balance', () => {
  const r = [...season.records.values()];
  const wins = r.reduce((s, x) => s + x.wins, 0);
  expect(wins).toBe(season.games.length);
  expect(r.reduce((s, x) => s + x.losses, 0)).toBe(wins);
});

test('the same seed replays the same season', () => {
  const again = simulateSeason(league, { seed: 'season' });
  expect(again.games).toEqual(season.games);
  expect(again.tournament).toEqual(season.tournament);
});

test('any game can be replayed from its record', () => {
  const team = new Map(league.teams.map((t) => [t.id, t]));
  for (const g of season.games.filter((_, i) => i % 300 === 0)) {
    const r = simulateGame(team.get(g.home)!, team.get(g.away)!, { seed: g.seed, neutral: g.neutral, out: new Set(g.out), conditions: new Map(g.conditions) });
    expect([r.home.score, r.away.score]).toEqual([g.homeScore, g.awayScore]);
  }
});

describe('national tournament', () => {
  test.each([['original', season.tournament], ['replay', replayTournament(league, season, 'r')]])('%s bracket is well formed', (_, t) => {
    expect(new Set(t.field.map((f) => f.teamId)).size).toBe(68);
    for (const champion of season.champions.values()) {
      expect(t.field.find((f) => f.teamId === champion)?.autoBid).toBe(true);
    }
    expect(t.field.filter((f) => f.autoBid)).toHaveLength(32);
    const rounds: Record<string, number> = {};
    for (const g of t.games) rounds[g.round] = (rounds[g.round] ?? 0) + 1;
    expect(rounds).toEqual({
      'Play-In': 4, 'First Round': 32, 'Second Round': 16, 'Regional Semifinal': 8, 'Regional Final': 4, 'National Semifinal': 2, 'National Championship': 1,
    });
    for (const g of t.games.filter((x) => x.round === 'First Round')) expect(g.a.seed + g.b.seed).toBe(17);
    // One loss each, except the champion.
    const losers = t.games.map((g) => (g.winner === g.a.teamId ? g.b : g.a).teamId);
    expect(new Set(losers).size).toBe(67);
    expect(losers).not.toContain(t.champion);
  });
});

test('ratings find the teams that win', () => {
  const ranked = [...season.ratings.net].sort((a, b) => b[1] - a[1]).map(([id]) => season.records.get(id)!);
  const pct = (rs: typeof ranked): number => rs.reduce((s, r) => s + r.wins / (r.wins + r.losses), 0) / rs.length;
  expect(pct(ranked.slice(0, 40))).toBeGreaterThan(0.68);
  expect(pct(ranked.slice(-40))).toBeLessThan(0.35);
});

/** Wide guard rails. `npm run calibrate` is the real comparison. */
test('a season looks like college basketball', () => {
  const g = season.games;
  const points = g.reduce((s, x) => s + x.homeScore + x.awayScore, 0) / (2 * g.length);
  const poss = g.reduce((s, x) => s + x.possessions, 0) / g.length;
  const conf = g.filter((x) => x.kind === 'conference');
  const homeWins = conf.filter((x) => x.homeScore > x.awayScore).length / conf.length;
  const ot = g.filter((x) => x.overtimes).length / g.length;
  expect(points).toBeGreaterThan(70);
  expect(points).toBeLessThan(78);
  expect(poss).toBeGreaterThan(66);
  expect(poss).toBeLessThan(72);
  expect(homeWins).toBeGreaterThan(0.55);
  expect(homeWins).toBeLessThan(0.64);
  expect(ot).toBeGreaterThan(0.03);
  expect(ot).toBeLessThan(0.07);
});
