/**
 * Measures what packages and coaching staffs change, and writes docs/features.md.
 * Seasons are replayed with the same leagues and schedules, with and without each feature.
 *   npm run compare
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import {
  ACTIVE_STAFF_RATINGS, generateLeague, rankPackages, rosterStrength, simulateGame, simulateSeason,
  STAFF_JOBS, STAFF_RATINGS, type Feature, type Packages, type Staff, type Team,
} from '../src/sim/index.ts';
import { merge, type Totals } from './aggregate.ts';

const SEASONS = 24;
const GAMES = 8000;
const VARIANTS: readonly (readonly [key: string, label: string, without: Feature[]])[] = [
  ['plain', 'Neither', ['packages', 'staff']],
  ['packages', 'Packages', ['staff']],
  ['full', 'Packages and staff', []],
];

/** Sets every staff rating to `base`, then the ones matching `raise` to `to`. */
function withStaff(team: Team, id: string, raise: (key: string) => boolean, to: number): Team {
  const staff = structuredClone(team.staff);
  for (const job of STAFF_JOBS) {
    const ratings = staff[job].ratings as Record<string, number>;
    for (const key of STAFF_RATINGS[job]) ratings[key] = raise(`${job}.${key}`) ? to : 50;
  }
  return { ...team, id, staff };
}

const EXPERIMENTS: Record<string, { label: string; raise: (key: string) => boolean; to: number }> = {
  playDesign: { label: 'Play design 70', raise: (k) => k === 'offense.playDesign', to: 70 },
  shooting: { label: 'Shooting instruction 70', raise: (k) => k === 'offense.shootingInstruction', to: 70 },
  offAdjust: { label: 'Offensive adjustments 70', raise: (k) => k === 'offense.adjustments', to: 70 },
  scheme: { label: 'Scheme 70', raise: (k) => k === 'defense.scheme', to: 70 },
  prep: { label: 'Opponent prep 70', raise: (k) => k === 'defense.opponentPrep', to: 70 },
  defAdjust: { label: 'Defensive adjustments 70', raise: (k) => k === 'defense.adjustments', to: 70 },
  conditioning: { label: 'Conditioning 70', raise: (k) => k === 'strength.conditioning', to: 70 },
  all60: { label: 'Every active rating 60', raise: () => true, to: 60 },
  all70: { label: 'Every active rating 70', raise: () => true, to: 70 },
  all30: { label: 'Every active rating 30', raise: () => true, to: 30 },
};

function staffLevel(s: Staff): number {
  const keys = [...ACTIVE_STAFF_RATINGS];
  return keys.reduce((sum, k) => {
    const [job, key] = k.split('.') as [keyof Staff, string];
    return sum + (s[job].ratings as Record<string, number>)[key]!;
  }, 0) / keys.length;
}

function seasonJob(seed: string): Totals {
  const t: Totals = {};
  const add = (k: string, v: number): void => { t[k] = (t[k] ?? 0) + v; };
  const league = generateLeague(seed);
  const nets = VARIANTS.map(([key, , without]) => {
    const s = simulateSeason(league, { seed, without });
    const net = [...s.ratings.net.values()];
    add(`${key}:sd2`, net.reduce((a, x) => a + x * x, 0) / net.length);
    add(`${key}:best`, Math.max(...net));
    for (const g of s.games) {
      const m = Math.abs(g.homeScore - g.awayScore);
      add(`${key}:games`, 1);
      add(`${key}:pts`, g.homeScore + g.awayScore);
      add(`${key}:poss`, g.possessions);
      if (m <= 3) add(`${key}:close`, 1);
      if (g.overtimes) add(`${key}:ot`, 1);
      const diff = s.ratings.net.get(g.home)! - s.ratings.net.get(g.away)! + (g.neutral ? 0 : s.ratings.homeEdge);
      if (diff > 0 !== g.homeScore > g.awayScore) add(`${key}:upsets`, 1);
    }
    return s.ratings.net;
  });
  // Change in each team's rating against how good its staff is.
  for (const team of league.teams) {
    const x = staffLevel(team.staff) - 50;
    const y = nets[2]!.get(team.id)! - nets[1]!.get(team.id)!;
    add('n', 1); add('x', x); add('y', y); add('xx', x * x); add('xy', x * y); add('yy', y * y);
  }
  add('seasons', 1);
  return t;
}

