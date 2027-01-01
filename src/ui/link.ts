/** What a shared link carries: enough to replay a game exactly. */
export interface Matchup {
  home: string;
  away: string;
  seed: string;
  neutral: boolean;
  version: number;
}

const MAX_SEED = 40;
export const cleanSeed = (text: string): string => text.trim().slice(0, MAX_SEED);

export function toQuery(m: Matchup): string {
  const q = new URLSearchParams({ home: m.home, away: m.away, seed: m.seed });
  if (m.neutral) q.set('neutral', '1');
  q.set('v', String(m.version));
  return `?${q}`;
}

/** null when the link names no game, or names one that cannot be played. */
export function fromQuery(search: string, teamIds: ReadonlySet<string>): Matchup | null {
  const q = new URLSearchParams(search);
  const home = q.get('home') ?? '';
  const away = q.get('away') ?? '';
  const seed = cleanSeed(q.get('seed') ?? '');
  if (!teamIds.has(home) || !teamIds.has(away) || home === away || !seed) return null;
  return { home, away, seed, neutral: q.get('neutral') === '1', version: Number(q.get('v')) || 0 };
}
