"use strict";
/**
 * Real Division I numbers the simulation is compared with. Every target names its source;
 * `derived` ones are arithmetic on sourced numbers. Tolerances were set before tuning.
 */
const SOURCES = {
  LEAD: {
    title: 'Wikipedia, List of NCAA Division I men’s basketball season scoring leaders (2009-10 to 2025-26)',
    url: 'https://en.wikipedia.org/wiki/List_of_NCAA_Division_I_men%27s_basketball_season_scoring_leaders',
    read: 'read through a summary of the page',
  },
  NCAAATT: {
    title: 'NCAA, Men’s Basketball Attendance Records through 2025-26 (361 teams, 5,523 home games; median and top tenth worked out from the 353 team averages that could be read)',
    url: 'https://s3.amazonaws.com/fs.ncaa.org/Docs/stats/m_basketball_RB/Attend.pdf',
  },
  FILL: {
    title: 'AthleticDirectorU, Influencing factors of men’s basketball attendance (76.8% of seats filled in power conferences, 45.6% elsewhere)',
    url: 'https://athleticdirectoru.com/articles/influencing-factors-mbb-attendance/',
    read: 'search index only',
  },
  SR: {
    title: 'Sports-Reference, NCAA Seasons – Game Averages, men’s 2024-25 row (364 teams, 33.1 games each)',
    url: 'https://www.sports-reference.com/cbb/seasons/game-averages.html',
    read: 'search index only',
  },
  WILL: {
    title: 'Stats By Will, The Story of the 2025 Field (2024-25 average offensive rebound rate, March 2025)',
    url: 'https://statsbywill.substack.com/p/the-story-of-the-2025-field-as-told',
    read: 'search index only',
  },
  KP: {
    title: 'Ken Pomeroy, Is home court advantage stronger than ever? (conference games; home margin 2.78 in the season discussed)',
    url: 'https://kenpom.substack.com/p/is-home-court-advantage-stronger',
    read: 'search index only',
  },
  VERSUS: {
    title: 'Versus Sports Simulator, Which Sport Has the Biggest Home-Field Advantage? (2025-26: 67.8% of all games, 58.5% in conference)',
    url: 'https://www.versussportssimulator.com/articles/which-sport-has-the-biggest-home-field-advantage',
    read: 'search index only',
  },
  OT: {
    title: 'NCAA.com, Bonus basketball, 13 January 2026 (136 overtime games, one in every 24.5)',
    url: 'https://www.ncaa.com/news/basketball-men/article/2026-01-13/bonus-basketball-deep-dive-craziest-overtimes-mens-hoops-season',
    read: 'search index only',
  },
  OT538: {
    title: 'FiveThirtyEight, citing ESPN Stats & Info (roughly 6% of games since 1993 went to overtime)',
    url: 'https://fivethirtyeight.com/features/college-basketballs-problem-isnt-endless-nail-biters-its-long-blowouts',
    read: 'search index only',
  },
  MOV: {
    title: 'All My Sports Teams Suck, Margin of Victory in College Football vs College Basketball, 2018 (median 11; about one game in six within 3)',
    url: 'https://www.allmysportsteamssuck.com/2018/02/20/a-look-at-margin-of-victory-in-college-football-vs-college-basketball/',
    read: 'search index only',
  },
  DUKE: {
    title: 'Basketball Insiders, Final Four 2025 (Duke’s KenPom margin of +39.6, called the highest since 2002)',
    url: 'https://www.basketballinsiders.org/news/final-four-2025-duke-vs-houston-will-be-highest-combined-kenpom-ranking-ever-for-a-march-madness-game/',
    read: 'search index only',
  },
  GRAM: {
    title: 'Wikipedia, 2012–13 Grambling State Tigers (KenPom margin of -46.10, the worst tracked)',
    url: 'https://en.wikipedia.org/wiki/2012%E2%80%9313_Grambling_State_Tigers_men%27s_basketball_team',
    read: 'search index only',
  },
  SEEDS: {
    title: 'Wikipedia, NCAA Division I men’s basketball tournament, Seed pairing results (1985–2026, 164 games per first-round pairing)',
    url: 'https://en.wikipedia.org/wiki/NCAA_Division_I_men%27s_basketball_tournament#Seed_pairing_results',
    read: 'read directly',
  },
  TRM: {
    title: 'TeamRankings, Average Scoring Margin (every team; 2023-24, 2024-25 and 2025-26)',
    url: 'https://www.teamrankings.com/ncaa-basketball/stat/average-scoring-margin',
    read: 'read directly',
  },
  CHAMPS: {
    title: 'Bracket Research, Seeds of NCAA Tournament Champions (40 champions, 1985–2025)',
    url: 'https://bracketresearch.com/seeds-of-ncaa-tournament-champions/',
    read: 'read directly',
  },
  ROUNDS: {
    title: 'Bracket Research, Seed History by Round (1985–2025; the Elite 8 covers 39 of the 40 tournaments). Its second-round counts disagree slightly with source “Seed pairing results”, so only later rounds are used',
    url: 'https://bracketresearch.com/seed-history-by-round/',
    read: 'read directly',
  },
  TRT: {
    title: 'TeamRankings team stat tables, 2024-25 (points, possessions, three-point rate, shooting, free throw, offensive rebounding and turnover percentages, assists, fouls); spreads worked out from all 364 teams',
    url: 'https://www.teamrankings.com/ncaa-basketball/stat/possessions-per-game?date=2025-04-08',
    read: 'read directly',
  },
  TR2: {
    title: 'TeamRankings, Points from 2 Pointers (every team, 2024-25)',
    url: 'https://www.teamrankings.com/ncaa-basketball/stat/points-from-2-pointers?date=2025-04-08',
    read: 'read directly',
  },
  TR3: {
    title: 'TeamRankings, Points from 3 Pointers (every team, 2024-25)',
    url: 'https://www.teamrankings.com/ncaa-basketball/stat/points-from-3-pointers?date=2025-04-08',
    read: 'read directly',
  },
};
// The 2024-25 row, per team per game.
const sr = {
  fgm: 26.1, fga: 58.5, tpa: 22.9, tpPct: 0.341, fta: 19.2, ftPct: 0.72,
  trb: 35.3, ast: 13.7, stl: 6.8, blk: 3.4, tov: 11.8, pf: 16.8, pts: 73.9,
};
const orbPct = 0.298;
const tpm = sr.tpa * sr.tpPct;
/** Standard possession estimate. Offensive rebounds = rebound rate x total rebounds. */
const possessions = sr.fga - orbPct * sr.trb + sr.tov + 0.475 * sr.fta;
const TARGETS = [
  { key: 'poss', label: 'Possessions per team', group: 'Pace and scoring', value: possessions, tolerance: 1.5, digits: 1, derived: true, sources: ['SR', 'WILL'], note: 'FGA − ORB + TOV + 0.475 × FTA, overtime included' },
  { key: 'pts', label: 'Points per team', group: 'Pace and scoring', value: sr.pts, tolerance: 1.5, digits: 1, sources: ['SR'] },
  { key: 'ppp', label: 'Points per possession', group: 'Pace and scoring', value: sr.pts / possessions, tolerance: 0.02, digits: 3, derived: true, sources: ['SR', 'WILL'] },
  { key: 'pts2', label: 'Points from two-pointers', group: 'Pace and scoring', value: 35.95, tolerance: 1, digits: 1, sources: ['TR2'] },
  { key: 'pts3', label: 'Points from three-pointers', group: 'Pace and scoring', value: 22.91, tolerance: 1, digits: 1, sources: ['TR3'] },
  { key: 'fgPct', label: 'Field goal %', group: 'Shooting', value: sr.fgm / sr.fga, tolerance: 0.01, digits: 1, percent: true, sources: ['SR'] },
  { key: 'twoPct', label: 'Two-point %', group: 'Shooting', value: (sr.fgm - tpm) / (sr.fga - sr.tpa), tolerance: 0.012, digits: 1, percent: true, derived: true, sources: ['SR'] },
  { key: 'threePct', label: 'Three-point %', group: 'Shooting', value: sr.tpPct, tolerance: 0.01, digits: 1, percent: true, sources: ['SR'] },
  { key: 'ftPct', label: 'Free throw %', group: 'Shooting', value: sr.ftPct, tolerance: 0.01, digits: 1, percent: true, sources: ['SR'] },
  { key: 'threeRate', label: 'Share of shots that are threes', group: 'Shooting', value: sr.tpa / sr.fga, tolerance: 0.015, digits: 1, percent: true, derived: true, sources: ['SR'] },
  { key: 'tovPct', label: 'Turnovers per possession', group: 'Possession battle', value: sr.tov / possessions, tolerance: 0.008, digits: 1, percent: true, derived: true, sources: ['SR', 'WILL'] },
  { key: 'orbPct', label: 'Offensive rebound %', group: 'Possession battle', value: orbPct, tolerance: 0.01, digits: 1, percent: true, sources: ['WILL'] },
  { key: 'ftRate', label: 'Free throw attempts per shot', group: 'Possession battle', value: sr.fta / sr.fga, tolerance: 0.02, digits: 1, percent: true, derived: true, sources: ['SR'] },
  { key: 'trb', label: 'Rebounds', group: 'Per team, per game', value: sr.trb, tolerance: 1.2, digits: 1, sources: ['SR'] },
  { key: 'ast', label: 'Assists', group: 'Per team, per game', value: sr.ast, tolerance: 0.5, digits: 1, sources: ['SR'] },
  { key: 'stl', label: 'Steals', group: 'Per team, per game', value: sr.stl, tolerance: 0.3, digits: 1, sources: ['SR'] },
  { key: 'blk', label: 'Blocks', group: 'Per team, per game', value: sr.blk, tolerance: 0.3, digits: 1, sources: ['SR'] },
  { key: 'pf', label: 'Personal fouls', group: 'Per team, per game', value: sr.pf, tolerance: 0.6, digits: 1, sources: ['SR'] },
  { key: 'confHomeMargin', label: 'Home margin, conference games', group: 'Venue and closeness', value: 2.78, tolerance: 0.5, digits: 2, sources: ['KP'] },
  { key: 'confHomeWin', label: 'Home win %, conference games', group: 'Venue and closeness', value: 0.585, tolerance: 0.02, digits: 1, percent: true, sources: ['VERSUS'], note: 'KenPom puts the last decade near 60%' },
  { key: 'homeWin', label: 'Home win %, all non-neutral games', group: 'Venue and closeness', value: 0.678, tolerance: 0.025, digits: 1, percent: true, sources: ['VERSUS'], note: 'depends on the schedule as much as the engine' },
  { key: 'otPct', label: 'Games reaching overtime', group: 'Venue and closeness', value: 0.05, tolerance: 0.01, digits: 1, percent: true, sources: ['OT', 'OT538'], note: 'midpoint of 4.1% (2025-26 to mid-January) and about 6% (long run)' },
  { key: 'within3', label: 'Games decided by 3 or fewer', group: 'Venue and closeness', value: 1 / 6, tolerance: 0.025, digits: 1, percent: true, sources: ['MOV'], note: 'weak source: one blog, 2018' },
  { key: 'medianMargin', label: 'Median winning margin', group: 'Venue and closeness', value: 11, tolerance: 1, digits: 0, sources: ['MOV'], note: 'weak source: one blog, 2018' },
  { key: 'crowd', label: 'Average home crowd', group: 'Crowds', value: 4231, tolerance: 400, digits: 0, sources: ['NCAAATT'] },
  { key: 'crowdMedian', label: 'Middle school’s average crowd', group: 'Crowds', value: 2092, tolerance: 300, digits: 0, sources: ['NCAAATT'] },
  { key: 'crowdTop', label: 'Average crowd at the edge of the top tenth', group: 'Crowds', value: 10379, tolerance: 1500, digits: 0, sources: ['NCAAATT'] },
  { key: 'fillTop', label: 'Seats filled, five strongest conferences', group: 'Crowds', value: 0.768, tolerance: 0.05, digits: 1, percent: true, sources: ['FILL'] },
  { key: 'fillRest', label: 'Seats filled, everyone else', group: 'Crowds', value: 0.456, tolerance: 0.05, digits: 1, percent: true, sources: ['FILL'] },
  // Averages of 2023-24, 2024-25 and 2025-26: spread 6.44, 6.49, 6.70; best 18.0, 20.5, 18.1; worst 22.3, 29.8, 20.5.
  { key: 'marginSd', label: 'Spread in season scoring margin', group: 'Differences between teams', value: 6.54, tolerance: 0.5, digits: 2, sources: ['TRM'], note: 'standard deviation across all teams, average of three seasons' },
  { key: 'topScorer', label: 'Top scorer in the country, points a game', group: 'Differences between teams', value: 26.5, tolerance: 3.5, digits: 1, sources: ['LEAD'], note: 'average of 2009-10 to 2025-26; the range is how far single years went, 23.1 to 30.1' },
  { key: 'bestMargin', label: 'Best season scoring margin', group: 'Differences between teams', value: 18.9, tolerance: 3, digits: 1, sources: ['TRM'], note: 'average of three seasons; highest was +20.5' },
  { key: 'worstMargin', label: 'Worst season scoring margin', group: 'Differences between teams', value: -24.2, tolerance: 4, digits: 1, sources: ['TRM'], note: 'average of three seasons; lowest was −29.8' },
  // Standard deviations across the 364 teams. Allowed: 20% either way.
  { key: 'pts2Sd', label: 'Points from twos, spread', group: 'Differences between teams', value: 3.74, tolerance: 0.748, digits: 2, sources: ['TR2'] },
  { key: 'pts3Sd', label: 'Points from threes, spread', group: 'Differences between teams', value: 4.04, tolerance: 0.808, digits: 2, sources: ['TR3'] },
  { key: 'ptsSd', label: 'Points, spread', group: 'Differences between teams', value: 5.21, tolerance: 1.042, digits: 2, sources: ['TRT'] },
  { key: 'possSd', label: 'Possessions, spread', group: 'Differences between teams', value: 2.51, tolerance: 0.502, digits: 2, sources: ['TRT'] },
  { key: 'threeRateSd', label: 'Share of shots that are threes, spread', group: 'Differences between teams', value: 0.0541, tolerance: 0.0108, digits: 1, percent: true, sources: ['TRT'] },
  { key: 'fgPctSd', label: 'Field goal %, spread', group: 'Differences between teams', value: 0.0242, tolerance: 0.0048, digits: 1, percent: true, sources: ['TRT'] },
  { key: 'threePctSd', label: 'Three-point %, spread', group: 'Differences between teams', value: 0.0243, tolerance: 0.0049, digits: 1, percent: true, sources: ['TRT'] },
  { key: 'ftPctSd', label: 'Free throw %, spread', group: 'Differences between teams', value: 0.0376, tolerance: 0.0075, digits: 1, percent: true, sources: ['TRT'] },
  { key: 'orbPctSd', label: 'Offensive rebound %, spread', group: 'Differences between teams', value: 0.0445, tolerance: 0.0089, digits: 1, percent: true, sources: ['TRT'] },
  { key: 'tovPctSd', label: 'Turnovers per possession, spread', group: 'Differences between teams', value: 0.0191, tolerance: 0.0038, digits: 1, percent: true, sources: ['TRT'] },
  { key: 'astSd', label: 'Assists, spread', group: 'Differences between teams', value: 1.87, tolerance: 0.374, digits: 2, sources: ['TRT'] },
  { key: 'pfSd', label: 'Personal fouls, spread', group: 'Differences between teams', value: 1.6, tolerance: 0.32, digits: 2, sources: ['TRT'] },
];
/** Better seed's wins and losses in the first round, 1985-2026. */
const FIRST_ROUND = [
  [1, 162, 2], [2, 153, 11], [3, 141, 23], [4, 131, 33], [5, 106, 58], [6, 100, 64], [7, 101, 63], [8, 77, 87],
];
/**
 * How many teams of each seed group reached each round, 1985-2025. The real names appear only
 * here and in the report; the game has its own, given second.
 */
const SEED_GROUPS = [
  ['No. 1', 1, 1], ['No. 2', 2, 2], ['No. 3–4', 3, 4], ['No. 5 or lower', 5, 16],
];
const ROUND_REACHED = [
  ['Sweet 16', 'Regional Semifinal', [136, 103, 162, 246]],
  ['Elite 8', 'Regional Final', [104, 71, 65, 72]],
  ['Final Four', 'National Semifinal', [67, 32, 33, 32]],
  ['Title game', 'National Championship', [41, 13, 15, 11]],
];
/** Champions from 1985 to 2025, 40 in all, by seed. */
const CHAMPIONS = [
  ['No. 1 seed', [1], 26], ['No. 2 or 3 seed', [2, 3], 9], ['No. 4 seed or lower', [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], 5],
];
/** Second-round record of the top four seeds, 1985-2026, from the same tables. */
const SECOND_ROUND = [
  [1, 139, 23], [2, 106, 47], [3, 86, 55], [4, 80, 51],
];
module.exports = { SOURCES, TARGETS, FIRST_ROUND, SEED_GROUPS, ROUND_REACHED, CHAMPIONS, SECOND_ROUND };