function gamesJob(name: string): Totals {
  const league = generateLeague('compare');
  const ordinary = [...league.teams]
    .sort((a, b) => Math.abs(rosterStrength(a) - 51) - Math.abs(rosterStrength(b) - 51)).slice(0, 60);
  const t: Totals = { [`${name}:n`]: GAMES, [`${name}:margin`]: 0, [`${name}:wins`]: 0 };
  for (let i = 0; i < GAMES; i++) {
    const base = ordinary[i % ordinary.length]!;
    let a: Team, b: Team;
    let mine: Partial<Packages> = {}, theirs: Partial<Packages> = {};
    let without: Feature[] = [];
    const e = EXPERIMENTS[name];
    if (e) {
      a = withStaff(base, 'a', e.raise, e.to);
      b = withStaff(base, 'b', () => false, 50);
    } else {
      a = { ...base, id: 'a' };
      b = { ...base, id: 'b' };
      const rank = rankPackages(base);
      without = ['staff'];
      if (name === 'offenseFit') { mine = { offense: rank.offense[0]! }; theirs = { offense: rank.offense.at(-1)! }; }
      else { mine = { defense: rank.defense[0]! }; theirs = { defense: rank.defense.at(-1)! }; }
    }
    const g = simulateGame(a, b, { seed: `${name}${i}`, neutral: true, without, packages: { home: mine, away: theirs } });
    t[`${name}:margin`]! += g.home.score - g.away.score;
    if (g.home.score > g.away.score) t[`${name}:wins`]!++;
  }
  return t;
}

type Job = { season?: string; games?: string };
if (!isMainThread) {
  const totals: Totals = {};
  for (const job of (workerData as { jobs: Job[] }).jobs) {
    merge(totals, job.season ? seasonJob(job.season) : gamesJob(job.games!));
  }
  parentPort!.postMessage(totals);
} else {
  const jobs: Job[] = [
    ...Array.from({ length: SEASONS }, (_, i) => ({ season: `compare-${i}` })),
    ...[...Object.keys(EXPERIMENTS), 'offenseFit', 'defenseFit'].map((games) => ({ games })),
  ];
  const workers = availableParallelism();
  const parts = await Promise.all(Array.from({ length: workers }, (_, w) => new Promise<Totals>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { jobs: jobs.filter((_, i) => i % workers === w) } });
    worker.on('message', resolve);
    worker.on('error', reject);
  })));
  const t = parts.reduce(merge, {});
  const g = (k: string): number => t[k] ?? 0;
  const signed = (x: number, d = 1): string => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(d)}`;
  const line = (label: string, f: (key: string) => string): string => `| ${label} | ${VARIANTS.map(([k]) => f(k)).join(' | ')} |`;
  const perGame = (k: string, what: string): number => g(`${k}:${what}`) / g(`${k}:games`);
  const pct = (x: number): string => `${(100 * x).toFixed(1)}%`;
  const games = (name: string, label: string): string =>
    `| ${label} | ${signed(g(`${name}:margin`) / GAMES)} | ${pct(g(`${name}:wins`) / GAMES)} |`;
  const n = g('n');
  const cov = g('xy') / n - (g('x') / n) * (g('y') / n);
  const varX = g('xx') / n - (g('x') / n) ** 2;
  const text = [
    '# What packages and staff change', '',
    `Written by \`npm run compare\`. The same ${SEASONS} leagues and schedules are played three times.`, '',
    '## Across the league', '',
    `| | ${VARIANTS.map(([, label]) => label).join(' | ')} |`, '|---|---:|---:|---:|',
    line('Points per team', (k) => (perGame(k, 'pts') / 2).toFixed(1)),
    line('Possessions per team', (k) => perGame(k, 'poss').toFixed(1)),
    line('Spread between teams (standard deviation, per 100 possessions)', (k) => Math.sqrt(g(`${k}:sd2`) / g('seasons')).toFixed(1)),
    line('Best team, average season', (k) => signed(g(`${k}:best`) / g('seasons'))),
    line('Won by the lower-rated side', (k) => pct(perGame(k, 'upsets'))),
    line('Decided by 3 or fewer', (k) => pct(perGame(k, 'close'))),
    line('Overtime', (k) => pct(perGame(k, 'ot'))), '',
    `Across ${n.toLocaleString('en-US')} team seasons, a staff averaging 10 rating points better in the jobs that affect games was worth ${signed((10 * cov) / varX)} points per 100 possessions over a season. Staffs differ by about ${Math.sqrt(varX).toFixed(0)} points (one standard deviation).`, '',
    '## One change at a time', '',
    `Two copies of the same ordinary team on a neutral floor, ${GAMES.toLocaleString('en-US')} games a row. An even match is 0.0 and 50%; differences under about 0.3 points or 1 percentage point are noise.`, '',
    '| Change | Margin | Wins |', '|---|---:|---:|',
    ...Object.entries(EXPERIMENTS).map(([name, e]) => games(name, `${e.label} instead of 50`)),
    games('offenseFit', 'Best-suited offense instead of the worst-suited'),
    games('defenseFit', 'Best-suited defense instead of the worst-suited'), '',
    'Recruiting, player development and trainer ratings, and the strength coach’s strength and athleticism, do nothing yet: they need recruiting, player growth, injuries and new player ratings.', '',
  ].join('\n');
  writeFileSync('docs/features.md', text);
  console.log(text);
}
