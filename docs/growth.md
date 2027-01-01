# Player growth

Written by `node tools/years.js`. 4 leagues, 9 full seasons each. There is no real-world source for the growth numbers yet; they are my estimates, checked for staying steady.

## Do rosters hold steady?

| Season | Average overall | Top 1% | Best player | Average team | Spread of teams | Best team | Spread of scoring margin | Points | Freshmen | Sophomores | Juniors | Seniors |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 45.7 | 62.0 | 68.5 | 51.0 | 3.67 | 60.6 | 6.91 | 73.9 | 39.4 | 44.6 | 48.2 | 50.4 |
| 2 | 46.3 | 63.3 | 68.5 | 51.2 | 3.80 | 60.8 | 7.84 | 74.1 | 40.7 | 45.0 | 49.4 | 51.4 |
| 3 | 46.9 | 64.3 | 69.8 | 51.7 | 3.46 | 61.5 | 7.77 | 74.2 | 41.1 | 45.5 | 49.2 | 52.0 |
| 4 | 47.5 | 64.0 | 69.3 | 52.2 | 3.22 | 61.2 | 7.53 | 74.3 | 41.1 | 45.7 | 49.8 | 51.6 |
| 5 | 47.7 | 64.0 | 70.0 | 52.5 | 3.15 | 60.8 | 7.52 | 74.5 | 41.0 | 45.7 | 49.8 | 52.0 |
| 6 | 47.3 | 64.0 | 69.5 | 52.1 | 3.31 | 61.4 | 7.80 | 74.2 | 41.0 | 45.4 | 49.8 | 51.9 |
| 7 | 47.0 | 64.0 | 69.0 | 51.7 | 3.31 | 60.7 | 8.10 | 74.2 | 40.9 | 45.6 | 49.5 | 51.9 |
| 8 | 47.2 | 64.0 | 69.5 | 51.9 | 3.31 | 60.4 | 7.92 | 74.2 | 41.0 | 45.5 | 49.8 | 51.7 |
| 9 | 47.4 | 64.0 | 71.3 | 52.2 | 3.21 | 60.6 | 8.14 | 74.2 | 41.0 | 45.6 | 49.7 | 52.0 |

Real teams’ season scoring margins have a spread of about 6.5 (see calibration.md, which checks a new league’s first season). In the last season here it’s 8.1, so after several years ours are somewhat further apart than real teams.

A class has about 1119 players.

## Who leaves each spring

| | Real | Simulated |
|---|---:|---:|
| Players entering the transfer portal | 35–40% | 34.8% |
| Of those, playing for no other school here | 29% | 26.8% |
| Leaving early for the draft | about 30 | 24 |

The transfer figures are the project owner’s targets for 2025 and 2025-26. The draft one is from 2026: 71 early entries, less those who withdrew, including a few from abroad. 357 players a year have to sit out after a second transfer, and 1119 freshmen arrive.

## Do programs rise and fall?

Over 9 seasons a program’s reputation moves 2.5 points on average, and 2 of 360 move 10 or more. Of the 25 best-known programs at the start, 20 are still in the top 25. The spread goes from 8.8 to 9.4.

## How stars turn out

For players followed from their first year to their last. "Very good" is 61 or better as a senior, the top tenth.

| Stars | Players | Overall as a freshman | As a senior | Very good | Bust (below the average senior) |
|---:|---:|---:|---:|---:|---:|
| 5 | 406 | 46.8 | 59.6 | 47.3% | 8.1% |
| 4 | 1430 | 45.3 | 57.6 | 34.2% | 17.6% |
| 3 | 7311 | 43.0 | 54.4 | 16.1% | 37.4% |
| 2 | 5644 | 40.7 | 50.5 | 4.8% | 63.6% |
| 1 | 1846 | 38.8 | 47.2 | 1.1% | 81.3% |

67.4% of the very good seniors came in with two or three stars.

## When they improve

Average change in overall each summer. In 17% of summers a player doesn’t change, and in 18% he gets worse. Another 1.0 a year comes during the season on average.

| Pace | Share | After year 1 | After year 2 | After year 3 |
|---|---:|---:|---:|---:|
| Quick | 26% | +4.1 | +2.3 | +0.9 |
| Normal | 50% | +2.6 | +2.7 | +1.8 |
| Late | 24% | +0.7 | +2.1 | +3.5 |
