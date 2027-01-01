/**
 * Simulates many seasons and writes docs/calibration.md, comparing them with real numbers.
 *   npm run calibrate                      100 seasons
 *   npm run calibrate -- --seasons 40 --out /tmp/report.md
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { merge, TOURNAMENTS_PER_SEASON, type Totals } from './aggregate.ts';
import { CHAMPIONS, FIRST_ROUND, ROUND_REACHED, SECOND_ROUND, SEED_GROUPS, SOURCES, TARGETS, type SourceId, type Target } from './targets.ts';

const { values: args } = parseArgs({
  options: {
    seasons: { type: 'string', default: '100' },
    seed: { type: 'string', default: 'calibration' },
    out: { type: 'string', default: 'docs/calibration.md' },
  },
});
const seasons = Number(args.seasons);
if (!Number.isInteger(seasons) || seasons < 1) throw new Error('--seasons must be a positive whole number');

const started = Date.now();
const totals = await run(seasons, args.seed);
const report = write(totals);
writeFileSync(args.out, report.text);
console.log(report.text);
console.error(`\n${report.misses} outside tolerance. ${((Date.now() - started) / 1000).toFixed(0)}s. Wrote ${args.out}`);

async function run(count: number, seed: string): Promise<Totals> {
  const workers = Math.min(availableParallelism(), count);
  let done = 0;
  const parts = await Promise.all(Array.from({ length: workers }, (_, w) => {
    const seeds = Array.from({ length: count }, (_, i) => i).filter((i) => i % workers === w).map((i) => `${seed}-${i}`);
    return new Promise<Totals>((resolve, reject) => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { workerData: { seeds } });
      worker.on('message', (m: { done?: number; totals?: Totals }) => {
        if (m.totals) resolve(m.totals);
        else if (++done % 20 === 0) console.error(`${done}/${count} seasons`);
      });
      worker.on('error', reject);
    });
  }));
  return parts.reduce(merge, {});
}

function measured(t: Totals): Record<string, number> {
  const g = (k: string): number => t[k] ?? 0;
  const teamGames = 2 * g('games');
  const perGame = (k: string): number => g(k) / teamGames;
  let seen = 0;
  let medianMargin = 0;
  while (seen < g('games') / 2) seen += g(`margin:${++medianMargin}`);
  return {
    poss: perGame('poss'), pts: perGame('pts'), ppp: g('pts') / g('poss'),
    fgPct: g('fgm') / g('fga'), twoPct: (g('fgm') - g('tpm')) / (g('fga') - g('tpa')),
    threePct: g('tpm') / g('tpa'), ftPct: g('ftm') / g('fta'), threeRate: g('tpa') / g('fga'),
    tovPct: g('tov') / g('poss'), orbPct: g('orb') / (g('orb') + g('drb')), ftRate: g('fta') / g('fga'),
    trb: perGame('orb') + perGame('drb'), ast: perGame('ast'), stl: perGame('stl'),
    blk: perGame('blk'), pf: perGame('pf'),
    confHomeMargin: g('confMargin') / g('confGames'), confHomeWin: g('confHomeWins') / g('confGames'),
    homeWin: g('homeWins') / g('homeGames'), otPct: g('ot') / g('games'),
    within3: g('within3') / g('games'), medianMargin,
    pts2: 2 * (perGame('fgm') - perGame('tpm')), pts3: 3 * perGame('tpm'),
    bestMargin: g('bestMargin') / g('seasons'), worstMargin: g('worstMargin') / g('seasons'),
    ...Object.fromEntries(Object.keys(t).filter((k) => k.endsWith('Sd')).map((k) => [k, g(k) / g('seasons')])),
  };
}

/** 95% Wilson interval for a win rate. */
function interval(wins: number, n: number): [number, number] {
  const z = 1.96, p = wins / n, d = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [mid - half, mid + half];
}

