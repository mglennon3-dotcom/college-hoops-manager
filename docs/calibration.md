# Calibration report

Written by `npm run calibrate -- --seasons 100 --seed calibration`. Each season uses a newly generated league of 360 teams: 100 seasons, 597,411 games. The engine was tuned against these same numbers, so a pass shows a good fit, not an independent prediction.

**3 of 51 checks miss:** Games decided by 3 or fewer; Worst season scoring margin; No. 1 seed in the second round.

### Pace and scoring

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Possessions per team [1][2]<br><small>derived; FGA − ORB + TOV + 0.475 × FTA, overtime included</small> | 68.9 | 68.9 | ±1.5 | ok |
| Points per team [1] | 73.9 | 73.6 | ±1.5 | ok |
| Points per possession [1][2]<br><small>derived</small> | 1.073 | 1.069 | ±0.02 | ok |
| Points from two-pointers [3] | 36.0 | 36.8 | ±1 | ok |
| Points from three-pointers [4] | 22.9 | 23.5 | ±1 | ok |

### Shooting

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Field goal % [1] | 44.6% | 44.9% | ±1.0 pts | ok |
| Two-point % [1]<br><small>derived</small> | 51.4% | 51.6% | ±1.2 pts | ok |
| Three-point % [1] | 34.1% | 34.4% | ±1.0 pts | ok |
| Free throw % [1] | 72.0% | 71.6% | ±1.0 pts | ok |
| Share of shots that are threes [1]<br><small>derived</small> | 39.1% | 38.9% | ±1.5 pts | ok |

### Possession battle

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Turnovers per possession [1][2]<br><small>derived</small> | 17.1% | 16.9% | ±0.8 pts | ok |
| Offensive rebound % [2] | 29.8% | 29.4% | ±1.0 pts | ok |
| Free throw attempts per shot [1]<br><small>derived</small> | 32.8% | 31.8% | ±2.0 pts | ok |

### Per team, per game

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Rebounds [1] | 35.3 | 35.2 | ±1.2 | ok |
| Assists [1] | 13.7 | 13.6 | ±0.5 | ok |
| Steals [1] | 6.8 | 6.7 | ±0.3 | ok |
| Blocks [1] | 3.4 | 3.4 | ±0.3 | ok |
| Personal fouls [1] | 16.8 | 17.1 | ±0.6 | ok |

### Venue and closeness

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Home margin, conference games [5] | 2.78 | 2.95 | ±0.5 | ok |
| Home win %, conference games [6]<br><small>KenPom puts the last decade near 60%</small> | 58.5% | 59.0% | ±2.0 pts | ok |
| Home win %, all non-neutral games [6]<br><small>depends on the schedule as much as the engine</small> | 67.8% | 66.1% | ±2.5 pts | ok |
| Games reaching overtime [7][8]<br><small>midpoint of 4.1% (2025-26 to mid-January) and about 6% (long run)</small> | 5.0% | 4.3% | ±1.0 pts | ok |
| Games decided by 3 or fewer [9]<br><small>weak source: one blog, 2018</small> | 16.7% | 13.5% | ±2.5 pts | **MISS** |
| Median winning margin [9]<br><small>weak source: one blog, 2018</small> | 11 | 11 | ±1 | ok |

### Differences between teams

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Spread in season scoring margin [10]<br><small>standard deviation across all teams, average of three seasons</small> | 6.54 | 6.74 | ±0.5 | ok |
| Best season scoring margin [10]<br><small>average of three seasons; highest was +20.5</small> | 18.9 | 19.9 | ±3 | ok |
| Worst season scoring margin [10]<br><small>average of three seasons; lowest was −29.8</small> | −24.2 | −20.1 | ±4 | **MISS** |
| Points from twos, spread [3] | 3.74 | 3.72 | ±0.748 | ok |
| Points from threes, spread [4] | 4.04 | 4.54 | ±0.808 | ok |
| Points, spread [11] | 5.21 | 5.29 | ±1.042 | ok |
| Possessions, spread [11] | 2.51 | 2.53 | ±0.502 | ok |
| Share of shots that are threes, spread [11] | 5.4% | 5.6% | ±1.1 pts | ok |
| Field goal %, spread [11] | 2.4% | 2.1% | ±0.5 pts | ok |
| Three-point %, spread [11] | 2.4% | 2.7% | ±0.5 pts | ok |
| Free throw %, spread [11] | 3.8% | 3.6% | ±0.8 pts | ok |
| Offensive rebound %, spread [11] | 4.5% | 3.9% | ±0.9 pts | ok |
| Turnovers per possession, spread [11] | 1.9% | 1.6% | ±0.4 pts | ok |
| Assists, spread [11] | 1.87 | 1.55 | ±0.374 | ok |
| Personal fouls, spread [11] | 1.60 | 1.59 | ±0.32 | ok |

