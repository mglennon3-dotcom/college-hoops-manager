# What packages, staff and injuries change

Written by `node tools/compare.js`. The same 16 leagues and schedules are played four times.

## Across the league

| | Neither | Packages | Packages and staff | With injuries and facilities too |
|---|---:|---:|---:|---:|
| Points per team | 72.7 | 73.9 | 74.1 | 73.9 |
| Possessions per team | 68.7 | 69.1 | 69.2 | 69.1 |
| Spread between teams (standard deviation, per 100 possessions) | 11.5 | 11.4 | 12.1 | 12.2 |
| Best team, average season | +33.9 | +33.7 | +36.3 | +36.6 |
| Won by the lower-rated side | 23.9% | 24.3% | 23.1% | 23.3% |
| Decided by 3 or fewer | 14.9% | 15.2% | 15.1% | 14.6% |
| Overtime | 4.7% | 4.7% | 4.6% | 4.7% |

Across 5,760 team seasons, a staff averaging 10 rating points better in the jobs that affect games was worth +2.2 points per 100 possessions over a season. Staffs differ by about 5 points (one standard deviation).

## One change at a time

Two copies of the same ordinary team on a neutral floor, 8,000 games a row. An even match is 0.0 and 50%; differences under about 0.3 points or 1 percentage point are noise.

| Change | Margin | Wins |
|---|---:|---:|
| Play design 70 instead of 50 | +0.4 | 51.7% |
| Shooting instruction 70 instead of 50 | +0.6 | 52.4% |
| Offensive adjustments 70 instead of 50 | +0.4 | 51.5% |
| Scheme 70 instead of 50 | +0.7 | 52.9% |
| Opponent prep 70 instead of 50 | +0.4 | 51.2% |
| Defensive adjustments 70 instead of 50 | +0.4 | 51.7% |
| Conditioning 70 instead of 50 | +0.2 | 50.9% |
| Every active rating 60 instead of 50 | +1.5 | 56.5% |
| Every active rating 70 instead of 50 | +3.4 | 64.6% |
| Every active rating 30 instead of 50 | −3.3 | 36.5% |
| Best-suited offense instead of the worst-suited | +0.4 | 52.5% |
| Best-suited defense instead of the worst-suited | +0.3 | 51.7% |
| Best player sits out | −3.9 | 34.4% |
| Best player plays hurt, 5 points off every skill | −1.8 | 42.4% |
| Weight room 80 instead of 50 | +0.3 | 50.8% |

## Injuries

| | Real | Simulated |
|---|---:|---:|
| Time-loss injuries in games, per 1,000 player-games [1] | 8.9 | 8.8 |
| Game rate against practice rate, per player per day on the floor [2] | 2.1 times | set to match |
| Cost 10 days or more [3] | 25% | 27.0% |

A team averages 7.2 injuries a season: 5.3 minor, 1.2 moderate, 0.5 serious, 0.2 season-ending. Players lose 64 days a season on teams with a good athletic trainer (57 or better) and 99 with a poor one (43 or worse). By medical center it is 72 days with a good one (60 or better) and 91 with a poor one (40 or worse).

These numbers come from search results, not the papers themselves, which are blocked from the machine this was built on. The split between severities beyond the 10-day figure, the ratings hit, and how often injuries linger are my own estimates.

1. [The First Decade of Web-Based Sports Injury Surveillance: boys’ and men’s basketball, Journal of Athletic Training 53(11), 2018](https://cdr.lib.unc.edu/downloads/x920g754x), 2004-05 to 2013-14.
2. [Epidemiology of Injuries in NCAA Men’s Basketball: 2014-2015 Through 2018-2019, Journal of Athletic Training](https://pubmed.ncbi.nlm.nih.gov/34280288/), 2014-15 to 2018-19.
3. [Descriptive Epidemiology of Collegiate Men’s Basketball Injuries, 1988-1989 Through 2003-2004](https://pmc.ncbi.nlm.nih.gov/articles/PMC1941286), 1988-89 to 2003-04, through a secondary summary.

The development coach, the strength coach’s strength and athleticism, and the recruiting coordinator’s eye for potential work between seasons; see growth.md. Talent evaluation and persuasion work in recruiting, and position training teaches new positions.
