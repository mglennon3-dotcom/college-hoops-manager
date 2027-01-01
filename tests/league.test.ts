import { expect, test } from 'vitest';
import { generateLeague } from '../src/sim/index.ts';
import { CONFERENCE_PLANS } from '../src/sim/league.ts';
import { league } from './helpers.ts';
import { REAL_SCHOOLS } from './real-schools.ts';

test('builds 360 teams in conferences of the planned sizes', () => {
  expect(league.teams).toHaveLength(360);
  expect(new Set(league.teams.map((t) => t.id)).size).toBe(360);
  expect(new Set(league.teams.map((t) => t.abbr)).size).toBe(360);
  expect(league.conferences.map((c) => c.teamIds.length)).toEqual(CONFERENCE_PLANS.map((p) => p.size));
});

test('the same seed builds the same league and survives a trip through JSON', () => {
  expect(generateLeague('test')).toEqual(league);
  expect(JSON.parse(JSON.stringify(league))).toEqual(league);
  expect(generateLeague('other').teams[0]!.school).not.toBe(league.teams[0]!.school);
});

test('every roster covers all five positions with ratings in range', () => {
  for (const t of league.teams) {
    expect(t.players).toHaveLength(13);
    expect(new Set(t.players.map((p) => p.position)).size).toBe(5);
    for (const p of t.players) {
      for (const r of [p.overall, ...Object.values(p.ratings)]) {
        expect(Number.isInteger(r) && r >= 1 && r <= 99).toBe(true);
      }
    }
  }
});

test('no generated school uses a real school’s name', () => {
  const real = new Set(REAL_SCHOOLS.map((s) => s.toLowerCase()));
  const strip = (s: string): string => s.toLowerCase()
    .replace(/^(north|south|east|west) /, '').replace(/ (state|tech|a&t|christian)$/, '');
  for (let i = 0; i < 60; i++) {
    for (const t of generateLeague(`names-${i}`).teams) {
      expect(real.has(t.school.toLowerCase()) || real.has(strip(t.school)), t.school).toBe(false);
    }
  }
});
