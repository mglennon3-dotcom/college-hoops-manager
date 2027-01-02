# Calibration report

Written by `node tools/calibrate.js --seasons 100 --seed calibration`. Each season uses a newly generated league of 360 teams: 100 seasons, 600,367 games. The engine was tuned against these same numbers, so a pass shows a good fit, not an independent prediction.

**4 of 76 checks miss:** Points from two-pointers; Worst season scoring margin; Points from threes, spread; No. 5 or lower seeds in the Elite 8.

### Pace and scoring

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Possessions per team [1][2]<br><small>derived; FGA − ORB + TOV + 0.475 × FTA, overtime included</small> | 68.9 | 69.4 | ±1.5 | ok |
| Points per team [1] | 73.9 | 74.0 | ±1.5 | ok |
| Points per possession [1][2]<br><small>derived</small> | 1.073 | 1.067 | ±0.02 | ok |
| Points from two-pointers [3] | 36.0 | 37.0 | ±1 | **MISS** |
| Points from three-pointers [4] | 22.9 | 23.6 | ±1 | ok |

### Shooting

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Field goal % [1] | 44.6% | 44.9% | ±1.0 pts | ok |
| Two-point % [1]<br><small>derived</small> | 51.4% | 51.5% | ±1.2 pts | ok |
| Three-point % [1] | 34.1% | 34.4% | ±1.0 pts | ok |
| Free throw % [1] | 72.0% | 71.5% | ±1.0 pts | ok |
| Share of shots that are threes [1]<br><small>derived</small> | 39.1% | 38.9% | ±1.5 pts | ok |

### Possession battle

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Turnovers per possession [1][2]<br><small>derived</small> | 17.1% | 16.9% | ±0.8 pts | ok |
| Offensive rebound % [2] | 29.8% | 29.1% | ±1.0 pts | ok |
| Free throw attempts per shot [1]<br><small>derived</small> | 32.8% | 32.2% | ±2.0 pts | ok |

### Per team, per game

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Rebounds [1] | 35.3 | 35.4 | ±1.2 | ok |
| Assists [1] | 13.7 | 13.6 | ±0.5 | ok |
| Steals [1] | 6.8 | 6.7 | ±0.3 | ok |
| Blocks [1] | 3.4 | 3.4 | ±0.3 | ok |
| Personal fouls [1] | 16.8 | 17.3 | ±0.6 | ok |

### Venue and closeness

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Home margin, conference games [5] | 2.78 | 2.65 | ±0.5 | ok |
| Home win %, conference games [6]<br><small>KenPom puts the last decade near 60%</small> | 58.5% | 58.5% | ±2.0 pts | ok |
| Home win %, all non-neutral games [6]<br><small>depends on the schedule as much as the engine</small> | 67.8% | 65.7% | ±2.5 pts | ok |
| Games reaching overtime [7][8]<br><small>midpoint of 4.1% (2025-26 to mid-January) and about 6% (long run)</small> | 5.0% | 4.6% | ±1.0 pts | ok |
| Games decided by 3 or fewer [9]<br><small>weak source: one blog, 2018</small> | 16.7% | 14.7% | ±2.5 pts | ok |
| Median winning margin [9]<br><small>weak source: one blog, 2018</small> | 11 | 10 | ±1 | ok |

### Crowds

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Average home crowd [10] | 4231 | 4337 | ±400 | ok |
| Middle school’s average crowd [10] | 2092 | 2215 | ±300 | ok |
| Average crowd at the edge of the top tenth [10] | 10379 | 9826 | ±1500 | ok |
| Seats filled, five strongest conferences [11] | 76.8% | 80.7% | ±5.0 pts | ok |
| Seats filled, everyone else [11] | 45.6% | 46.6% | ±5.0 pts | ok |