function write(t: Totals): { text: string; misses: number } {
  const g = (k: string): number => t[k] ?? 0;
  const pct = (x: number, d = 1): string => `${(100 * x).toFixed(d)}%`;
  const num = (target: Target, x: number): string => (target.percent ? pct(x, target.digits) : x.toFixed(target.digits).replace('-', '−'));
  const order: SourceId[] = [];
  const cite = (ids: readonly SourceId[]): string => ids.map((id) => {
    if (!order.includes(id)) order.push(id);
    return `[${order.indexOf(id) + 1}]`;
  }).join('');
  const sim = measured(t);
  let misses = 0;
  const missed: string[] = [];
  const verdict = (ok: boolean, label: string): string => {
    if (ok) return 'ok';
    misses++;
    missed.push(label);
    return '**MISS**';
  };
  const perSeason = (k: string): number => g(k) / g('seasons');

  const out: string[] = [];
  let group = '';
  for (const target of TARGETS) {
    if (target.group !== group) {
      group = target.group;
      out.push('', `### ${group}`, '', '| | Real | Simulated | Allowed | |', '|---|---:|---:|---:|---|');
    }
    const ok = Math.abs(sim[target.key]! - target.value) <= target.tolerance + 1e-9;
    const allowed = target.percent ? `±${(100 * target.tolerance).toFixed(1)} pts` : `±${target.tolerance}`;
    const note = [target.derived ? 'derived' : '', target.note ?? ''].filter(Boolean).join('; ');
    out.push(`| ${target.label} ${cite(target.sources)}${note ? `<br><small>${note}</small>` : ''} | ${num(target, target.value)} | ${num(target, sim[target.key]!)} | ${allowed} | ${verdict(ok, target.label)} |`);
  }

  out.push('', '### First round of the tournament', '',
    'The allowed range is the 95% interval around the real record, which covers only 164 games per pairing. To steady the simulated side, each season’s bracket is selected and played ' + TOURNAMENTS_PER_SEASON + ' times.', '',
    `| Pairing ${cite(['SEEDS'])} | Real upsets | Simulated upsets | Allowed | |`, '|---|---:|---:|---:|---|');
  for (const [seed, w, l] of FIRST_ROUND) {
    const sw = g(`r64:${seed}:w`), sl = g(`r64:${seed}:l`);
    const [lo, hi] = interval(l, w + l);
    const rate = sl / (sw + sl);
    const label = `${17 - seed} over ${seed}`;
    out.push(`| ${label} | ${pct(l / (w + l))} (${l} of ${w + l}) | ${pct(rate)} (${sl} of ${sw + sl}) | ${pct(lo, 0)}–${pct(hi, 0)} | ${verdict(rate >= lo && rate <= hi, label)} |`);
  }
  out.push('', '### Second round', '', `| Seed ${cite(['SEEDS'])} | Real win % | Simulated win % | Allowed | |`, '|---|---:|---:|---:|---|');
  for (const [seed, w, l] of SECOND_ROUND) {
    const sw = g(`r32:${seed}:w`), sl = g(`r32:${seed}:l`);
    const [lo, hi] = interval(w, w + l);
    const rate = sw / (sw + sl);
    out.push(`| No. ${seed} | ${pct(w / (w + l))} (${w}–${l}) | ${pct(rate)} (${sw}–${sl}) | ${pct(lo, 0)}–${pct(hi, 0)} | ${verdict(rate >= lo && rate <= hi, `No. ${seed} seed in the second round`)} |`);
  }

  out.push('', '### Who gets to the later rounds', '', 'Share of the places in each round held by each group of seeds.', '',
    `| Round and seeds ${cite(['ROUNDS'])} | Real | Simulated | Allowed | |`, '|---|---:|---:|---:|---|');
  for (const [round, inGame, counts] of ROUND_REACHED) {
    const real = counts.reduce((a, b) => a + b, 0);
    const places = Array.from({ length: 16 }, (_, i) => g(`reach:${inGame}:${i + 1}`));
    const all = places.reduce((a, b) => a + b, 0);
    SEED_GROUPS.forEach(([label, from, to], i) => {
      const rate = places.slice(from - 1, to).reduce((a, b) => a + b, 0) / all;
      const [lo, hi] = interval(counts[i]!, real);
      out.push(`| ${round}, ${label} | ${pct(counts[i]! / real, 0)} | ${pct(rate, 0)} | ${pct(lo, 0)}–${pct(hi, 0)} | ${verdict(rate >= lo && rate <= hi, `${label} seeds in the ${round}`)} |`);
    });
  }
  out.push('', '### Champions', '', `| Champion ${cite(['CHAMPS'])} | Real | Simulated | Allowed | |`, '|---|---:|---:|---:|---|');
  for (const [label, seeds, titles] of CHAMPIONS) {
    const rate = seeds.reduce((a, s) => a + g(`champion:${s}`), 0) / g('tournaments');
    const [lo, hi] = interval(titles, 40);
    out.push(`| ${label} | ${pct(titles / 40, 0)} (${titles} of 40) | ${pct(rate, 0)} | ${pct(lo, 0)}–${pct(hi, 0)} | ${verdict(rate >= lo && rate <= hi, `${label} champions`)} |`);
  }

  const seen = (prefix: string): number[] => Object.keys(t).filter((k) => k.startsWith(`${prefix}:`)).map((k) => Number(k.split(':')[1]));
  const highest = Math.max(...seen('bestNet'));
  const lowest = Math.min(...seen('worstNet'));
  const spread = [
    '', '### Spread between teams', '',
    'Opponent-adjusted points per 100 possessions against an average team. I found only record values for this measure, so it has no pass mark; the checks under “Differences between teams” use scoring margin instead.', '',
    '| | Real | Simulated, average season | Simulated, most extreme season |', '|---|---|---:|---:|',
    `| Best team | +39.6, among the highest ever ${cite(['DUKE'])} | +${perSeason('best').toFixed(1)} | +${highest} |`,
    `| Worst team | −46.1, the lowest ever ${cite(['GRAM'])} | ${perSeason('worst').toFixed(1).replace('-', '−')} | −${-lowest} |`,
    `| Standard deviation | not found | ${Math.sqrt(perSeason('netSq')).toFixed(1)} | |`,
  ];
  const seeds = (prefix: string, n: number): string => Array.from({ length: 16 }, (_, i) => i + 1)
    .filter((s) => g(`${prefix}:${s}`)).map((s) => `No. ${s} ${pct(g(`${prefix}:${s}`) / n, 0)}`).join(', ');
  const colour = [
    '', '### Simulated only', '', 'No sourced comparison, listed so odd results are easy to spot.', '',
    `- Starters average ${(g('starterSeconds') / g('starters') / 60).toFixed(1)} minutes; ${(g('tenMinutePlayers') / (2 * g('games'))).toFixed(1)} players a side play at least 10.`,
    `- ${(g('foulOuts') / g('games')).toFixed(2)} players foul out per game.`,
    `- ${pct(g('blowouts') / g('games'))} of games are decided by 20 or more.`,
    `- The national scoring leader averages ${perSeason('topScorer').toFixed(1)} points; someone scores 30 or more ${Math.round(perSeason('thirties'))} times a season.`,
    `- The best record in the country averages ${pct(perSeason('bestPct'))}; ${g('unbeaten')} of ${g('seasons')} seasons had an unbeaten champion.`,
    `- Champions by seed: ${seeds('champion', g('tournaments'))}.`,
    `- Final Four places by seed: ${seeds('finalFour', 4 * g('tournaments'))}.`,
  ];

  const text = [
    '# Calibration report', '',
    `Written by \`npm run calibrate -- --seasons ${seasons} --seed ${args.seed}\`. Each season uses a newly generated league of ${g('teams') / g('seasons')} teams: ${g('seasons')} seasons, ${g('games').toLocaleString('en-US')} games. The engine was tuned against these same numbers, so a pass shows a good fit, not an independent prediction.`, '',
    misses
      ? `**${misses} of ${TARGETS.length + FIRST_ROUND.length + SECOND_ROUND.length + CHAMPIONS.length + ROUND_REACHED.length * SEED_GROUPS.length} checks miss:** ${missed.join('; ')}.`
      : `All ${TARGETS.length + FIRST_ROUND.length + SECOND_ROUND.length + CHAMPIONS.length + ROUND_REACHED.length * SEED_GROUPS.length} checks are inside their allowed range.`,
    ...out, ...spread, ...colour,
    '', '## Sources', '',
    'Most of these sites are blocked from the machine this was built on. “Search index only” means the number came from a web search’s copy of the page and was not checked on the page itself. “Derived” means arithmetic on the sourced numbers.', '',
    ...order.map((id, i) => `${i + 1}. [${SOURCES[id].title}](${SOURCES[id].url}) — ${SOURCES[id].read}`), '',
  ].join('\n');
  return { text, misses };
}
