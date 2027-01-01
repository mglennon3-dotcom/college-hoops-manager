import { DEFENSES, OFFENSES, type DefenseId, type OffenseId, type Packages } from '../sim/index.ts';

/** What a shared link carries: enough to replay a game exactly. */
export interface Matchup {
  home: string;
  away: string;
  seed: string;
  neutral: boolean;
  version: number;
  /** Only what differs from what the teams usually run. */
  homePackages: Partial<Packages>;
  awayPackages: Partial<Packages>;
  /** Names the injury report both teams bring in. Empty for two healthy teams. */
  report: string;
  /** Players the manager decided about, by id: true to play hurt, false to sit. */
  decisions: Record<string, boolean>;
}

const MAX_SEED = 40;
export const cleanSeed = (text: string): string => text.trim().slice(0, MAX_SEED);

export function toQuery(m: Matchup): string {
  const q = new URLSearchParams({ home: m.home, away: m.away, seed: m.seed });
  if (m.neutral) q.set('neutral', '1');
  for (const [side, p] of [['h', m.homePackages], ['a', m.awayPackages]] as const) {
    if (p.offense) q.set(`${side}o`, p.offense);
    if (p.defense) q.set(`${side}d`, p.defense);
  }
  if (m.report) {
    q.set('ir', m.report);
    for (const [key, play] of [['play', true], ['sit', false]] as const) {
      const ids = Object.keys(m.decisions).filter((id) => m.decisions[id] === play).sort();
      if (ids.length) q.set(key, ids.join(','));
    }
  }
  q.set('v', String(m.version));
  return `?${q}`;
}

function packages(q: URLSearchParams, side: 'h' | 'a'): Partial<Packages> {
  const offense = q.get(`${side}o`) ?? '';
  const defense = q.get(`${side}d`) ?? '';
  return {
    ...(Object.hasOwn(OFFENSES, offense) && { offense: offense as OffenseId }),
    ...(Object.hasOwn(DEFENSES, defense) && { defense: defense as DefenseId }),
  };
}

/** null when the link names no game, or names one that cannot be played. */
export function fromQuery(search: string, teamIds: ReadonlySet<string>): Matchup | null {
  const q = new URLSearchParams(search);
  const home = q.get('home') ?? '';
  const away = q.get('away') ?? '';
  const seed = cleanSeed(q.get('seed') ?? '');
  if (!teamIds.has(home) || !teamIds.has(away) || home === away || !seed) return null;
  return {
    home, away, seed, neutral: q.get('neutral') === '1', version: Number(q.get('v')) || 0,
    homePackages: packages(q, 'h'), awayPackages: packages(q, 'a'),
    report: cleanSeed(q.get('ir') ?? ''),
    decisions: Object.fromEntries([['play', true], ['sit', false]].flatMap(([key, play]) =>
      (q.get(key as string) ?? '').split(',').filter(Boolean).slice(0, 26).map((id) => [id, play as boolean]))),
  };
}