### Differences between teams

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Spread in season scoring margin [12]<br><small>standard deviation across all teams, average of three seasons</small> | 6.54 | 6.59 | ±0.5 | ok |
| Top scorer in the country, points a game [13]<br><small>average of 2009-10 to 2025-26; the range is how far single years went, 23.1 to 30.1</small> | 26.5 | 24.6 | ±3.5 | ok |
| Best season scoring margin [12]<br><small>average of three seasons; highest was +20.5</small> | 18.9 | 21.0 | ±3 | ok |
| Worst season scoring margin [12]<br><small>average of three seasons; lowest was −29.8</small> | −24.2 | −20.1 | ±4 | **MISS** |
| Points from twos, spread [3] | 3.74 | 3.92 | ±0.748 | ok |
| Points from threes, spread [4] | 4.04 | 4.87 | ±0.808 | **MISS** |
| Points, spread [14] | 5.21 | 5.65 | ±1.042 | ok |
| Possessions, spread [14] | 2.51 | 2.78 | ±0.502 | ok |
| Share of shots that are threes, spread [14] | 5.4% | 5.7% | ±1.1 pts | ok |
| Field goal %, spread [14] | 2.4% | 2.1% | ±0.5 pts | ok |
| Three-point %, spread [14] | 2.4% | 2.9% | ±0.5 pts | ok |
| Free throw %, spread [14] | 3.8% | 3.5% | ±0.8 pts | ok |
| Offensive rebound %, spread [14] | 4.5% | 4.8% | ±0.9 pts | ok |
| Turnovers per possession, spread [14] | 1.9% | 1.8% | ±0.4 pts | ok |
| Assists, spread [14] | 1.87 | 1.62 | ±0.374 | ok |
| Personal fouls, spread [14] | 1.60 | 1.79 | ±0.32 | ok |

### First round of the tournament

The allowed range is the 95% interval around the real record, which covers only 164 games per pairing. To steady the simulated side, each season’s bracket is selected and played 10 times.

| Pairing [15] | Real upsets | Simulated upsets | Allowed | |
|---|---:|---:|---:|---|
| 16 over 1 | 1.2% (2 of 164) | 2.1% (85 of 4000) | 0%–4% | ok |
| 15 over 2 | 6.7% (11 of 164) | 7.1% (284 of 4000) | 4%–12% | ok |
| 14 over 3 | 14.0% (23 of 164) | 12.6% (505 of 4000) | 10%–20% | ok |
| 13 over 4 | 20.1% (33 of 164) | 20.2% (807 of 4000) | 15%–27% | ok |
| 12 over 5 | 35.4% (58 of 164) | 30.4% (1215 of 4000) | 28%–43% | ok |
| 11 over 6 | 39.0% (64 of 164) | 39.1% (1563 of 4000) | 32%–47% | ok |
| 10 over 7 | 38.4% (63 of 164) | 44.0% (1761 of 4000) | 31%–46% | ok |
| 9 over 8 | 53.0% (87 of 164) | 47.7% (1907 of 4000) | 45%–61% | ok |

### Second round

| Seed [15] | Real win % | Simulated win % | Allowed | |
|---|---:|---:|---:|---|
| No. 1 | 85.8% (139–23) | 80.2% (3139–776) | 80%–90% | ok |
| No. 2 | 69.3% (106–47) | 68.9% (2560–1156) | 62%–76% | ok |
| No. 3 | 61.0% (86–55) | 61.8% (2161–1334) | 53%–69% | ok |
| No. 4 | 61.1% (80–51) | 58.0% (1851–1342) | 53%–69% | ok |

### Who gets to the later rounds

Share of the places in each round held by each group of seeds.

| Round and seeds [16] | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Sweet 16, No. 1 | 21% | 20% | 18%–24% | ok |
| Sweet 16, No. 2 | 16% | 16% | 13%–19% | ok |
| Sweet 16, No. 3–4 | 25% | 25% | 22%–29% | ok |
| Sweet 16, No. 5 or lower | 38% | 39% | 34%–42% | ok |
| Elite 8, No. 1 | 33% | 29% | 28%–39% | ok |
| Elite 8, No. 2 | 23% | 20% | 18%–28% | ok |
| Elite 8, No. 3–4 | 21% | 22% | 17%–26% | ok |
| Elite 8, No. 5 or lower | 23% | 29% | 19%–28% | **MISS** |
| Final Four, No. 1 | 41% | 41% | 34%–49% | ok |
| Final Four, No. 2 | 20% | 19% | 14%–26% | ok |
| Final Four, No. 3–4 | 20% | 20% | 15%–27% | ok |
| Final Four, No. 5 or lower | 20% | 21% | 14%–26% | ok |
| Title game, No. 1 | 51% | 48% | 40%–62% | ok |
| Title game, No. 2 | 16% | 19% | 10%–26% | ok |
| Title game, No. 3–4 | 19% | 18% | 12%–29% | ok |
| Title game, No. 5 or lower | 14% | 15% | 8%–23% | ok |

