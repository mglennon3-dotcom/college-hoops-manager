/**
 * Plays a full season and prints the top 25, the bracket's path and the champion.
 *   npm run season -- --seed 2027
 */
import { parseArgs } from 'node:util';
import { generateLeague, simulateSeason } from '../src/sim/index.ts';

const { values: a } = parseArgs({
  options: { seed: { type: 'string', default: '1' }, league: { type: 'string', default: '1' } },
});
const league = generateLeague(a.league);
const season = simulateSeason(league, { seed: a.seed });
const team = new Map(league.teams.map((t) => [t.id, t]));
const conf = new Map(league.conferences.map((c) => [c.id, c.name]));
const seedOf = new Map(season.tournament.field.map((f) => [f.teamId, f.seed]));
const name = (id: string): string => team.get(id)!.school;

console.log('Top 25 by adjusted margin (before the tournament)');
console.table([...season.ratings.net].sort((x, y) => y[1] - x[1]).slice(0, 25).map(([id, net]) => {
  const r = season.records.get(id)!;
  return {
    Team: name(id), Conference: conf.get(team.get(id)!.conferenceId), 'Record (final)': `${r.wins}-${r.losses}`,
    'In conference': `${r.confWins}-${r.confLosses}`, Margin: net.toFixed(1), Seed: seedOf.get(id) ?? '',
  };
}));
const scores = new Map(season.games.filter((g) => g.kind === 'nationalTournament').map((g) => [`${g.home}|${g.away}`, g]));
let round = '';
for (const g of [...season.tournament.games].sort((x, y) => order(x.round) - order(y.round))) {
  if (g.round !== round) console.log(`\n${(round = g.round)}`);
  const s = scores.get(`${g.a.teamId}|${g.b.teamId}`)!;
  const line = [[g.a, s.homeScore], [g.b, s.awayScore]] as const;
  const [w, l] = g.winner === g.a.teamId ? line : [line[1], line[0]];
  const upset = w[0].seed > l[0].seed + 1 ? '   upset' : '';
  console.log(`  (${w[0].seed}) ${name(w[0].teamId)} ${w[1]}, (${l[0].seed}) ${name(l[0].teamId)} ${l[1]}${s.overtimes ? ' OT' : ''}${upset}`);
}
console.log(`\nChampion: ${name(season.tournament.champion)}`);

function order(r: string): number {
  return ['Play-In', 'First Round', 'Second Round', 'Regional Semifinal', 'Regional Final', 'National Semifinal', 'National Championship'].indexOf(r);
}
