# Calibration report

Written by `npm run calibrate -- --seasons 100 --seed calibration`. Each season uses a newly generated league of 360 teams: 100 seasons, 597,409 games. The engine was tuned against these same numbers, so a pass shows a good fit, not an independent prediction.

**2 of 34 checks miss:** Games decided by 3 or fewer; No. 1 seed in the second round.

### Pace and scoring

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Possessions per team [1][2]<br><small>derived; FGA − ORB + TOV + 0.475 × FTA, overtime included</small> | 68.9 | 68.8 | ±1.5 | ok |
| Points per team [1] | 73.9 | 73.6 | ±1.5 | ok |
| Points per possession [1][2]<br><small>derived</small> | 1.073 | 1.070 | ±0.02 | ok |

### Shooting

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Field goal % [1] | 44.6% | 44.8% | ±1.0 pts | ok |
| Two-point % [1]<br><small>derived</small> | 51.4% | 51.7% | ±1.2 pts | ok |
| Three-point % [1] | 34.1% | 34.2% | ±1.0 pts | ok |
| Free throw % [1] | 72.0% | 71.7% | ±1.0 pts | ok |
| Share of shots that are threes [1]<br><small>derived</small> | 39.1% | 39.5% | ±1.5 pts | ok |

### Possession battle

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Turnovers per possession [1][2]<br><small>derived</small> | 17.1% | 16.8% | ±0.8 pts | ok |
| Offensive rebound % [2] | 29.8% | 29.7% | ±1.0 pts | ok |
| Free throw attempts per shot [1]<br><small>derived</small> | 32.8% | 31.2% | ±2.0 pts | ok |

### Per team, per game

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Rebounds [1] | 35.3 | 35.4 | ±1.2 | ok |
| Assists [1] | 13.7 | 13.8 | ±0.5 | ok |
| Steals [1] | 6.8 | 6.7 | ±0.3 | ok |
| Blocks [1] | 3.4 | 3.4 | ±0.3 | ok |
| Personal fouls [1] | 16.8 | 17.1 | ±0.6 | ok |

### Venue and closeness

| | Real | Simulated | Allowed | |
|---|---:|---:|---:|---|
| Home margin, conference games [3] | 2.78 | 2.97 | ±0.5 | ok |
| Home win %, conference games [4]<br><small>KenPom puts the last decade near 60%</small> | 58.5% | 59.1% | ±2.0 pts | ok |
| Home win %, all non-neutral games [4]<br><small>depends on the schedule as much as the engine</small> | 67.8% | 66.9% | ±2.5 pts | ok |
| Games reaching overtime [5][6]<br><small>midpoint of 4.1% (2025-26 to mid-January) and about 6% (long run)</small> | 5.0% | 4.2% | ±1.0 pts | ok |
| Games decided by 3 or fewer [7]<br><small>weak source: one blog, 2018</small> | 16.7% | 13.4% | ±2.5 pts | **MISS** |
| Median winning margin [7]<br><small>weak source: one blog, 2018</small> | 11 | 11 | ±1 | ok |

### First round of the tournament

The allowed range is the 95% interval around the real record, which covers only 164 games per pairing. To steady the simulated side, each season’s bracket is selected and played 10 times.

| Pairing [8] | Real upsets | Simulated upsets | Allowed | |
|---|---:|---:|---:|---|
| 16 over 1 | 1.2% (2 of 164) | 2.4% (94 of 4000) | 0%–4% | ok |
| 15 over 2 | 6.7% (11 of 164) | 6.9% (276 of 4000) | 4%–12% | ok |
| 14 over 3 | 14.0% (23 of 164) | 13.0% (521 of 4000) | 10%–20% | ok |
| 13 over 4 | 20.1% (33 of 164) | 21.1% (845 of 4000) | 15%–27% | ok |
| 12 over 5 | 35.4% (58 of 164) | 30.9% (1237 of 4000) | 28%–43% | ok |
| 11 over 6 | 39.0% (64 of 164) | 38.8% (1551 of 4000) | 32%–47% | ok |
| 10 over 7 | 38.4% (63 of 164) | 43.4% (1734 of 4000) | 31%–46% | ok |
| 9 over 8 | 53.0% (87 of 164) | 48.9% (1954 of 4000) | 45%–61% | ok |

### Second round

