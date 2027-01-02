# Player growth

Written by `node tools/years.js`. 4 leagues, 12 full seasons each. There is no real-world source for the growth numbers yet; they are my estimates, checked for staying steady.

## Do rosters hold steady?

| Season | Average overall | Top 1% | Best player | Average team | Spread of teams | Best team | Spread of scoring margin | Top scorer | Points | Freshmen | Sophomores | Juniors | Seniors |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 45.7 | 62.0 | 68.5 | 51.0 | 3.67 | 60.6 | 6.82 | 23.6 | 73.8 | 39.4 | 44.6 | 48.2 | 50.4 |
| 2 | 46.6 | 63.8 | 69.3 | 51.5 | 3.53 | 59.7 | 7.52 | 25.0 | 74.2 | 41.7 | 44.7 | 49.0 | 51.5 |
| 3 | 47.2 | 64.3 | 71.0 | 51.9 | 3.13 | 59.0 | 7.14 | 27.6 | 74.2 | 41.8 | 46.0 | 48.9 | 51.8 |
| 4 | 47.7 | 63.8 | 69.5 | 52.3 | 2.98 | 59.8 | 7.19 | 28.1 | 74.2 | 41.9 | 46.2 | 50.1 | 51.3 |
| 5 | 47.9 | 64.0 | 69.8 | 52.7 | 3.00 | 61.1 | 7.27 | 28.5 | 74.2 | 41.7 | 46.2 | 50.2 | 52.3 |
| 6 | 47.8 | 64.0 | 69.8 | 52.5 | 3.07 | 60.6 | 7.16 | 27.1 | 74.3 | 41.7 | 46.0 | 50.0 | 52.4 |
| 7 | 47.7 | 64.5 | 69.3 | 52.4 | 3.03 | 60.2 | 7.40 | 27.1 | 74.3 | 41.7 | 45.9 | 49.9 | 52.3 |
| 8 | 47.7 | 64.0 | 70.0 | 52.4 | 3.03 | 59.7 | 7.36 | 27.9 | 74.2 | 41.9 | 46.0 | 49.8 | 52.1 |
| 9 | 47.7 | 64.0 | 70.3 | 52.4 | 2.95 | 60.4 | 7.22 | 27.9 | 74.3 | 41.7 | 46.1 | 49.9 | 52.0 |
| 10 | 47.8 | 64.0 | 70.3 | 52.5 | 2.98 | 60.4 | 7.46 | 28.8 | 74.4 | 41.8 | 46.1 | 50.1 | 52.2 |
| 11 | 47.8 | 64.3 | 70.3 | 52.5 | 2.99 | 59.8 | 7.25 | 27.4 | 74.4 | 41.8 | 46.2 | 50.0 | 52.2 |
| 12 | 47.8 | 64.0 | 70.3 | 52.5 | 3.02 | 59.8 | 7.45 | 29.4 | 74.6 | 41.8 | 46.0 | 49.9 | 52.2 |

Real teams’ season scoring margins have a spread of about 6.5 (see calibration.md, which checks a new league’s first season). In the last season here it’s 7.4, so after several years ours are somewhat further apart than real teams.

A class has about 1118 players.

## Who leaves each spring

| | Real | Simulated |
|---|---:|---:|
| Players entering the transfer portal | 35–40% | 33.7% |
| Of those, playing for no other school here | 29% | 26.2% |
| Leaving early for the draft | about 30 | 23 |

The transfer figures are the project owner’s targets for 2025 and 2025-26. The draft one is from 2026: 71 early entries, less those who withdrew, including a few from abroad. 345 players a year have to sit out after a second transfer, and 1118 freshmen arrive.

## Do programs rise and fall?

Over 12 seasons a program’s reputation moves 2.7 points on average, and 3 of 360 move 10 or more. Of the 25 best-known programs at the start, 17 are still in the top 25. The spread goes from 8.8 to 8.6.

## How stars turn out

For players followed from their first year to their last. "Very good" is 62 or better as a senior, the top tenth.

| Stars | Players | Overall as a freshman | As a senior | Very good | Bust (below the average senior) |
|---:|---:|---:|---:|---:|---:|
| 5 | 664 | 47.4 | 59.6 | 39.3% | 13.3% |
| 4 | 2394 | 45.6 | 57.8 | 26.9% | 20.8% |
| 3 | 11866 | 43.2 | 54.5 | 12.6% | 42.4% |
| 2 | 8924 | 41.1 | 51.0 | 4.0% | 67.3% |
| 1 | 4175 | 41.1 | 51.1 | 5.5% | 64.5% |

62.1% of the very good seniors came in with two or three stars.

## When they improve

Average change in overall each summer. In 16% of summers a player doesn’t change, and in 18% he gets worse. Another 1.0 a year comes during the season on average.

| Pace | Share | After year 1 | After year 2 | After year 3 |
|---|---:|---:|---:|---:|
| Quick | 26% | +4.2 | +2.3 | +1.0 |
| Normal | 51% | +2.7 | +2.8 | +1.9 |
| Late | 23% | +0.8 | +2.1 | +3.6 |
