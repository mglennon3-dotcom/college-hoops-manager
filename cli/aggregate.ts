import { generateLeague, replayTournament, simulateSeason, type Tournament } from '../src/sim/index.ts';

/** Named running totals. Adding two together merges two batches of seasons. */
export type Totals = Record<string, number>;

/** One bracket is only 67 games, so each season's is selected and played this many times. */
export const TOURNAMENTS_PER_SEASON = 10;

export function merge(into: Totals, from: Totals): Totals {
  for (const k in from) into[k] = (into[k] ?? 0) + from[k]!;
  return into;
}

/** Simulates one season in its own freshly generated league and adds up what happened. */
export function seasonTotals(seed: string): Totals {
  const t: Totals = {};
  const add = (k: string, v = 1): void => { t[k] = (t[k] ?? 0) + v; };
  const league = generateLeague(seed);
  const scorers = new Map<string, { pts: number; games: number }>();
  const result = simulateSeason(league, {
    seed,
    onGame: (g, rec) => {
      add('games');
      const margin = g.home.score - g.away.score;
      const abs = Math.abs(margin);
      add(`margin:${abs}`);
      if (g.overtimes > 0) add('ot');
      if (abs <= 3) add('within3');
      if (abs >= 20) add('blowouts');
      for (const s of [g.home, g.away]) {
        add('poss', s.possessions);
        for (const [k, v] of Object.entries(s.totals)) add(k, v);
        for (const p of s.players) {
          if (!p.seconds) continue;
          const x = scorers.get(p.playerId) ?? { pts: 0, games: 0 };
          x.pts += p.pts;
          x.games++;
          scorers.set(p.playerId, x);
          if (p.pf >= 5) add('foulOuts');
          if (p.pts >= 30) add('thirties');
          if (p.seconds >= 600) add('tenMinutePlayers');
          if (p.started) { add('starterSeconds', p.seconds); add('starters'); }
        }
      }
      if (!rec.neutral) {
        add('homeGames');
        if (margin > 0) add('homeWins');
      }
      if (rec.kind === 'conference') {
        add('confGames');
        add('confMargin', margin);
        if (margin > 0) add('confHomeWins');
      }
    },
  });
  add('seasons');
  add('teams', league.teams.length);

  const net = [...result.ratings.net.values()].sort((a, b) => b - a);
  add('best', net[0]!);
  add(`bestNet:${Math.round(net[0]!)}`);
  add(`worstNet:${Math.round(net.at(-1)!)}`);
  add('worst', net.at(-1)!);
  add('netSq', net.reduce((s, x) => s + x * x, 0) / net.length);
  const ppg = [...scorers.values()].filter((x) => x.games >= 20).map((x) => x.pts / x.games);
  add('topScorer', Math.max(...ppg));
  const pct = [...result.records.values()].map((r) => r.wins / (r.wins + r.losses));
  add('bestPct', Math.max(...pct));
  if ([...result.records.values()].some((r) => r.losses === 0)) add('unbeaten');

  addTournament(t, result.tournament);
  for (let i = 1; i < TOURNAMENTS_PER_SEASON; i++) {
    addTournament(t, replayTournament(league, result, `${seed}|replay${i}`));
  }
  return t;
}

function addTournament(t: Totals, cup: Tournament): void {
  const add = (k: string): void => { t[k] = (t[k] ?? 0) + 1; };
  add('tournaments');
  const champion = cup.field.find((f) => f.teamId === cup.champion)!;
  add(`champion:${champion.seed}`);
  for (const g of cup.games) {
    const winner = g.winner === g.a.teamId ? g.a : g.b;
    if (g.round === 'Final Four') add(`finalFour:${g.a.seed}`), add(`finalFour:${g.b.seed}`);
    if (g.a.seed === g.b.seed) continue;
    const top = Math.min(g.a.seed, g.b.seed);
    if (g.round === 'Round of 64') add(`r64:${top}:${winner.seed === top ? 'w' : 'l'}`);
    if (g.round === 'Round of 32') {
      for (const e of [g.a, g.b]) if (e.seed <= 4) add(`r32:${e.seed}:${e === winner ? 'w' : 'l'}`);
    }
  }
}
