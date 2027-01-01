"use strict";
const { generateLeague, replayTournament, simulateSeason } = require("./load.js");
/** One bracket is only 67 games, so each season's is selected and played this many times. */
const TOURNAMENTS_PER_SEASON = 10;
function merge(into, from) {
  for (const k in from)
    into[k] = (into[k] ?? 0) + from[k];
  return into;
}
/** Simulates one season in its own freshly generated league and adds up what happened. */
function seasonTotals(seed) {
  const t = {};
  const add = (k, v = 1) => { t[k] = (t[k] ?? 0) + v; };
  const league = generateLeague(seed);
  const scorers = new Map();
  const byTeam = new Map(league.teams.map((x) => [x.id, { games: 0, margin: 0, poss: 0, orbChances: 0, stats: {} }]));
  const result = simulateSeason(league, {
    seed,
    onGame: (g, rec) => {
      add('games');
      const margin = g.home.score - g.away.score;
      const abs = Math.abs(margin);
      add(`margin:${abs}`);
      if (g.overtimes > 0)
        add('ot');
      if (abs <= 3)
        add('within3');
      if (abs >= 20)
        add('blowouts');
      for (const s of [g.home, g.away]) {
        const x = byTeam.get(s.teamId);
        x.games++;
        x.margin += s === g.home ? margin : -margin;
        x.poss += s.possessions;
        x.orbChances += s.totals.orb + (s === g.home ? g.away : g.home).totals.drb;
        merge(x.stats, { ...s.totals });
        add('poss', s.possessions);
        for (const [k, v] of Object.entries(s.totals))
          add(k, v);
        for (const p of s.players) {
          if (!p.seconds)
            continue;
          const sc = scorers.get(p.playerId) ?? { pts: 0, games: 0 };
          sc.pts += p.pts;
          sc.games++;
          scorers.set(p.playerId, sc);
          if (p.pf >= 5)
            add('foulOuts');
          if (p.pts >= 30)
            add('thirties');
          if (p.seconds >= 600)
            add('tenMinutePlayers');
          if (p.started) {
            add('starterSeconds', p.seconds);
            add('starters');
          }
        }
      }
      if (!rec.neutral) {
        add('homeGames');
        if (margin > 0)
          add('homeWins');
      }
      if (rec.kind === 'conference') {
        add('confGames');
        add('confMargin', margin);
        if (margin > 0)
          add('confHomeWins');
      }
    },
  });
  add('seasons');
  add('teams', league.teams.length);
  const season = [...byTeam.values()].map((x) => {
    const per = (k, by = x.games) => x.stats[k] / by;
    return {
      margin: x.margin / x.games, pts: per('pts'), poss: x.poss / x.games,
      pts2: 2 * (per('fgm') - per('tpm')), pts3: 3 * per('tpm'),
      threeRate: per('tpa', x.stats.fga), fgPct: per('fgm', x.stats.fga), threePct: per('tpm', x.stats.tpa),
      ftPct: per('ftm', x.stats.fta), orbPct: per('orb', x.orbChances), tovPct: per('tov', x.poss),
      ast: per('ast'), pf: per('pf'),
    };
  });
  for (const key of Object.keys(season[0])) {
    const list = season.map((x) => x[key]);
    const mean = list.reduce((a, b) => a + b, 0) / list.length;
    add(`${key}Sd`, Math.sqrt(list.reduce((a, b) => a + (b - mean) ** 2, 0) / list.length));
  }
  const crowds = result.state.crowds, ids = league.teams.map((x) => x.id), top = new Set(league.conferences.slice(0, 5).flatMap((c) => c.teamIds));
  const averages = ids.map((id) => crowds[id].total / crowds[id].games).sort((a, b) => a - b);
  const filled = (list) => list.reduce((s, id) => s + crowds[id].total / crowds[id].seats, 0) / list.length;
  add('crowdTotal', ids.reduce((s, id) => s + crowds[id].total, 0));
  add('crowdGames', ids.reduce((s, id) => s + crowds[id].games, 0));
  add('crowdMedian', averages[Math.floor(averages.length / 2)]);
  add('crowdTop', averages[Math.floor(averages.length * 0.9)]);
  add('fillTop', filled([...top]));
  add('fillRest', filled(ids.filter((id) => !top.has(id))));
  add('bestMargin', Math.max(...season.map((x) => x.margin)));
  add('worstMargin', Math.min(...season.map((x) => x.margin)));
  const net = [...result.ratings.net.values()].sort((a, b) => b - a);
  add('best', net[0]);
  add(`bestNet:${Math.round(net[0])}`);
  add(`worstNet:${Math.round(net.at(-1))}`);
  add('worst', net.at(-1));
  add('netSq', net.reduce((s, x) => s + x * x, 0) / net.length);
  const ppg = [...scorers.values()].filter((x) => x.games >= 20).map((x) => x.pts / x.games);
  add('topScorer', Math.max(...ppg));
  const pct = [...result.records.values()].map((r) => r.wins / (r.wins + r.losses));
  add('bestPct', Math.max(...pct));
  if ([...result.records.values()].some((r) => r.losses === 0))
    add('unbeaten');
  addTournament(t, result.tournament);
  for (let i = 1; i < TOURNAMENTS_PER_SEASON; i++) {
    addTournament(t, replayTournament(league, result, `${seed}|replay${i}`));
  }
  return t;
}
function addTournament(t, cup) {
  const add = (k) => { t[k] = (t[k] ?? 0) + 1; };
  add('tournaments');
  const champion = cup.field.find((f) => f.teamId === cup.champion);
  add(`champion:${champion.seed}`);
  for (const g of cup.games) {
    const winner = g.winner === g.a.teamId ? g.a : g.b;
    for (const e of [g.a, g.b])
      add(`reach:${g.round}:${e.seed}`);
    if (g.round === 'National Semifinal')
      add(`finalFour:${g.a.seed}`), add(`finalFour:${g.b.seed}`);
    if (g.a.seed === g.b.seed)
      continue;
    const top = Math.min(g.a.seed, g.b.seed);
    if (g.round === 'First Round')
      add(`r64:${top}:${winner.seed === top ? 'w' : 'l'}`);
    if (g.round === 'Second Round') {
      for (const e of [g.a, g.b])
        if (e.seed <= 4)
          add(`r32:${e.seed}:${e === winner ? 'w' : 'l'}`);
    }
  }
}
module.exports = { TOURNAMENTS_PER_SEASON, merge, seasonTotals };