| Seed [8] | Real win % | Simulated win % | Allowed | |
|---|---:|---:|---:|---|
| No. 1 | 85.8% (139–23) | 75.7% (2957–949) | 80%–90% | **MISS** |
| No. 2 | 69.3% (106–47) | 68.0% (2531–1193) | 62%–76% | ok |
| No. 3 | 61.0% (86–55) | 63.4% (2206–1273) | 53%–69% | ok |
| No. 4 | 61.1% (80–51) | 57.0% (1798–1357) | 53%–69% | ok |

### Spread between teams

Opponent-adjusted points per 100 possessions against an average team. I found only record values, not a typical season’s best and worst, so these have no pass mark.

| | Real | Simulated, average season | Simulated, most extreme season |
|---|---|---:|---:|
| Best team | +39.6, among the highest ever [9] | +34.8 | +46 |
| Worst team | −46.1, the lowest ever [10] | −31.1 | −40 |
| Standard deviation | not found | 12.1 | |

### Simulated only

No sourced comparison, listed so odd results are easy to spot.

- Starters average 29.3 minutes; 7.2 players a side play at least 10.
- 0.45 players foul out per game.
- 18.9% of games are decided by 20 or more.
- The national scoring leader averages 27.0 points; someone scores 30 or more 501 times a season.
- The best record in the country averages 94.5%; 3 of 100 seasons had an unbeaten champion.
- Champions by seed: No. 1 51%, No. 2 19%, No. 3 12%, No. 4 6%, No. 5 4%, No. 6 3%, No. 7 2%, No. 8 2%, No. 9 1%, No. 10 1%, No. 11 0%, No. 12 0%, No. 13 0%.
- Final Four places by seed: No. 1 36%, No. 2 20%, No. 3 13%, No. 4 9%, No. 5 6%, No. 6 5%, No. 7 4%, No. 8 2%, No. 9 2%, No. 10 2%, No. 11 1%, No. 12 1%, No. 13 0%, No. 14 0%.

## Sources

Most of these sites are blocked from the machine this was built on. “Search index only” means the number came from a web search’s copy of the page and was not checked on the page itself. “Derived” means arithmetic on the sourced numbers.

1. [Sports-Reference, NCAA Seasons – Game Averages, men’s 2024-25 row (364 teams, 33.1 games each)](https://www.sports-reference.com/cbb/seasons/game-averages.html) — search index only
2. [Stats By Will, The Story of the 2025 Field (2024-25 average offensive rebound rate, March 2025)](https://statsbywill.substack.com/p/the-story-of-the-2025-field-as-told) — search index only
3. [Ken Pomeroy, Is home court advantage stronger than ever? (conference games; home margin 2.78 in the season discussed)](https://kenpom.substack.com/p/is-home-court-advantage-stronger) — search index only
4. [Versus Sports Simulator, Which Sport Has the Biggest Home-Field Advantage? (2025-26: 67.8% of all games, 58.5% in conference)](https://www.versussportssimulator.com/articles/which-sport-has-the-biggest-home-field-advantage) — search index only
5. [NCAA.com, Bonus basketball, 13 January 2026 (136 overtime games, one in every 24.5)](https://www.ncaa.com/news/basketball-men/article/2026-01-13/bonus-basketball-deep-dive-craziest-overtimes-mens-hoops-season) — search index only
6. [FiveThirtyEight, citing ESPN Stats & Info (roughly 6% of games since 1993 went to overtime)](https://fivethirtyeight.com/features/college-basketballs-problem-isnt-endless-nail-biters-its-long-blowouts) — search index only
7. [All My Sports Teams Suck, Margin of Victory in College Football vs College Basketball, 2018 (median 11; about one game in six within 3)](https://www.allmysportsteamssuck.com/2018/02/20/a-look-at-margin-of-victory-in-college-football-vs-college-basketball/) — search index only
8. [Wikipedia, NCAA Division I men’s basketball tournament, Seed pairing results (1985–2026, 164 games per first-round pairing)](https://en.wikipedia.org/wiki/NCAA_Division_I_men%27s_basketball_tournament#Seed_pairing_results) — read directly
9. [Basketball Insiders, Final Four 2025 (Duke’s KenPom margin of +39.6, called the highest since 2002)](https://www.basketballinsiders.org/news/final-four-2025-duke-vs-houston-will-be-highest-combined-kenpom-ranking-ever-for-a-march-madness-game/) — search index only
10. [Wikipedia, 2012–13 Grambling State Tigers (KenPom margin of -46.10, the worst tracked)](https://en.wikipedia.org/wiki/2012%E2%80%9313_Grambling_State_Tigers_men%27s_basketball_team) — search index only
