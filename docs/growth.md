# Player growth

Written by `node tools/years.js`. 4 leagues, 12 full seasons each. There is no real-world source for the growth numbers yet; they are my estimates, checked for staying steady.

## Do rosters hold steady?

| Season | Average overall | Top 1% | Best player | Average team | Spread of teams | Best team | Spread of scoring margin | Points | Freshmen | Sophomores | Juniors | Seniors |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 45.7 | 62.0 | 68.5 | 51.0 | 3.67 | 60.6 | 6.91 | 73.9 | 39.4 | 44.6 | 48.2 | 50.4 |
| 2 | 45.4 | 63.8 | 70.3 | 50.8 | 3.69 | 60.3 | 7.63 | 74.1 | 40.9 | 42.7 | 47.8 | 50.2 |
| 3 | 45.3 | 65.0 | 71.5 | 50.7 | 3.63 | 60.5 | 7.83 | 74.5 | 41.1 | 44.4 | 46.0 | 49.9 |
| 4 | 45.5 | 64.8 | 71.8 | 50.7 | 3.49 | 60.1 | 7.52 | 74.3 | 41.0 | 44.5 | 47.9 | 48.4 |
| 5 | 45.9 | 64.5 | 71.0 | 51.1 | 3.14 | 60.2 | 7.48 | 74.5 | 41.2 | 44.3 | 48.0 | 50.2 |
| 6 | 46.0 | 64.5 | 70.3 | 51.1 | 3.13 | 59.2 | 7.48 | 74.7 | 41.2 | 44.6 | 47.8 | 50.3 |
| 7 | 45.9 | 64.5 | 70.5 | 51.1 | 3.16 | 60.1 | 7.55 | 74.6 | 41.0 | 44.6 | 48.0 | 50.2 |
| 8 | 46.0 | 64.8 | 72.0 | 51.2 | 3.21 | 60.3 | 7.73 | 74.6 | 41.2 | 44.5 | 48.1 | 50.3 |
| 9 | 46.0 | 64.8 | 73.5 | 51.2 | 3.10 | 60.2 | 7.50 | 74.4 | 41.1 | 44.5 | 47.9 | 50.5 |
| 10 | 46.0 | 64.8 | 71.8 | 51.1 | 3.12 | 60.7 | 7.57 | 74.5 | 41.0 | 44.5 | 48.0 | 50.3 |
| 11 | 46.0 | 64.8 | 71.8 | 51.1 | 3.23 | 60.5 | 7.62 | 74.6 | 41.1 | 44.4 | 48.0 | 50.4 |
| 12 | 45.9 | 64.5 | 71.3 | 51.1 | 3.22 | 60.3 | 7.78 | 74.5 | 41.0 | 44.6 | 47.8 | 50.4 |

Real teams’ season scoring margins have a spread of about 6.5 (see calibration.md, which checks a new league’s first season). In the last season here it’s 7.8, so after several years ours are somewhat further apart than real teams.

A class has about 1170 players.

## Do programs rise and fall?

Over 12 seasons a program’s reputation moves 2.9 points on average, and 6 of 360 move 10 or more. Of the 25 best-known programs at the start, 18 are still in the top 25. The spread goes from 8.8 to 9.0.

## How stars turn out

For players followed from their first year to their last. "Very good" is 61 or better as a senior, the top tenth.

| Stars | Players | Overall as a freshman | As a senior | Very good | Bust (below the average senior) |
|---:|---:|---:|---:|---:|---:|
| 5 | 800 | 48.3 | 61.1 | 58.1% | 2.9% |
| 4 | 2400 | 46.0 | 58.6 | 41.5% | 9.3% |
| 3 | 12800 | 42.6 | 54.1 | 17.4% | 28.9% |
| 2 | 12801 | 39.1 | 49.0 | 3.9% | 58.6% |
| 1 | 8633 | 35.4 | 43.4 | 0.4% | 85.6% |

64.5% of the very good seniors came in with two or three stars.

## When they improve

Average change in overall each summer. In 16% of summers a player doesn’t change, and in 17% he gets worse. Another 1.0 a year comes during the season on average.

| Pace | Share | After year 1 | After year 2 | After year 3 |
|---|---:|---:|---:|---:|
| Quick | 25% | +4.1 | +2.3 | +1.1 |
| Normal | 50% | +2.6 | +2.6 | +2.2 |
| Late | 25% | +0.7 | +2.0 | +4.1 |
