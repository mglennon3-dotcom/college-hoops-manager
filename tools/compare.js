"use strict";
/**
 * Measures what packages, coaching staffs and injuries change, and writes docs/features.md.
 * Seasons are replayed with the same leagues and schedules, with and without each feature.
 *   node tools/compare.js
 */
const { writeFileSync } = require("fs");
const { availableParallelism } = require("os");
const { isMainThread, parentPort, Worker, workerData } = require("worker_threads");
const { ACTIVE_STAFF_RATINGS, generateLeague, rankPackages, rosterStrength, simulateGame, simulateSeason, STAFF_JOBS, STAFF_RATINGS, } = require("./load.js");
const { merge } = require("./aggregate.js");
const SEASONS = 16;
const GAMES = 8000;
/** About how many players appear for a team in a game, for the injury rate. */
const PLAYERS_PER_GAME = 9.3;
const VARIANTS = [
  ['plain', 'Neither', ['packages', 'staff', 'facilities']],
  ['packages', 'Packages', ['staff', 'facilities']],
  ['full', 'Packages and staff', ['injuries', 'facilities']],
  ['injuries', 'With injuries and facilities too', []],
];
/** Sets every staff rating to `base`, then the ones matching `raise` to `to`. */
function withStaff(team, id, raise, to) {
  const staff = structuredClone(team.staff);
  for (const job of STAFF_JOBS) {
    const ratings = staff[job].ratings;
    for (const key of STAFF_RATINGS[job])
      ratings[key] = raise(`${job}.${key}`) ? to : 50;
  }
  return { ...team, id, staff };
}
const EXPERIMENTS = {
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
function staffLevel(s) {
  const keys = [...ACTIVE_STAFF_RATINGS].filter((k) => !/^(development|recruiting)|strength\.(strength|athleticism)$/.test(k));  // those work in games
  return keys.reduce((sum, k) => {
    const [job, key] = k.split('.');
    return sum + s[job].ratings[key];
  }, 0) / keys.length;
}
function seasonJob(seed) {
  const t = {};
  const add = (k, v) => { t[k] = (t[k] ?? 0) + v; };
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
      if (m <= 3)
        add(`${key}:close`, 1);
      if (g.overtimes)
        add(`${key}:ot`, 1);
      const diff = s.ratings.net.get(g.home) - s.ratings.net.get(g.away) + (g.neutral ? 0 : s.ratings.homeEdge);
      if (diff > 0 !== g.homeScore > g.awayScore)
        add(`${key}:upsets`, 1);
    }
    if (key === 'injuries') {
      for (const i of s.injuries) {
        add(`injury:${i.severity}`, 1);
        add(i.practice ? 'injury:practice' : 'injury:game', 1);
        if (i.days >= 10)
          add('injury:ten', 1);
      }
      const lost = new Map();
      for (const i of s.injuries)
        lost.set(i.teamId, (lost.get(i.teamId) ?? 0) + Math.min(i.days, Math.max(0, 154 - i.day)));
      for (const team of league.teams) {
        const r = team.staff.trainer.ratings;
        const level = (r.prevention + r.diagnosis + r.rehab) / 3;
        const group = level >= 57 ? 'good' : level <= 43 ? 'poor' : 'middle';
        add(`lost:${group}`, lost.get(team.id) ?? 0);
        add(`lostTeams:${group}`, 1);
      }
      for (const team of league.teams) {
        const r = team.facilities.medical, group = r >= 60 ? 'good' : r <= 40 ? 'poor' : 'middle';
        add(`medical:${group}`, lost.get(team.id) ?? 0);
        add(`medicalTeams:${group}`, 1);
      }
      add('injury:teamGames', 2 * s.games.length);
    }
    return s.ratings.net;
  });
  // Change in each team's rating against how good its staff is.
  for (const team of league.teams) {
    const x = staffLevel(team.staff) - 50;
    const y = nets[2].get(team.id) - nets[1].get(team.id);
    add('n', 1);
    add('x', x);
    add('y', y);
    add('xx', x * x);
    add('xy', x * y);
    add('yy', y * y);
  }
  add('seasons', 1);
  return t;
}
function gamesJob(name) {
  const league = generateLeague('compare');
  const ordinary = [...league.teams]
    .sort((a, b) => Math.abs(rosterStrength(a) - 51) - Math.abs(rosterStrength(b) - 51)).slice(0, 60);
  const t = { [`${name}:n`]: GAMES, [`${name}:margin`]: 0, [`${name}:wins`]: 0 };
  for (let i = 0; i < GAMES; i++) {
    const base = ordinary[i % ordinary.length];
    let a, b;
    let mine = {}, theirs = {};
    let without = ['injuries'];
    let out = new Set();
    let conditions = new Map();
    let rooms;
    const e = EXPERIMENTS[name];
    if (e) {
      a = withStaff(base, 'a', e.raise, e.to);
      b = withStaff(base, 'b', () => false, 50);
    }
    else {
      a = { ...base, id: 'a' };
      b = { ...base, id: 'b' };
      const rank = rankPackages(base);
      without = ['staff', 'injuries'];
      const star = [...base.players].sort((x, y) => y.overall - x.overall)[0];
      if (name === 'weightRoom') rooms = [[80], [50]];
      else if (name === 'starOut') {
        b = { ...b, players: b.players.map((p) => ({ ...p, id: `b${p.id}` })) };
        out = new Set([star.id]);
      }
      else if (name === 'starHurt') {
        b = { ...b, players: b.players.map((p) => ({ ...p, id: `b${p.id}` })) };
        conditions = new Map([[star.id, { penalty: 5, risk: 1, injury: { teamId: 'a', playerId: star.id, name: star.name, severity: 'minor', kind: 'ankle sprain', days: 5, playThrough: true, penalty: 5, lingerDays: 0 } }]]);
      }
      else if (name === 'offenseFit') {
        mine = { offense: rank.offense[0] };
        theirs = { offense: rank.offense.at(-1) };
      }
      else {
        mine = { defense: rank.defense[0] };
        theirs = { defense: rank.defense.at(-1) };
      }
    }
    const g = simulateGame(a, b, { skills: true, spots: true, share: true, roles: true, tactics: true, tactics: true, seed: `${name}${i}`, neutral: true, without, out, conditions, rooms, packages: { home: mine, away: theirs } });
    t[`${name}:margin`] += g.home.score - g.away.score;
    if (g.home.score > g.away.score)
      t[`${name}:wins`]++;
  }
  return t;
}
if (!isMainThread) {
  const totals = {};
  for (const job of workerData.jobs) {
    merge(totals, job.season ? seasonJob(job.season) : gamesJob(job.games));
  }
  parentPort.postMessage(totals);
}
else (async () => {
  const jobs = [
    ...Array.from({ length: SEASONS }, (_, i) => ({ season: `compare-${i}` })),
    ...[...Object.keys(EXPERIMENTS), 'offenseFit', 'defenseFit', 'starOut', 'starHurt', 'weightRoom'].map((games) => ({ games })),
  ];
  const workers = availableParallelism();
  const parts = await Promise.all(Array.from({ length: workers }, (_, w) => new Promise((resolve, reject) => {
    const worker = new Worker(__filename, { workerData: { jobs: jobs.filter((_, i) => i % workers === w) } });
    worker.on('message', resolve);
    worker.on('error', reject);
  })));
  const t = parts.reduce(merge, {});
  const g = (k) => t[k] ?? 0;
  const signed = (x, d = 1) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(d)}`;
  const line = (label, f) => `| ${label} | ${VARIANTS.map(([k]) => f(k)).join(' | ')} |`;
  const perGame = (k, what) => g(`${k}:${what}`) / g(`${k}:games`);
  const pct = (x) => `${(100 * x).toFixed(1)}%`;
  const games = (name, label) => `| ${label} | ${signed(g(`${name}:margin`) / GAMES)} | ${pct(g(`${name}:wins`) / GAMES)} |`;
  const teamSeasons = g('n');
  const n = g('n');
  const cov = g('xy') / n - (g('x') / n) * (g('y') / n);
  const varX = g('xx') / n - (g('x') / n) ** 2;
  const text = [
    '# What packages, staff and injuries change', '',
    `Written by \`node tools/compare.js\`. The same ${SEASONS} leagues and schedules are played four times.`, '',
    '## Across the league', '',
    `| | ${VARIANTS.map(([, label]) => label).join(' | ')} |`, `|---|${'---:|'.repeat(VARIANTS.length)}`,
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
    games('defenseFit', 'Best-suited defense instead of the worst-suited'),
    games('starOut', 'Best player sits out'),
    games('starHurt', 'Best player plays hurt, 5 points off every skill'),
    games('weightRoom', 'Weight room 80 instead of 50'), '',
    '## Injuries', '',
    '| | Real | Simulated |', '|---|---:|---:|',
    `| Time-loss injuries in games, per 1,000 player-games [1] | 8.9 | ${((1000 * g('injury:game')) / (g('injury:teamGames') * PLAYERS_PER_GAME)).toFixed(1)} |`,
    `| Game rate against practice rate, per player per day on the floor [2] | 2.1 times | set to match |`,
    `| Cost 10 days or more [3] | 25% | ${pct(g('injury:ten') / (g('injury:game') + g('injury:practice')))} |`, '',
    `A team averages ${((g('injury:game') + g('injury:practice')) / teamSeasons).toFixed(1)} injuries a season: ${['minor', 'moderate', 'serious', 'season'].map((k) => `${(g(`injury:${k}`) / teamSeasons).toFixed(1)} ${k === 'season' ? 'season-ending' : k}`).join(', ')}. Players lose ${(g('lost:good') / g('lostTeams:good')).toFixed(0)} days a season on teams with a good athletic trainer (57 or better) and ${(g('lost:poor') / g('lostTeams:poor')).toFixed(0)} with a poor one (43 or worse). By medical center it is ${(g('medical:good') / g('medicalTeams:good')).toFixed(0)} days with a good one (60 or better) and ${(g('medical:poor') / g('medicalTeams:poor')).toFixed(0)} with a poor one (40 or worse).`, '',
    'These numbers come from search results, not the papers themselves, which are blocked from the machine this was built on. The split between severities beyond the 10-day figure, the ratings hit, and how often injuries linger are my own estimates.', '',
    '1. [The First Decade of Web-Based Sports Injury Surveillance: boys’ and men’s basketball, Journal of Athletic Training 53(11), 2018](https://cdr.lib.unc.edu/downloads/x920g754x), 2004-05 to 2013-14.',
    '2. [Epidemiology of Injuries in NCAA Men’s Basketball: 2014-2015 Through 2018-2019, Journal of Athletic Training](https://pubmed.ncbi.nlm.nih.gov/34280288/), 2014-15 to 2018-19.',
    '3. [Descriptive Epidemiology of Collegiate Men’s Basketball Injuries, 1988-1989 Through 2003-2004](https://pmc.ncbi.nlm.nih.gov/articles/PMC1941286), 1988-89 to 2003-04, through a secondary summary.', '',
    'The development coach, the strength coach’s strength and athleticism, and the recruiting coordinator’s eye for potential work between seasons; see growth.md. Talent evaluation and persuasion work in recruiting, and position training teaches new positions.', '',
  ].join('\n');
  writeFileSync('docs/features.md', text);
  console.log(text);
})();
