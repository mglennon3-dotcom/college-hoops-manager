# Calibration report

Written by `node tools/calibrate.js --seasons 100 --seed calibration`. Each season uses a newly generated league of 360 teams: 100 seasons, 597,411 games. The engine was tuned against these same numbers, so a pass shows a good fit, not an independent prediction.

**4 of 70 checks miss:** Games decided by 3 or fewer; No. 1 seed in the second round; No. 1 seeds in the Elite 8; No. 5 or lower seeds in the Elite 8.

### Pace and scoring

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Possessions per team [1][2]<br><small>derived; FGA − ORB + TOV + 0.475 × FTA, overtime included</small> | 68.9 | 68.8 | ±1.5 | ok |
| Points per team [1] | 73.9 | 73.4 | ±1.5 | ok |
| Points per possession [1][2]<br><small>derived</small> | 1.073 | 1.067 | ±0.02 | ok |
| Points from two-pointers [3] | 36.0 | 36.8 | ±1 | ok |
| Points from three-pointers [4] | 22.9 | 23.4 | ±1 | ok |

### Shooting

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Field goal % [1] | 44.6% | 44.8% | ±1.0 pts | ok |
| Two-point % [1]<br><small>derived</small> | 51.4% | 51.6% | ±1.2 pts | ok |
| Three-point % [1] | 34.1% | 34.3% | ±1.0 pts | ok |
| Free throw % [1] | 72.0% | 71.4% | ±1.0 pts | ok |
| Share of shots that are threes [1]<br><small>derived</small> | 39.1% | 38.9% | ±1.5 pts | ok |

### Possession battle

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Turnovers per possession [1][2]<br><small>derived</small> | 17.1% | 17.0% | ±0.8 pts | ok |
| Offensive rebound % [2] | 29.8% | 29.4% | ±1.0 pts | ok |
| Free throw attempts per shot [1]<br><small>derived</small> | 32.8% | 31.8% | ±2.0 pts | ok |

### Per team, per game

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Rebounds [1] | 35.3 | 35.2 | ±1.2 | ok |
| Assists [1] | 13.7 | 13.5 | ±0.5 | ok |
| Steals [1] | 6.8 | 6.7 | ±0.3 | ok |
| Blocks [1] | 3.4 | 3.4 | ±0.3 | ok |
| Personal fouls [1] | 16.8 | 17.1 | ±0.6 | ok |

### Venue and closeness

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Home margin, conference games [5] | 2.78 | 2.96 | ±0.5 | ok |
| Home win %, conference games [6]<br><small>KenPom puts the last decade near 60%</small> | 58.5% | 58.9% | ±2.0 pts | ok |
| Home win %, all non-neutral games [6]<br><small>depends on the schedule as much as the engine</small> | 67.8% | 66.1% | ±2.5 pts | ok |
| Games reaching overtime [7][8]<br><small>midpoint of 4.1% (2025-26 to mid-January) and about 6% (long run)</small> | 5.0% | 4.2% | ±1.0 pts | ok |
| Games decided by 3 or fewer [9]<br><small>weak source: one blog, 2018</small> | 16.7% | 13.4% | ±2.5 pts | **MISS** |
| Median winning margin [9]<br><small>weak source: one blog, 2018</small> | 11 | 11 | ±1 | ok |

### Differences between teams

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Spread in season scoring margin [10]<br><small>standard deviation across all teams, average of three seasons</small> | 6.54 | 6.80 | ±0.5 | ok |
| Best season scoring margin [10]<br><small>average of three seasons; highest was +20.5</small> | 18.9 | 21.4 | ±3 | ok |
| Worst season scoring margin [10]<br><small>average of three seasons; lowest was −29.8</small> | −24.2 | −21.2 | ±4 | ok |
| Points from twos, spread [3] | 3.74 | 3.70 | ±0.748 | ok |
| Points from threes, spread [4] | 4.04 | 4.48 | ±0.808 | ok |
| Points, spread [11] | 5.21 | 5.31 | ±1.042 | ok |
| Possessions, spread [11] | 2.51 | 2.52 | ±0.502 | ok |
| Share of shots that are threes, spread [11] | 5.4% | 5.5% | ±1.1 pts | ok |
| Field goal %, spread [11] | 2.4% | 2.1% | ±0.5 pts | ok |
| Three-point %, spread [11] | 2.4% | 2.6% | ±0.5 pts | ok |
| Free throw %, spread [11] | 3.8% | 3.6% | ±0.8 pts | ok |
| Offensive rebound %, spread [11] | 4.5% | 3.9% | ±0.9 pts | ok |
| Turnovers per possession, spread [11] | 1.9% | 1.6% | ±0.4 pts | ok |
| Assists, spread [11] | 1.87 | 1.54 | ±0.374 | ok |
| Personal fouls, spread [11] | 1.60 | 1.59 | ±0.32 | ok |

