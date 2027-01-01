import { describe, expect, test } from 'vitest';
import {
  cautiousCoach, followTrainer, HealthReport, INJURY_TUNING, midseasonReport, simulateGame, simulateSeason,
  trainerAdvice, type Injury, type Team,
} from '../src/sim/index.ts';
import { league, pairing } from './helpers.ts';

const team = league.teams[10]!;
const injury = (over: Partial<Injury> = {}): Injury => ({
  teamId: team.id, playerId: team.players[0]!.id, name: team.players[0]!.name, severity: 'minor', kind: 'ankle sprain',
  days: 6, playThrough: true, penalty: 5, lingerDays: 14, ...over,
});

describe('in a game', () => {
  const games = Array.from({ length: 1500 }, (_, i) => {
    const { home, away } = pairing(i);
    return simulateGame(home, away, { seed: `i${i}`, log: true });
  });
  const hurt = games.flatMap((g) => g.injuries.map((i) => ({ g, i })));

  test('injuries happen at every severity and are in the play-by-play', () => {
    expect(hurt.length).toBeGreaterThan(200);
    for (const s of ['knock', 'minor', 'moderate', 'serious']) expect(hurt.some((x) => x.i.severity === s), s).toBe(true);
    for (const { g, i } of hurt) expect(g.events!.some((e) => e.kind === 'injury' && e.playerId === i.playerId)).toBe(true);
  });

  test('anyone hurt worse than a knock does nothing afterwards', () => {
    for (const { g, i } of hurt.filter((x) => x.i.severity !== 'knock')) {
      const at = g.events!.findIndex((e) => e.kind === 'injury' && e.playerId === i.playerId && e.clock === i.clock && e.period === i.period);
      expect(g.events!.slice(at + 1).some((e) => e.playerId === i.playerId || e.otherId === i.playerId)).toBe(false);
    }
  });

  test('a player ruled out never appears, and minutes still add up', () => {
    const out = new Set([team.players[0]!.id, team.players[3]!.id]);
    const g = simulateGame(team, league.teams[11]!, { seed: 'out', out });
    for (const p of g.home.players) if (out.has(p.playerId)) expect(p.seconds).toBe(0);
    expect(g.home.players.reduce((s, p) => s + p.seconds, 0)).toBe(5 * (2400 + 300 * g.overtimes));
  });

  test('playing hurt makes a player worse, but sitting him costs more', () => {
    const star = [...team.players].sort((a, b) => b.overall - a.overall)[0]!;
    const twin: Team = { ...team, id: 'twin', players: team.players.map((p) => ({ ...p, id: `t${p.id}` })) };
    const margin = (opts: object): number => {
      let sum = 0;
      for (let i = 0; i < 2000; i++) {
        const g = simulateGame(team, twin, { seed: `h${i}`, neutral: true, without: ['injuries'], ...opts });
        sum += g.home.score - g.away.score;
      }
      return sum / 2000;
    };
    const healthy = margin({});
    const playing = margin({ conditions: new Map([[star.id, { injury: injury(), penalty: 11, risk: 3 }]]) });
    const sitting = margin({ out: new Set([star.id]) });
    expect(playing).toBeLessThan(healthy);
    expect(sitting).toBeLessThan(playing + 0.7);
  });
});

describe('over time', () => {
  const id = team.players[0]!.id;

  test('hurt, then lingering, then healthy', () => {
    const h = new HealthReport();
    h.add(injury(), 100);
    expect(h.status(id, 102)).toMatchObject({ canPlay: true, lingering: false });
    expect(h.status(id, 108)).toMatchObject({ canPlay: true, lingering: true });
    expect(h.status(id, 120)).toBeNull();
  });

  test('the manager decides, and serious injuries leave no choice', () => {
    const minor = new HealthReport();
    minor.add(injury(), 100);
    expect(minor.availability(team, 102, () => true).conditions.has(id)).toBe(true);
    expect(minor.availability(team, 102, () => false).out.has(id)).toBe(true);
    const serious = new HealthReport();
    serious.add(injury({ severity: 'serious', days: 40, playThrough: false }), 100);
    expect(serious.availability(team, 102, () => true).out.has(id)).toBe(true);
  });

  test('a team always has enough players', () => {
    const h = new HealthReport();
    for (const p of team.players) h.add(injury({ playerId: p.id, days: 30, playThrough: false }), 0);
    expect(team.players.length - h.availability(team, 1, followTrainer).out.size).toBe(INJURY_TUNING.fewestAvailable);
  });

  test('a better trainer gives better advice', () => {
    const wrongCalls = (diagnosis: number): number => {
      let wrong = 0;
      for (const t of league.teams) {
        const staffed = structuredClone(t);
        staffed.staff.trainer.ratings.diagnosis = diagnosis;
        for (const p of staffed.players) {
          const h = new HealthReport();
          h.add(injury({ playerId: p.id }), 0);
          const s = h.status(p.id, 1)!;
          if (trainerAdvice(staffed, p, s, 1).play !== cautiousCoach(staffed, p, s, 1)) wrong++;
        }
      }
      return wrong / (360 * 13);
    };
    const poor = wrongCalls(25), average = wrongCalls(50), good = wrongCalls(80);
    expect(average).toBeCloseTo(0.2, 1);
    expect(good).toBeLessThan(average);
    expect(poor).toBeGreaterThan(average);
  });

  test('the injury report is repeatable and modest', () => {
    const hurt = league.teams.map((t) => midseasonReport(t, 'r').availability(t, 0, followTrainer).out.size);
    expect(league.teams.map((t) => midseasonReport(t, 'r').availability(t, 0, followTrainer).out.size)).toEqual(hurt);
    const average = hurt.reduce((a, b) => a + b, 0) / hurt.length;
    expect(average).toBeGreaterThan(0.2);
    expect(average).toBeLessThan(1.5);
  });

  test('a season has a believable number of injuries', () => {
    const s = simulateSeason(league, { seed: 'injuries' });
    const perTeam = s.injuries.length / 360;
    expect(perTeam).toBeGreaterThan(4);
    expect(perTeam).toBeLessThan(11);
    expect(simulateSeason(league, { seed: 'injuries', without: ['injuries'] }).injuries).toHaveLength(0);
  });
});
