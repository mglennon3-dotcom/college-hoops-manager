import { describe, expect, test } from 'vitest';
import { MENS_RULES, simulateGame, type GameResult, type Rules, type TeamBox } from '../src/sim/index.ts';
import { league, pairing, STAT_KEYS } from './helpers.ts';

const games = Array.from({ length: 400 }, (_, i) => {
  const { home, away } = pairing(i);
  return simulateGame(home, away, { seed: `box-${i}`, neutral: i % 3 === 0, log: true });
});

/** Every way a box score has to agree with itself. */
function checkBox(g: GameResult, rules: Rules): void {
  const seconds = rules.periods * rules.periodSeconds + g.overtimes * rules.overtimeSeconds;
  const sum = (b: TeamBox, f: (p: TeamBox['players'][number]) => number): number => b.players.reduce((s, p) => s + f(p), 0);
  expect(g.home.score).not.toBe(g.away.score);
  for (const [us, them] of [[g.home, g.away], [g.away, g.home]] as const) {
    const t = us.totals;
    for (const k of STAT_KEYS) expect(sum(us, (p) => p[k])).toBe(t[k]);
    expect(t.pts).toBe(us.score);
    expect(us.byPeriod.reduce((a, b) => a + b, 0)).toBe(us.score);
    expect(us.byPeriod).toHaveLength(rules.periods + g.overtimes);
    expect(sum(us, (p) => p.seconds)).toBe(5 * seconds);
    expect(sum(us, (p) => p.plusMinus)).toBe(5 * (us.score - them.score));
    expect(us.players.filter((p) => p.started)).toHaveLength(5);
    expect(t.ast).toBeLessThanOrEqual(t.fgm);
    expect(t.stl).toBeLessThanOrEqual(them.totals.tov);
    expect(t.blk).toBeLessThanOrEqual(them.totals.fga - them.totals.fgm);
    // Rebounds can only come from missed shots and missed free throws.
    const misses = t.fga - t.fgm + (t.fta - t.ftm);
    expect(t.orb + them.totals.drb).toBeLessThanOrEqual(misses);
    for (const p of us.players) {
      expect(p.pts).toBe(2 * (p.fgm - p.tpm) + 3 * p.tpm + p.ftm);
      expect(p.fgm).toBeLessThanOrEqual(p.fga);
      expect(p.tpm).toBeLessThanOrEqual(p.tpa);
      expect(p.tpa - p.tpm).toBeLessThanOrEqual(p.fga - p.fgm);
      expect(p.ftm).toBeLessThanOrEqual(p.fta);
      expect(p.pf).toBeLessThanOrEqual(rules.foulLimit);
      expect(p.seconds).toBeLessThanOrEqual(seconds);
      for (const k of STAT_KEYS) expect(p[k]).toBeGreaterThanOrEqual(0);
    }
  }
}

describe('box scores', () => {
  test('add up, including overtime games', () => {
    expect(games.some((g) => g.overtimes > 0)).toBe(true);
    for (const g of games) checkBox(g, MENS_RULES);
  });

  test('agree with the play-by-play', () => {
    for (const g of games) {
      for (const side of ['home', 'away'] as const) {
        const us = g.events!.filter((e) => e.side === side);
        const count = (k: string): number => us.filter((e) => e.kind === k).length;
        const t = g[side].totals;
        expect(2 * count('made2') + 3 * count('made3') + count('madeFt')).toBe(t.pts);
        expect(count('offReb')).toBe(t.orb);
        expect(count('defReb')).toBe(t.drb);
        expect(count('turnover') + count('offFoul')).toBe(t.tov);
        expect(count('foul') + count('offFoul')).toBe(t.pf);
      }
    }
  });
});

describe('determinism', () => {
  const { home, away } = pairing(3);

  test('the same seed replays the same game', () => {
    const a = simulateGame(home, away, { seed: 'again', log: true });
    const b = simulateGame(structuredClone(home), structuredClone(away), { seed: 'again', log: true });
    expect(b).toEqual(a);
  });

  test('different seeds give different games', () => {
    const scores = new Set(Array.from({ length: 20 }, (_, i) => {
      const g = simulateGame(home, away, { seed: `s${i}` });
      return `${g.home.score}-${g.away.score}`;
    }));
    expect(scores.size).toBeGreaterThan(10);
  });

  test('recording the play-by-play does not change the game', () => {
    const { events, ...logged } = simulateGame(home, away, { seed: 'log', log: true });
    expect(events!.length).toBeGreaterThan(100);
    expect(simulateGame(home, away, { seed: 'log' })).toEqual(logged);
  });

  test('simulating does not modify the teams', () => {
    const before = JSON.stringify([home, away]);
    simulateGame(home, away, { seed: 'pure' });
    expect(JSON.stringify([home, away])).toBe(before);
  });

  /**
   * Fails when a change alters how existing seeds play out, which breaks links people
   * have shared. If the change is intended, bump ENGINE_VERSION and update the values.
   */
  test('known seeds keep their results', () => {
    expect([0, 1, 2, 3].map((i) => `${games[i]!.away.score}-${games[i]!.home.score}`)).toMatchInlineSnapshot(`
      [
        "81-62",
        "57-85",
        "42-78",
        "92-94",
      ]
    `);
  });
});

describe('rules come from config', () => {
  const variants: Record<string, Rules> = {
    'four quarters, bonus at five': {
      ...MENS_RULES, periods: 4, periodSeconds: 600, oneAndOneAt: null, doubleBonusAt: 5, foulsCarryToOvertime: false, mediaTimeoutsAt: [300],
    },
    'twelve-minute quarters, 24-second clock, six fouls': {
      ...MENS_RULES, periods: 4, periodSeconds: 720, shotClock: 24, shotClockReset: 14, foulLimit: 6, oneAndOneAt: null, doubleBonusAt: 5,
    },
    'four-foul limit': { ...MENS_RULES, foulLimit: 4 },
  };
  test.each(Object.entries(variants))('%s', (_, rules) => {
    for (let i = 0; i < 60; i++) {
      const { home, away } = pairing(i);
      checkBox(simulateGame(home, away, { seed: `r${i}`, rules }), rules);
    }
  });

  test('a shorter shot clock means more possessions', () => {
    const possessions = (shotClock: number): number => Array.from({ length: 60 }, (_, i) => {
      const { home, away } = pairing(i);
      return simulateGame(home, away, { seed: `c${i}`, rules: { ...MENS_RULES, shotClock, shotClockReset: 14 } }).home.possessions;
    }).reduce((a, b) => a + b, 0);
    expect(possessions(18)).toBeGreaterThan(possessions(30));
  });
});

describe('ratings matter', () => {
  const winRate = (change: (r: (typeof league.teams)[0]['players'][0]['ratings']) => void): number => {
    const base = league.teams[50]!;
    const better = structuredClone(base);
    better.id = 'better';
    for (const p of better.players) change(p.ratings);
    let wins = 0;
    for (let i = 0; i < 500; i++) {
      const g = simulateGame(better, base, { seed: `m${i}`, neutral: true });
      if (g.home.score > g.away.score) wins++;
    }
    return wins / 500;
  };
  test.each(['rim', 'three', 'handle', 'perimeterD', 'interiorD', 'offReb', 'defReb'] as const)('better %s wins more', (k) => {
    expect(winRate((r) => { r[k] = Math.min(99, r[k] + 25); })).toBeGreaterThan(0.53);
  });
});

test('a team cannot play itself', () => {
  expect(() => simulateGame(league.teams[0]!, league.teams[0]!, { seed: 'x' })).toThrow();
});