### Champions

| Champion [17] | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| No. 1 seed | 65% (26 of 40) | 57% | 50%–78% | ok |
| No. 2 or 3 seed | 23% (9 of 40) | 28% | 12%–38% | ok |
| No. 4 seed or lower | 13% (5 of 40) | 15% | 5%–26% | ok |

### Spread between teams

Opponent-adjusted points per 100 possessions against an average team. I found only record values for this measure, so it has no pass mark; the checks under “Differences between teams” use scoring margin instead.

| | Real | Simulated, average season | Simulated, most extreme season |
|---|---|---:|---:|
| Best team | +39.6, among the highest ever [18] | +36.5 | +54 |
| Worst team | −46.1, the lowest ever [19] | −32.7 | −51 |
| Standard deviation | not found | 11.7 | |

### Simulated only

No sourced comparison, listed so odd results are easy to spot.

- Starters average 29.6 minutes; 7.2 players a side play at least 10.
- 0.49 players foul out per game.
- 15.5% of games are decided by 20 or more.
- The national scoring leader averages 24.6 points; someone scores 30 or more 438 times a season.
- The best record in the country averages 95.7%; 8 of 100 seasons had an unbeaten champion.
- Champions by seed: No. 1 57%, No. 2 18%, No. 3 10%, No. 4 5%, No. 5 4%, No. 6 2%, No. 7 1%, No. 8 1%, No. 9 1%, No. 10 1%, No. 11 0%, No. 12 0%.
- Final Four places by seed: No. 1 41%, No. 2 19%, No. 3 12%, No. 4 8%, No. 5 6%, No. 6 4%, No. 7 3%, No. 8 2%, No. 9 1%, No. 10 2%, No. 11 1%, No. 12 1%, No. 13 0%, No. 14 0%.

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
10. [NCAA, Men’s Basketball Attendance Records through 2025-26 (361 teams, 5,523 home games; median and top tenth worked out from the 353 team averages that could be read)](https://s3.amazonaws.com/fs.ncaa.org/Docs/stats/m_basketball_RB/Attend.pdf) — undefined
11. [AthleticDirectorU, Influencing factors of men’s basketball attendance (76.8% of seats filled in power conferences, 45.6% elsewhere)](https://athleticdirectoru.com/articles/influencing-factors-mbb-attendance/) — search index only
12. [TeamRankings, Average Scoring Margin (every team; 2023-24, 2024-25 and 2025-26)](https://www.teamrankings.com/ncaa-basketball/stat/average-scoring-margin) — read directly
13. [Wikipedia, List of NCAA Division I men’s basketball season scoring leaders (2009-10 to 2025-26)](https://en.wikipedia.org/wiki/List_of_NCAA_Division_I_men%27s_basketball_season_scoring_leaders) — read through a summary of the page
14. [TeamRankings team stat tables, 2024-25 (points, possessions, three-point rate, shooting, free throw, offensive rebounding and turnover percentages, assists, fouls); spreads worked out from all 364 teams](https://www.teamrankings.com/ncaa-basketball/stat/possessions-per-game?date=2025-04-08) — read directly
15. [Wikipedia, NCAA Division I men’s basketball tournament, Seed pairing results (1985–2026, 164 games per first-round pairing)](https://en.wikipedia.org/wiki/NCAA_Division_I_men%27s_basketball_tournament#Seed_pairing_results) — read directly
16. [Bracket Research, Seed History by Round (1985–2025; the Elite 8 covers 39 of the 40 tournaments). Its second-round counts disagree slightly with source “Seed pairing results”, so only later rounds are used](https://bracketresearch.com/seed-history-by-round/) — read directly
17. [Bracket Research, Seeds of NCAA Tournament Champions (40 champions, 1985–2025)](https://bracketresearch.com/seeds-of-ncaa-tournament-champions/) — read directly
18. [Basketball Insiders, Final Four 2025 (Duke’s KenPom margin of +39.6, called the highest since 2002)](https://www.basketballinsiders.org/news/final-four-2025-duke-vs-houston-will-be-highest-combined-kenpom-ranking-ever-for-a-march-madness-game/) — search index only
19. [Wikipedia, 2012–13 Grambling State Tigers (KenPom margin of -46.10, the worst tracked)](https://en.wikipedia.org/wiki/2012%E2%80%9313_Grambling_State_Tigers_men%27s_basketball_team) — search index only
