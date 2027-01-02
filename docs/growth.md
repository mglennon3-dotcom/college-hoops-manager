# Player growth

Written by `node tools/years.js`. 4 leagues, 6 full seasons each. There is no real-world source for the growth numbers yet; they are my estimates, checked for staying steady.

## Do rosters hold steady?

| Season | Average overall | Top 1% | Best player | Average team | Spread of teams | Best team | Spread of scoring margin | Points | Freshmen | Sophomores | Juniors | Seniors |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 45.7 | 62.0 | 68.5 | 51.0 | 3.67 | 60.6 | 6.91 | 73.9 | 39.4 | 44.6 | 48.2 | 50.4 |
| 2 | 46.6 | 63.8 | 69.0 | 51.5 | 3.49 | 59.6 | 7.48 | 74.2 | 41.7 | 44.6 | 49.1 | 51.5 |
| 3 | 47.2 | 64.3 | 70.0 | 52.0 | 3.10 | 60.0 | 7.31 | 74.3 | 41.9 | 45.8 | 49.0 | 51.8 |
| 4 | 47.7 | 64.0 | 71.0 | 52.4 | 2.93 | 60.3 | 6.93 | 74.5 | 42.0 | 46.2 | 50.1 | 51.4 |
| 5 | 48.0 | 64.3 | 70.0 | 52.7 | 3.02 | 60.6 | 7.23 | 74.6 | 41.7 | 46.4 | 50.2 | 52.2 |
| 6 | 47.8 | 64.3 | 69.8 | 52.5 | 3.07 | 59.9 | 7.47 | 74.4 | 41.8 | 45.9 | 50.0 | 52.3 |

Real teams’ season scoring margins have a spread of about 6.5 (see calibration.md, which checks a new league’s first season). In the last season here it’s 7.5, so after several years ours are somewhat further apart than real teams.

A class has about 1121 players.

## Who leaves each spring

| | Real | Simulated |
|---|---:|---:|
| Players entering the transfer portal | 35–40% | 35.6% |
| Of those, playing for no other school here | 29% | 27.1% |
| Leaving early for the draft | about 30 | 25 |

The transfer figures are the project owner’s targets for 2025 and 2025-26. The draft one is from 2026: 71 early entries, less those who withdrew, including a few from abroad. 330 players a year have to sit out after a second transfer, and 1121 freshmen arrive.

## Do programs rise and fall?

Over 6 seasons a program’s reputation moves 1.9 points on average, and 1 of 360 move 10 or more. Of the 25 best-known programs at the start, 22 are still in the top 25. The spread goes from 8.8 to 8.9.

## How stars turn out

For players followed from their first year to their last. "Very good" is 62 or better as a senior, the top tenth.

| Stars | Players | Overall as a freshman | As a senior | Very good | Bust (below the average senior) |
|---:|---:|---:|---:|---:|---:|
| 5 | 134 | 48.1 | 60.0 | 40.3% | 8.2% |
| 4 | 514 | 45.4 | 57.9 | 30.4% | 21.2% |
| 3 | 2743 | 43.3 | 54.7 | 13.5% | 41.7% |
| 2 | 2031 | 41.3 | 51.1 | 4.6% | 66.5% |
| 1 | 1198 | 41.2 | 51.3 | 6.2% | 64.0% |

62.0% of the very good seniors came in with two or three stars.

## When they improve

Average change in overall each summer. In 16% of summers a player doesn’t change, and in 17% he gets worse. Another 1.0 a year comes during the season on average.

| Pace | Share | After year 1 | After year 2 | After year 3 |
|---|---:|---:|---:|---:|
| Quick | 26% | +4.3 | +2.4 | +0.9 |
| Normal | 51% | +2.6 | +2.7 | +1.9 |
| Late | 23% | +0.7 | +2.1 | +3.7 |
