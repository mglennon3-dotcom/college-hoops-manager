# What packages, staff and injuries change

Written by `node tools/compare.js`. The same 16 leagues and schedules are played four times.

## Across the league

| | Neither | Packages | Packages and staff | With injuries and facilities too |
|---|---:|---:|---:|---:|
| Points per team | 72.7 | 74.0 | 74.1 | 74.0 |
| Possessions per team | 68.7 | 69.2 | 69.2 | 69.1 |
| Spread between teams (standard deviation, per 100 possessions) | 11.4 | 11.4 | 12.1 | 12.3 |
| Best team, average season | +32.6 | +33.6 | +36.9 | +36.3 |
| Won by the lower-rated side | 24.4% | 24.3% | 23.4% | 23.5% |
| Decided by 3 or fewer | 15.0% | 15.0% | 14.8% | 14.4% |
| Overtime | 4.8% | 4.7% | 4.7% | 4.6% |

Across 5,760 team seasons, a staff averaging 10 rating points better in the jobs that affect games was worth +2.5 points per 100 possessions over a season. Staffs differ by about 5 points (one standard deviation).

## One change at a time

Two copies of the same ordinary team on a neutral floor, 8,000 games a row. An even match is 0.0 and 50%; differences under about 0.3 points or 1 percentage point are noise.

| Change | Margin | Wins |
|---|---:|---:|
| Play design 70 instead of 50 | +0.7 | 52.6% |
| Shooting instruction 70 instead of 50 | +0.8 | 53.5% |
| Offensive adjustments 70 instead of 50 | +0.5 | 52.1% |
| Scheme 70 instead of 50 | +0.7 | 52.8% |
| Opponent prep 70 instead of 50 | +0.2 | 50.6% |
| Defensive adjustments 70 instead of 50 | +0.3 | 51.5% |
| Conditioning 70 instead of 50 | +0.4 | 52.2% |
| Every active rating 60 instead of 50 | +1.6 | 56.8% |
| Every active rating 70 instead of 50 | +3.4 | 64.1% |
| Every active rating 30 instead of 50 | −3.4 | 36.2% |
| Best-suited offense instead of the worst-suited | +0.3 | 51.3% |
| Best-suited defense instead of the worst-suited | +0.2 | 51.2% |
| Best player sits out | −3.8 | 35.1% |
| Best player plays hurt, 5 points off every skill | −2.0 | 42.1% |
| Weight room 80 instead of 50 | +0.4 | 51.5% |

## Injuries

| | Real | Simulated |
|---|---:|---:|
| Time-loss injuries in games, per 1,000 player-games [1] | 8.9 | 8.8 |
| Game rate against practice rate, per player per day on the floor [2] | 2.1 times | set to match |
| Cost 10 days or more [3] | 25% | 27.1% |

A team averages 7.3 injuries a season: 5.3 minor, 1.2 moderate, 0.5 serious, 0.2 season-ending. Players lose 65 days a season on teams with a good athletic trainer (57 or better) and 100 with a poor one (43 or worse). By medical center it is 72 days with a good one (60 or better) and 91 with a poor one (40 or worse).

These numbers come from search results, not the papers themselves, which are blocked from the machine this was built on. The split between severities beyond the 10-day figure, the ratings hit, and how often injuries linger are my own estimates.

1. [The First Decade of Web-Based Sports Injury Surveillance: boys’ and men’s basketball, Journal of Athletic Training 53(11), 2018](https://cdr.lib.unc.edu/downloads/x920g754x), 2004-05 to 2013-14.
2. [Epidemiology of Injuries in NCAA Men’s Basketball: 2014-2015 Through 2018-2019, Journal of Athletic Training](https://pubmed.ncbi.nlm.nih.gov/34280288/), 2014-15 to 2018-19.
3. [Descriptive Epidemiology of Collegiate Men’s Basketball Injuries, 1988-1989 Through 2003-2004](https://pmc.ncbi.nlm.nih.gov/articles/PMC1941286), 1988-89 to 2003-04, through a secondary summary.

Recruiting and player development ratings, and the strength coach’s strength and athleticism, do nothing yet: they need recruiting, player growth and new player ratings.