### First round of the tournament

The allowed range is the 95% interval around the real record, which covers only 164 games per pairing. To steady the simulated side, each season’s bracket is selected and played 10 times.

| Pairing [12] | Real upsets | Simulated upsets | Allowed | |
|---|---:|---:|---:|---|
| 16 over 1 | 1.2% (2 of 164) | 2.6% (105 of 4000) | 0%–4% | ok |
| 15 over 2 | 6.7% (11 of 164) | 7.4% (297 of 4000) | 4%–12% | ok |
| 14 over 3 | 14.0% (23 of 164) | 13.3% (533 of 4000) | 10%–20% | ok |
| 13 over 4 | 20.1% (33 of 164) | 21.6% (862 of 4000) | 15%–27% | ok |
| 12 over 5 | 35.4% (58 of 164) | 29.5% (1179 of 4000) | 28%–43% | ok |
| 11 over 6 | 39.0% (64 of 164) | 38.7% (1548 of 4000) | 32%–47% | ok |
| 10 over 7 | 38.4% (63 of 164) | 43.3% (1733 of 4000) | 31%–46% | ok |
| 9 over 8 | 53.0% (87 of 164) | 48.6% (1946 of 4000) | 45%–61% | ok |

### Second round

| Seed [12] | Real win % | Simulated win % | Allowed | |
|---|---:|---:|---:|---|
| No. 1 | 85.8% (139–23) | 76.6% (2985–910) | 80%–90% | **MISS** |
| No. 2 | 69.3% (106–47) | 67.5% (2499–1204) | 62%–76% | ok |
| No. 3 | 61.0% (86–55) | 62.3% (2160–1307) | 53%–69% | ok |
| No. 4 | 61.1% (80–51) | 57.8% (1813–1325) | 53%–69% | ok |

### Spread between teams

Opponent-adjusted points per 100 possessions against an average team. I found only record values for this measure, so it has no pass mark; the checks under “Differences between teams” use scoring margin instead.

| | Real | Simulated, average season | Simulated, most extreme season |
|---|---|---:|---:|
| Best team | +39.6, among the highest ever [13] | +33.8 | +43 |
| Worst team | −46.1, the lowest ever [14] | −32.0 | −42 |
| Standard deviation | not found | 11.8 | |

### Simulated only

No sourced comparison, listed so odd results are easy to spot.

- Starters average 29.4 minutes; 7.2 players a side play at least 10.
- 0.46 players foul out per game.
- 18.4% of games are decided by 20 or more.
- The national scoring leader averages 28.2 points; someone scores 30 or more 495 times a season.
- The best record in the country averages 94.5%; 3 of 100 seasons had an unbeaten champion.
- Champions by seed: No. 1 51%, No. 2 19%, No. 3 10%, No. 4 7%, No. 5 5%, No. 6 2%, No. 7 3%, No. 8 1%, No. 9 1%, No. 10 1%, No. 11 1%, No. 12 0%.
- Final Four places by seed: No. 1 36%, No. 2 19%, No. 3 13%, No. 4 9%, No. 5 6%, No. 6 4%, No. 7 4%, No. 8 2%, No. 9 2%, No. 10 2%, No. 11 2%, No. 12 0%, No. 13 0%, No. 14 0%, No. 15 0%.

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
13. [Basketball Insiders, Final Four 2025 (Duke’s KenPom margin of +39.6, called the highest since 2002)](https://www.basketballinsiders.org/news/final-four-2025-duke-vs-houston-will-be-highest-combined-kenpom-ranking-ever-for-a-march-madness-game/) — search index only
14. [Wikipedia, 2012–13 Grambling State Tigers (KenPom margin of -46.10, the worst tracked)](https://en.wikipedia.org/wiki/2012%E2%80%9313_Grambling_State_Tigers_men%27s_basketball_team) — search index only