### First round of the tournament

The allowed range is the 95% interval around the real record, which covers only 164 games per pairing. To steady the simulated side, each season’s bracket is selected and played 10 times.

| Pairing [12] | Real upsets | Simulated upsets | Allowed | |
|---|---:|---:|---:|---|
| 16 over 1 | 1.2% (2 of 164) | 2.6% (106 of 4000) | 0%–4% | ok |
| 15 over 2 | 6.7% (11 of 164) | 6.9% (276 of 4000) | 4%–12% | ok |
| 14 over 3 | 14.0% (23 of 164) | 12.7% (509 of 4000) | 10%–20% | ok |
| 13 over 4 | 20.1% (33 of 164) | 20.9% (837 of 4000) | 15%–27% | ok |
| 12 over 5 | 35.4% (58 of 164) | 31.3% (1253 of 4000) | 28%–43% | ok |
| 11 over 6 | 39.0% (64 of 164) | 40.7% (1628 of 4000) | 32%–47% | ok |
| 10 over 7 | 38.4% (63 of 164) | 43.8% (1750 of 4000) | 31%–46% | ok |
| 9 over 8 | 53.0% (87 of 164) | 48.4% (1936 of 4000) | 45%–61% | ok |

### Second round

| Seed [12] | Real win % | Simulated win % | Allowed | |
|---|---:|---:|---:|---|
| No. 1 | 85.8% (139–23) | 78.6% (3060–834) | 80%–90% | **MISS** |
| No. 2 | 69.3% (106–47) | 69.7% (2597–1127) | 62%–76% | ok |
| No. 3 | 61.0% (86–55) | 64.9% (2266–1225) | 53%–69% | ok |
| No. 4 | 61.1% (80–51) | 58.1% (1839–1324) | 53%–69% | ok |

### Who gets to the later rounds

Share of the places in each round held by each group of seeds.

| Round and seeds [13] | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Sweet 16, No. 1 | 21% | 19% | 18%–24% | ok |
| Sweet 16, No. 2 | 16% | 16% | 13%–19% | ok |
| Sweet 16, No. 3–4 | 25% | 26% | 22%–29% | ok |
| Sweet 16, No. 5 or lower | 38% | 39% | 34%–42% | ok |
| Elite 8, No. 1 | 33% | 28% | 28%–39% | **MISS** |
| Elite 8, No. 2 | 23% | 20% | 18%–28% | ok |
| Elite 8, No. 3–4 | 21% | 24% | 17%–26% | ok |
| Elite 8, No. 5 or lower | 23% | 28% | 19%–28% | **MISS** |
| Final Four, No. 1 | 41% | 39% | 34%–49% | ok |
| Final Four, No. 2 | 20% | 19% | 14%–26% | ok |
| Final Four, No. 3–4 | 20% | 22% | 15%–27% | ok |
| Final Four, No. 5 or lower | 20% | 20% | 14%–26% | ok |
| Title game, No. 1 | 51% | 49% | 40%–62% | ok |
| Title game, No. 2 | 16% | 19% | 10%–26% | ok |
| Title game, No. 3–4 | 19% | 18% | 12%–29% | ok |
| Title game, No. 5 or lower | 14% | 14% | 8%–23% | ok |

### Champions

| Champion [14] | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| No. 1 seed | 65% (26 of 40) | 58% | 50%–78% | ok |
| No. 2 or 3 seed | 23% (9 of 40) | 26% | 12%–38% | ok |
| No. 4 seed or lower | 13% (5 of 40) | 16% | 5%–26% | ok |

### Spread between teams

Opponent-adjusted points per 100 possessions against an average team. I found only record values for this measure, so it has no pass mark; the checks under “Differences between teams” use scoring margin instead.

| | Real | Simulated, average season | Simulated, most extreme season |
|---|---|---:|---:|
| Best team | +39.6, among the highest ever [15] | +35.7 | +47 |
| Worst team | −46.1, the lowest ever [16] | −33.3 | −48 |
| Standard deviation | not found | 11.9 | |

### Simulated only

No sourced comparison, listed so odd results are easy to spot.

