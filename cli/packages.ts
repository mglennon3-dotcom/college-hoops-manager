/**
 * Measures every offensive package against every defensive one and writes docs/packages.md.
 * All games are between copies of ordinary teams, so only the packages differ.
 *   npm run packages
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import {
  DEFENSE_IDS, DEFENSES, generateLeague, matchup, OFFENSE_IDS, OFFENSES, Rng, rosterStrength, simulateGame,
} from '../src/sim/index.ts';

const GAMES = 120_000;
/** Points, possessions and games for each offense-defense pair. */
type Cell = { pts: number; poss: number; n: number };
const empty = (): Cell[] => Array.from({ length: OFFENSE_IDS.length * DEFENSE_IDS.length }, () => ({ pts: 0, poss: 0, n: 0 }));

if (!isMainThread) {
  const { worker, workers } = workerData as { worker: number; workers: number };
  const league = generateLeague('packages');
  const ordinary = [...league.teams]
    .sort((a, b) => Math.abs(rosterStrength(a) - 51) - Math.abs(rosterStrength(b) - 51)).slice(0, 60);
  const cells = empty();
  const rng = new Rng(`packages|${worker}`);
  for (let i = worker; i < GAMES; i += workers) {
    const team = rng.pick(ordinary);
    const twin = { ...team, id: 'twin' };
    const o = [rng.int(0, 6), rng.int(0, 6)], d = [rng.int(0, 6), rng.int(0, 6)];
    const g = simulateGame(team, twin, {
      seed: `p${i}`, neutral: true, without: ['staff'],
      packages: {
        home: { offense: OFFENSE_IDS[o[0]!]!, defense: DEFENSE_IDS[d[0]!]! },
        away: { offense: OFFENSE_IDS[o[1]!]!, defense: DEFENSE_IDS[d[1]!]! },
      },
    });
    for (const [box, off, def] of [[g.home, o[0]!, d[1]!], [g.away, o[1]!, d[0]!]] as const) {
      const c = cells[off * 7 + def]!;
      c.pts += box.score; c.poss += box.possessions; c.n++;
    }
  }
  parentPort!.postMessage(cells);
} else {
  const workers = availableParallelism();
  const parts = await Promise.all(Array.from({ length: workers }, (_, worker) => new Promise<Cell[]>((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { worker, workers } });
    w.on('message', resolve);
    w.on('error', reject);
  })));
  const cells = empty();
  for (const part of parts) part.forEach((c, i) => { cells[i]!.pts += c.pts; cells[i]!.poss += c.poss; cells[i]!.n += c.n; });
  const per100 = (c: Cell): number => (100 * c.pts) / c.poss;
  const row = (o: number): Cell[] => cells.slice(o * 7, o * 7 + 7);
  const column = (d: number): Cell[] => cells.filter((_, i) => i % 7 === d);
  // How often teams really run each package, so "overall" means against the usual mix.
  const leagues = Array.from({ length: 10 }, (_, i) => generateLeague(`mix-${i}`).teams).flat();
  const offenseShare = OFFENSE_IDS.map((id) => leagues.filter((t) => t.packages.offense === id).length / leagues.length);
  const defenseShare = DEFENSE_IDS.map((id) => leagues.filter((t) => t.packages.defense === id).length / leagues.length);
  const versusMix = (list: Cell[], share: number[]): number => list.reduce((s, c, i) => s + per100(c) * share[i]!, 0);
  const average = OFFENSE_IDS.reduce((s, _, i) => s + offenseShare[i]! * versusMix(row(i), defenseShare), 0);
  const percent = (x: number): string => `${Math.round(100 * x)}%`;
  const show = (x: number): string => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(1)}`;
  const text = [
    '# Packages', '',
    `Written by \`npm run packages\` from ${GAMES.toLocaleString('en-US')} games between identical ordinary teams. Each number is how many more or fewer points per 100 possessions the offense scores than the league’s usual ${average.toFixed(1)}. One point per 100 is about 0.7 points a game. Differences under about 0.5 in a single cell are noise.`, '',
    '**▲** marks a matchup designed to favor the offense, **▼** the defense.', '',
    `| Offense ↓ / Defense → | ${DEFENSE_IDS.map((d) => DEFENSES[d].name).join(' | ')} | Against the usual mix | Teams running it |`,
    `|---|${'---:|'.repeat(DEFENSE_IDS.length + 2)}`,
    ...OFFENSE_IDS.map((o, i) => `| ${OFFENSES[o].name} | ${row(i).map((c, j) => show(per100(c) - average) + ['▼', '', '▲'][matchup(o, DEFENSE_IDS[j]!) + 1]!).join(' | ')} | ${show(versusMix(row(i), defenseShare) - average)} | ${percent(offenseShare[i]!)} |`),
    `| Against the usual mix | ${DEFENSE_IDS.map((_, j) => show(versusMix(column(j), offenseShare) - average)).join(' | ')} | | |`,
    `| Teams running it | ${defenseShare.map(percent).join(' | ')} | | |`, '',
    'The "Against the usual mix" row and column should be close to zero: no package is better than the rest for an ordinary roster. These games use ordinary rosters, so they show matchups, not how a package fits an unusual roster.', '',
    '| Package | What it does |', '|---|---|',
    ...OFFENSE_IDS.map((o) => `| ${OFFENSES[o].name} | ${OFFENSES[o].idea} |`),
    ...DEFENSE_IDS.map((d) => `| ${DEFENSES[d].name} | ${DEFENSES[d].idea} |`), '',
  ].join('\n');
  if (process.argv.includes('--suggest')) {
    // About 43 points per 100 for each unit of shot logit.
    for (const [i, id] of OFFENSE_IDS.entries()) console.error(id, (OFFENSES[id].balance - (versusMix(row(i), defenseShare) - average) / 43).toFixed(3));
    for (const [j, id] of DEFENSE_IDS.entries()) console.error(id, (DEFENSES[id].balance + (versusMix(column(j), offenseShare) - average) / 43).toFixed(3));
  }
  writeFileSync('docs/packages.md', text);
  console.log(text);
}
