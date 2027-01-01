import { rosterStrength } from './league.ts';
import { Rng } from './rng.ts';
import type { League, Team } from './types.ts';

export interface Fixture {
  home: string;
  away: string;
  neutral: boolean;
  /** Days since the season opened. */
  day: number;
  kind: 'nonconference' | 'conference';
}

export const SCHEDULE_TUNING = {
  gamesPerTeam: 31,
  maxConferenceGames: 20,
  /** Conference play starts on this day and has a round every few days. */
  conferenceDay: 58,
  conferenceGap: 3.5,
  nonconferenceGap: 4,
  /** Share of non-conference rounds where stronger programs host weaker ones. */
  buyGameShare: 0.8,
  neutralShare: 0.1,
} as const;

/** Circle method: every round pairs each team at most once. Byes appear with an odd count. */
function roundRobin(ids: string[]): [string, string][][] {
  const list: (string | null)[] = [...ids];
  if (list.length % 2) list.push(null);
  const n = list.length;
  const rounds: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const round: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const x = list[i];
      const y = list[n - 1 - i];
      if (x && y) round.push((i === 0 ? r : i) % 2 ? [x, y] : [y, x]);
    }
    rounds.push(round);
    list.splice(1, 0, list.pop()!);
  }
  return rounds;
}

/** Home-and-home where it fits, otherwise a partial second round. */
function conferenceFixtures(rng: Rng, ids: readonly string[]): Fixture[] {
  const single = roundRobin(rng.shuffle([...ids]));
  const rounds = [...single, ...single.map((r) => r.map(([h, a]): [string, string] => [a, h]))];
  const games = ids.length % 2 ? rounds.length : Math.min(rounds.length, SCHEDULE_TUNING.maxConferenceGames);
  // Every league finishes together, just before the conference tournaments.
  const last = SCHEDULE_TUNING.conferenceDay + (SCHEDULE_TUNING.maxConferenceGames - 1) * SCHEDULE_TUNING.conferenceGap;
  return rounds.slice(0, games).flatMap((round, r) => round.map(([home, away]) => ({
    home, away, neutral: false, kind: 'conference' as const,
    day: Math.round(last - (games - 1 - r) * SCHEDULE_TUNING.conferenceGap),
  })));
}

export function buildSchedule(league: League, seed: string): Fixture[] {
  const rng = new Rng(`schedule|${seed}`);
  const conference = league.conferences.flatMap((c) => conferenceFixtures(rng, c.teamIds));
  const need = new Map(league.teams.map((t) => [t.id, SCHEDULE_TUNING.gamesPerTeam as number]));
  const spend = (id: string): void => { need.set(id, need.get(id)! - 1); };
  for (const g of conference) { spend(g.home); spend(g.away); }

  const strength = new Map(league.teams.map((t) => [t.id, rosterStrength(t)]));
  const played = new Set<string>();
  const key = (a: Team, b: Team): string => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`);
  const ok = (a: Team, b: Team): boolean => a.conferenceId !== b.conferenceId && !played.has(key(a, b));
  const nonconference: Fixture[] = [];
  const add = (home: Team, away: Team, neutral: boolean): void => {
    played.add(key(home, away));
    spend(home.id);
    spend(away.id);
    nonconference.push({ home: home.id, away: away.id, neutral, day, kind: 'nonconference' });
  };

  let day = 0;
  for (let round = 0; round < 60; round++, day += SCHEDULE_TUNING.nonconferenceGap) {
    const open = league.teams.filter((t) => need.get(t.id)! > 0);
    if (open.length < 2) break;
    if (rng.chance(SCHEDULE_TUNING.buyGameShare)) {
      // The stronger half hosts the weaker half.
      const ranked = open
        .map((t) => ({ t, s: strength.get(t.id)! + rng.normal(0, 3) }))
        .sort((x, y) => y.s - x.s).map((x) => x.t);
      const half = Math.floor(ranked.length / 2);
      const hosts = ranked.slice(0, half);
      const guests = rng.shuffle(ranked.slice(half));
      for (const h of hosts) {
        const i = guests.findIndex((g) => ok(h, g));
        if (i >= 0) add(h, guests.splice(i, 1)[0]!, false);
      }
    } else {
      // Peers play each other, some of them at neutral-floor events.
      const ranked = open
        .map((t) => ({ t, s: strength.get(t.id)! + rng.normal(0, 3) }))
        .sort((x, y) => y.s - x.s).map((x) => x.t);
      while (ranked.length > 1) {
        const a = ranked.shift()!;
        const i = ranked.findIndex((b) => ok(a, b));
        if (i < 0) continue;
        const b = ranked.splice(i, 1)[0]!;
        const neutral = rng.chance(SCHEDULE_TUNING.neutralShare / (1 - SCHEDULE_TUNING.buyGameShare));
        if (rng.chance(0.5)) add(a, b, neutral); else add(b, a, neutral);
      }
    }
  }
  // Late rounds only fill gaps, so squeeze them in before conference play.
  const end = SCHEDULE_TUNING.conferenceDay - 2;
  const stretch = Math.min(1, end / Math.max(1, ...nonconference.map((g) => g.day)));
  for (const g of nonconference) g.day = Math.round(g.day * stretch);
  return [...nonconference, ...conference].sort((a, b) => a.day - b.day);
}
