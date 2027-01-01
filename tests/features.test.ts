import { describe, expect, test } from 'vitest';
import {
  DEFENSE_IDS, generateLeague, matchup, OFFENSE_IDS, OFFENSES, simulateGame, STAFF_JOBS, STAFF_RATINGS, type Team,
} from '../src/sim/index.ts';
import { league } from './helpers.ts';

const base = league.teams[60]!;
const twin: Team = { ...base, id: 'twin' };
const margin = (a: Team, b: Team, n: number, packages = {}): number => {
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const g = simulateGame(a, b, { seed: `f${i}`, neutral: true, packages });
    sum += g.home.score - g.away.score;
  }
  return sum / n;
};

describe('packages', () => {
  test('every package has a good and a bad matchup', () => {
    for (const o of OFFENSE_IDS) {
      const row = DEFENSE_IDS.map((d) => matchup(o, d));
      expect(row, o).toContain(1);
      expect(row, o).toContain(-1);
    }
    for (const d of DEFENSE_IDS) {
      const column = OFFENSE_IDS.map((o) => matchup(o, d));
      expect(column, d).toContain(1);
      if (d !== 'man' && d !== 'zone131' && d !== 'press221') expect(column, d).toContain(-1);
    }
  });

  test('fit weights add to one', () => {
    for (const o of Object.values(OFFENSES)) expect(Object.values(o.fit).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  test('a better matchup helps', () => {
    // Post-Up is built to beat Switch Everything and to struggle against a Pack Line.
    const edge = margin(base, twin, 3000, {
      home: { offense: 'postUp', defense: 'packLine' }, away: { offense: 'postUp', defense: 'switch' },
    });
    expect(edge).toBeGreaterThan(1);
  });

  test('choosing what the team already runs changes nothing', () => {
    const a = simulateGame(base, league.teams[61]!, { seed: 'same' });
    const b = simulateGame(base, league.teams[61]!, { seed: 'same', packages: { home: { ...base.packages } } });
    expect(b).toEqual(a);
  });

  test('the league runs a healthy variety', () => {
    const teams = [1, 2, 3].flatMap((s) => generateLeague(`v${s}`).teams);
    for (const key of ['offense', 'defense'] as const) {
      const count = new Map<string, number>();
      for (const t of teams) count.set(t.packages[key], (count.get(t.packages[key]) ?? 0) + 1);
      expect(Math.max(...count.values()) / teams.length).toBeLessThan(0.6);
      expect(count.size).toBe(7);
    }
  });
});

describe('staff', () => {
  const coached = (rating: number, id: string): Team => {
    const staff = structuredClone(base.staff);
    for (const job of STAFF_JOBS) {
      const r = staff[job].ratings as Record<string, number>;
      for (const k of STAFF_RATINGS[job]) r[k] = rating;
    }
    return { ...base, id, staff };
  };

  test('every team has six people with the right ratings in range', () => {
    for (const t of league.teams) {
      expect(Object.keys(t.staff).sort()).toEqual([...STAFF_JOBS].sort());
      for (const job of STAFF_JOBS) {
        const person = t.staff[job];
        expect(Object.keys(person.ratings)).toEqual([...STAFF_RATINGS[job]]);
        for (const r of Object.values(person.ratings)) expect(r >= 1 && r <= 99).toBe(true);
        expect(person.salary).toBeGreaterThan(0);
      }
    }
  });

  test('a better staff wins more, but does not decide games alone', () => {
    const edge = margin(coached(70, 'good'), coached(50, 'average'), 3000);
    expect(edge).toBeGreaterThan(1.5);
    expect(edge).toBeLessThan(7);
  });

  test('an average staff plays exactly like having staff switched off', () => {
    const a = coached(50, 'a'), b = coached(50, 'b');
    expect(simulateGame(a, b, { seed: 's' })).toEqual(simulateGame(a, b, { seed: 's', without: ['staff'] }));
  });
});