- Starters average 29.4 minutes; 7.2 players a side play at least 10.
- 0.47 players foul out per game.
- 18.8% of games are decided by 20 or more.
- The national scoring leader averages 28.2 points; someone scores 30 or more 518 times a season.
- The best record in the country averages 95.2%; 4 of 100 seasons had an unbeaten champion.
- Champions by seed: No. 1 58%, No. 2 17%, No. 3 9%, No. 4 7%, No. 5 2%, No. 6 2%, No. 7 2%, No. 8 1%, No. 9 1%, No. 10 1%, No. 11 0%, No. 12 0%.
- Final Four places by seed: No. 1 39%, No. 2 19%, No. 3 13%, No. 4 9%, No. 5 6%, No. 6 4%, No. 7 3%, No. 8 2%, No. 9 2%, No. 10 2%, No. 11 1%, No. 12 1%, No. 13 0%, No. 14 0%, No. 16 0%.

## Sources

Most of these sites are blocked from the machine this was built on. “Search index only” means the number came from a web search’s copy of the page and was not checked on the page itself. “Derived” means arithmetic on the sourced numbers.

1. [Sports-Reference, NCAA Seasons – Game Averages, men’s 2024-25 row (364 teams, 33.1 games each)](https://www.sports-reference.com/cbb/seasons/game-averages.html) — search index only
2. [Stats By Will, The Story of the 2025 Field (2024-25 average offensive rebound rate, March 2025)](https://statsbywill.substack.com/p/the-story-of-the-2025-field-as-told) — search index only
3. [TeamRankings, Points from 2 Pointers (every team, 2024-25)](https://www.teamrankings.com/ncaa-basketball/stat/points-from-2-pointers?date=2025-04-08) — read directly
4. [TeamRankings, Points from 3 Pointers (every team, 2024-25)](https://www.teamrankings.com/ncaa-basketball/stat/points-from-3-pointers?date=2025-04-08) — read directly
5. [Ken Pomeroy, Is home court advantage stronger than ever? (conference games; home margin 2.78 in the season discussed)](https://kenpom.substack.com/p/is-home-court-advantage-stronger) — search index only
6. [Versus Sports Simulator, Which Sport Has the Biggest Home-Field Advantage? (2025-26: 67.8% of all games, 58.5% in conference)](https://www.versussportssimulator.com/articles/which-sport-has-the-biggest-home-field-advantage) — search index only
7. [NCAA.com, Bonus basketball, 13 January 2026 (136 overtime games, one in every 24.5)](https://www.ncaa.com/news/basketball-men/article/2026-01-13/bonus-basketball-deep-dive-craziest-overtimes-mens-hoops-season) — search index only
8. [FiveThirtyEight, citing ESPN Stats & Info (roughly 6% of games since 1993 went to overtime)](https://fivethirtyeight.com/features/college-basketballs-problem-isnt-endless-nail-biters-its-long-blowouts) — search index only
9. [All My Sports Teams Suck, Margin of Victory in College Football vs College Basketball, 2018 (median 11; about one game in six within 3)](https://www.allmysportsteamssuck.com/2018/02/20/a-look-at-margin-of-victory-in-college-football-vs-college-basketball/) — search index only
10. [TeamRankings, Average Scoring Margin (every team; 2023-24, 2024-25 and 2025-26)](https://www.teamrankings.com/ncaa-basketball/stat/average-scoring-margin) — read directly
11. [TeamRankings team stat tables, 2024-25 (points, possessions, three-point rate, shooting, free throw, offensive rebounding and turnover percentages, assists, fouls); spreads worked out from all 364 teams](https://www.teamrankings.com/ncaa-basketball/stat/possessions-per-game?date=2025-04-08) — read directly
12. [Wikipedia, NCAA Division I men’s basketball tournament, Seed pairing results (1985–2026, 164 games per first-round pairing)](https://en.wikipedia.org/wiki/NCAA_Division_I_men%27s_basketball_tournament#Seed_pairing_results) — read directly
13. [Bracket Research, Seed History by Round (1985–2025; the Elite 8 covers 39 of the 40 tournaments). Its second-round counts disagree slightly with source “Seed pairing results”, so only later rounds are used](https://bracketresearch.com/seed-history-by-round/) — read directly
14. [Bracket Research, Seeds of NCAA Tournament Champions (40 champions, 1985–2025)](https://bracketresearch.com/seeds-of-ncaa-tournament-champions/) — read directly
15. [Basketball Insiders, Final Four 2025 (Duke’s KenPom margin of +39.6, called the highest since 2002)](https://www.basketballinsiders.org/news/final-four-2025-duke-vs-houston-will-be-highest-combined-kenpom-ranking-ever-for-a-march-madness-game/) — search index only
16. [Wikipedia, 2012–13 Grambling State Tigers (KenPom margin of -46.10, the worst tracked)](https://en.wikipedia.org/wiki/2012%E2%80%9313_Grambling_State_Tigers_men%27s_basketball_team) — search index only
