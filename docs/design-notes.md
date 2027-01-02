# The Program: design notes

Decisions and constraints for features, most of them not built yet.

## Foundations

**Decided by the project owner:**

- **Built like their other games.** Plain HTML, CSS and JavaScript; no build step, framework, npm
  packages or GitHub Actions. GitHub Pages serves the main branch directly ("Deploy from a branch"),
  so a push to main is a release: only push a page that works.
- **Plays like [Touchline Manager](https://github.com/mglennon3-dotcom/touchline-manager).** The player
  is the head coach: they set the rotation and tactics, and make the recruiting, portal and NIL calls
  themselves. Touchline is the model for structure, navigation, look, the list of careers, and saves
  (IndexedDB with export and import), adapted to college basketball.

Suggested next: pick a school and play a season as its coach. Not yet agreed where it goes in the order below.

## Playing a season (built)

**Decided by the project owner:** the player can manage a game as it is played, or simulate games
and periods of time.

- Live: substitutions, switching packages and timeouts while the game plays.
- Simulated: one game, a week or a month, or to one of the season's milestones: through
  non-conference play, through conference play, to the conference tournament, or to the national
  tournament (read as stopping when it starts). The schedule already gives every game a day and a kind,
  so each of these is a stopping point.
- **Also decided:** there are three end-of-season tournaments: the main 68-team one, and two smaller
  ones of 16 teams each for the best teams that miss it, all with invented names. Only the main one
  exists today; the selection scores already rank every team, so the next 32 can fill the other two.
- Suggested: a longer simulation stops when something needs the coach, such as an injury to a key
  player.
- **Live coaching (built).** The engine pauses at every change of possession and whistle. Calls are kept
  with the number of the stop they came at, and playing a game again makes them again, so a coached game
  is stored as its seed and calls. Subs wait for a whistle; a timeout needs the ball or a whistle. Each
  team has four, at most three carry into the second half, and overtime adds one (NCAA 2020-21 media
  timeout format, rule 5-14.10). Against an identical team over 4,000 games, never substituting costs
  about 2.5 points a game, and timeouts alone change nothing measurable: they give a little rest and a chance to sub. Opposing coaches don't
  call timeouts or change packages during a game yet.

**Build order, set by the project owner:** the first list is done (packages, staff, injuries, season mode, live
coaching, facilities, momentum, new ratings and archetypes, player growth). Player happiness, the draft and transfers out are
done as well. Finances, recruiting, choosing transfers and rivalries are done too. Hiring staff, conference moves and playing out of position are done too. Academics is done as well.

## Recruiting (built)

**Decided by the project owner.** Every recruiting class has:

| Stars | Recruits per year |
|---|---:|
| 5 | 25 |
| 4 | 75 |
| 3 | 400 |
| 2 | 400 |
| 1 | everyone else |

That is 900 recruits with two or more stars. For scale: 360 teams with 13 players over four
classes need roughly 1,170 new players a year, so "everyone else" is about 270 before
transfers, redshirts and early departures change the count. Keep these counts in config.

**Decided by the project owner.** A player's actual potential stays hidden. The player only ever
sees an estimate, and the better their scouting ability, the closer it is to the truth.

Notes for building it:

- Never send the true value to the interface, including tooltips, sort orders and shared links.
- Derive each estimate from a fixed seed (player, school, year), so reopening a page cannot be
  used to average the error away.
- Rival schools should judge recruits through their own scouting, not the true value.

**Decided by the project owner.** Stars are a forecast, not a guarantee. Some highly rated
recruits bust, and some two- and three-stars develop into very good players.

- So stars must come from a public estimate that is only loosely tied to true potential, and
  development must vary from player to player rather than march to a fixed ceiling.
- Worth adding to the calibration report once it exists: how each star level turns out after
  four years, so busts and late bloomers are neither missing nor routine.

**Decided by the project owner.** Recruits look at a team's roster to see whether they fit. Someone who wants to play
right away may see that he'd be stuck behind a returning player. Someone who wants the offense to run through him may
see that it already runs through somebody else. So each recruit weighs playing time and his role against who is
staying at his position, and the page should say what worries him. It's the same wish that later makes players
transfer for a bigger role.

**Decided by the project owner:** scouting at travel ball tournaments around the country, for different skill levels; a Mr. Basketball in
each state, with extra buzz for the in-state school that signs him; separate high school and transfer tabs, each with scouting; and at most
15 players on a team.

**How it works now** (`js/recruits.js` for everyone, `js/recruiting.js` for the coach).

- One national class of 1,170 a year, as good as what programs usually sign. Each recruit has a home state, one thing he cares about most and a
  second, and a day he decides: about 70% between mid-November and early March, the rest in the spring. Real recruits mostly commit before or during
  November, so ours are spread out later on purpose, to give the coach a season of recruiting.
- Up to six schools chase each recruit. He weighs playing time, role, titles, growth, money, distance and how well he knows the coach, plus the
  program's standing, which counts up to 2.5 times as much for the best. The chance shown is honest: in tests, recruits given a 35% chance came about 35% of the time.
- The coach has staff hours each week for a board of up to 15 (texts, phone calls, watching his games), one-time moves (a home visit, his travel ball coach, an official visit), scholarship and NIL offers, a role he's pitched (and the coach is held to),
  and a development plan that he starts on when he arrives. These moves were the project owner's ideas.
- Scouts' ranges start wide and narrow with staff hours and trips. Tournaments are elite, national, regional or open. Most are in July, for next
  year's class, with a few showcases during the season.
- Signing a star, or the state's Mr. Basketball (named in early March), lifts fan interest and boosters. Interest then drifts back unless results follow.
- The portal runs for three weeks in the spring, best players first. Coaches can watch up to ten college players during the season to see
  what they could become and how settled they are.
- Schools usually carry 13 players and go up to 15 to make room for a star. The coach can carry up to 15.
- The staff can do all of it, and fills what's left at the end if the coach wants.

Checked over 19 simulated years in four leagues: about 90% of five-stars go to one of the 80 best-known programs and 40% to the top ten, but 20
different schools get one each year, a third of them two years running, and more than 110 over the whole time. About 73% of recruits stay within
1,000 miles of home, close to the real figure of nearly three in four [1]. Teams no longer drift apart over the years, as they did before.

**Recruits with character (built).** The project owner asked for recruiting to feel less generic, and added the talk with his high school coach. `js/character.js`:

- Each recruit has a story (13 kinds, such as twins who want to play together, a parent who played somewhere, or a grandmother who raised him) that
  moves how he sees schools, and a person he listens to most, whom the right move wins over. High school coaches know the story, travel ball coaches
  know his second priority, and both know who has his ear. You learn these things; nothing hidden about ratings is shown.
- Travel ball clubs: sign a player and the next one from there starts warmer. It fades by a quarter a year.
- Rival head coaches have five styles, which change how hard they push, when, and for whom.
- Commitments can wobble until mid-February or so. Yours come to the inbox first, with a reason and a choice of answers.
- What recruits hear about you: promises kept, players improved against other schools, and players drafted, each from 1 to 99.
- Decision day shows up to three hats and what settled it.



## Rivalries (built)

**Decided by the project owner:** rivalries, and they can change over time.

Every school starts with a rival or a few in its conference, chosen by distance and standing. Heat rises with close games, tournament meetings, upsets
and fights over recruits or transfers, falls a little after routs, and cools each summer. Above 40 two schools are rivals. Over 16 simulated years schools keep about two rivals
each, and about half of the first ones last. Rival games draw up to 30% more fans, matter more to fan interest, and please or annoy boosters
(`js/rivals.js`). A hot rival in another conference is on the schedule once a year.

## What players want (built)

**Decided by the project owner:** each player has his own motivations, which drive both the school he
picks and whether he transfers. Some are motivated by money and go wherever it is, some want to stay
close to home, and some are very loyal and will not want to transfer. Some chase a championship and lean toward
contenders, and some transfer for a bigger role in the offense. Some care most about their education (see Academics).
Staying close to home needs a place on the map for schools and players.

## Spring: the draft and transfers (built)

**Decided by the project owner:** players can go to the draft or transfer. They decide at the end of the season, before the
offseason, so the coach can plan for it. NIL money can persuade them to stay. Some recruits plan on one season and then the draft.

Built in `js/portal.js` and `js/talks.js`. The spring comes right after the title game, like the real portal, which opens the day after the
championship and lasts 15 days (2026: 7 to 21 April). Everyone with time left says what he's thinking, the coach gets one talk
with each player who is leaning away (promise minutes or a role, sell the program, offer NIL money, or let him go), and the
page shows the spots he'll have to fill. Then every school's moves happen at once. How many players move is checked in
[growth.md](growth.md).

- About half of five-stars, a fifth of four-stars and a few three-stars plan on one season. It shows on their page, and recruiting should show it before they sign.
- Happy players leave only for a likely draft place, a one-season plan, or now and then money or a fresh start. In a new league's first spring about 1% of
  very happy players want to transfer, 20% of happy ones, two thirds of the merely content and almost everyone unhappy.
- Happiness doesn't hold a likely top-14 pick, but it does sway players projected later.
- NIL money comes from the budget described under Finances.
- About 3 in 10 open spots that transfers don't fill go to older players from smaller colleges.

**Decided by the project owner:** a player gets one free transfer in his career and can play right
away. After any other transfer he has to sit out (read as one full season).

Real-world targets, supplied by the project owner:

- **Main target:** in 2025, about 35-40% of Division I men's players entered the portal in that one
  year. Rates vary by year and by how transfers are counted. Source still wanted.
- An older figure, about 33% transferring at some point in a whole career [1], predates the portal
  and no longer fits with the yearly rate above.
- In the 2025-26 academic year, 29% of Division I men's players who entered the transfer portal
  did not compete at another NCAA school. So entering the portal has to carry real risk. The
  article below does not cover this one; a source is still wanted.

From [1], which covers 2012 to 2017, before the portal, immediate eligibility and NIL. Use these for the
shape of transfers, not the volume:

- A team lost about 1.7 players a year with a stable head coach, and about 2.3 to 2.6 with two or
  three coaching changes over six years.
- Nearly 60% of transfers left Division I altogether.
- Players did not mostly move up: 49% went to a team with a better record, and two thirds to one
  within 20 points of winning percentage.
- Transfers moved a little closer to home on average, 747 miles away before and 644 after.
- Nearly three in four players first chose a school within 1,000 miles of home, which matters for recruiting too.

[1] [Athletic Director U, Investigating College Basketball's Transfer Movement](https://athleticdirectoru.com/articles/investigating-college-basketballs-transfer-movement/)

Add both to the calibration report when transfers are built.

## Player growth (built)

**Decided by the project owner:** some players develop quickly, some at a normal pace and some late. Most growth
comes in the offseason. A player can also stand still or get worse. A summer report in the inbox shows overall and
key rating changes. A player can redshirt once.

Built in `js/growth.js`; results are in [growth.md](growth.md).

- Hidden potential and pace (a quarter quick, half normal, a quarter late). Pages only show a scouting range, which
  the recruiting coordinator's eye for potential narrows. Stars keep the counts under Recruiting and are only a
  loose forecast.
- Each summer seniors leave, everyone else grows, and the staff signs a new class. Twice a season players also move a
  little. About a third of a year's growth comes in season.
- Minutes, the development coach, the practice facility and the strength coach help. The coach picks what each player works on.
- A redshirt sits out every game, still practices, and keeps his year of school. It has to be chosen before he plays, or
  after a season-ending injury within nine games. Three a season at most. The NCAA reportedly replaced redshirts
  with five plain years of eligibility in June 2026; the game keeps the classic rule by the owner's choice.
- **Decided by the project owner:** program reputations change over time. Each program has a 1-99 reputation that follows its
  results, with extra for the national tournament, and decides how good its classes are. What it drifts back to moves as
  well, so years of winning become the new normal. Their example is
  Gonzaga: a Cinderella story that became a perennial contender. In the game an unknown program (48) that stays great reaches the top five
  reputations after about ten years and then loses them slowly, while a single surprise run fades.
  It works the other way too: a big name in a major conference that keeps losing slides slowly (70 to about 60 in ten bad
  years), cushioned a little by its conference, and can win it back. How many rise and fall is in [growth.md](growth.md).
- Reputation should also matter to recruits, transfers, donors and conference moves.

## Player happiness (built)

**Decided by the project owner:** players have happiness levels and talk to the coach about them through the inbox
during the season. It's based on playing time against what a player expects, his role in the offense, winning, whether he's
improving, promises kept or broken, and the coach's decisions (benching, an unwanted redshirt, playing him hurt).

Built in `js/people.js` (what players care about) and `js/talks.js` (talks, promises and the spring, for the coach's own team).

- Each player cares most about one thing: playing time, a big role, winning, getting better, loyalty or money. Winning means a national title to four- and five-star players, making the national tournament to three-star players, and winning the conference to the rest. It weighs
  about twice as much for him. Home isn't one of them until schools and players have a place on the map.
- From December an unhappy player may come to see the coach. A promise lifts him at once and is checked four weeks later;
  breaking it costs far more than keeping it earns. Ignoring him costs too.
- Happiness is worth up to 1 point per 100 possessions to a team, and it drives who wants to transfer.

## Player archetypes (built)

**Decided by the project owner:** players have archetypes. The list below started as
a suggestion; Point Forward at PF is their change (it stays at SF too).

| Position | Archetypes |
|---|---|
| PG | Floor General, Scoring Guard, Defensive Pest |
| SG | Sharpshooter, Slasher, Two-Way Guard |
| SF | 3-and-D Wing, Shot Creator, Point Forward |
| PF | Stretch Four, Bruiser, Point Forward |
| C | Rim Protector, Post Scorer, Stretch Big, Glass Cleaner |

Built in `js/skills.js`. An archetype bends a player's ratings around his position's shape without changing his
overall, and adds a lean in the newer ratings. Each package names the archetypes it's made for, and every archetype the
project owner listed comes out best in those packages. Teammates matter too: shooters open the floor for inside
scorers, passers find shooters, two post players crowd each other, and a five with nobody made to run the offense, rebound or
defend the paint pays for it. Only archetypes count here, not ratings, so a weak team isn't marked down twice. The page gives the reasons. Against an identical team, the best offense for a roster beat the
worst by 0.8 points a game, the best defense by 0.6, and good teammate fit beat bad by 1.4 (9,000 games each).

Careers started before archetypes keep their players' ratings; each player gets the archetype his ratings look most like.

## Stamina (built)

**Decided by the project owner:** styles drain stamina at different rates. Every package has an energy
cost (Run-and-Gun and the presses are the most tiring, zones and patient offenses the least), and
faster pace and more defensive aggression also cost energy. Players have a stamina rating, and the
strength coach's conditioning slows the drain. Tired players get worse at everything.

## Offensive and defensive packages (built)

Built in `js/packages.js`; measured in [packages.md](packages.md) and
[features.md](features.md). Every team has a usual offense and defense, and the page lets you
change them for a game. Fit counts the ratings and archetypes of the five on the floor, and how they go together.

Original plan:

Today a team only has four coaching tendencies (`Style`: pace, threes, crashing the boards,
pressure). **Decided by the project owner:** teams run offensive and defensive packages, each
archetype plays better in some packages than others, and an archetype also fits better or worse
with the players around it. The package names and pairings below are suggestions awaiting
their edits (the Backdoor Offense, the
1-3-1 Zone and the two presses are their additions). Nothing in the game, packages included,
uses a real school's name.

| Offense | Idea | Suits |
|---|---|---|
| Motion | Passing and cutting, shots spread around | Floor General, 3-and-D Wing, Point Forward |
| Pick-and-Roll | Guard and big make the play | Floor General, Scoring Guard, Rim Protector |
| Five-Out | Everyone spaces the floor | Sharpshooter, Stretch Four, Stretch Big |
| Post-Up | Play through the block | Post Scorer, Bruiser |
| Dribble Drive | Attack gaps, kick out | Slasher, Scoring Guard, Sharpshooter |
| Backdoor Offense | Slow and patient: backdoor cuts through a passing big, few turnovers, good late-clock looks | Floor General, Point Forward, Sharpshooter, Stretch Big |
| Run-and-Gun | Early shots, high pace | Slasher, Shot Creator, Defensive Pest |

| Defense | Idea | Suits |
|---|---|---|
| Man-to-Man | Balanced | Two-Way Guard, 3-and-D Wing |
| Pack Line | Protect the paint, allow threes | Rim Protector, Bruiser, Glass Cleaner |
| 2-3 Zone | Hide weak defenders, weaker on the glass | Rim Protector, Sharpshooter |
| 1-3-1 Zone | Trap for turnovers, give up corner threes and offensive rebounds | Defensive Pest, 3-and-D Wing, Point Forward |
| Switch Everything | Needs versatile size | Two-Way Guard, 3-and-D Wing, Point Forward |
| 1-2-2 Press | The safer press: slows teams down and burns shot clock | Defensive Pest, 3-and-D Wing |
| 2-2-1 Press | Traps for more turnovers, easier baskets when it is broken, costs energy | Defensive Pest, Two-Way Guard, Rim Protector |

**Decided by the project owner:** some offenses are better against some defenses. Suggested
matchups, awaiting their edits:

| Offense | Good against | Struggles against |
|---|---|---|
| Motion | Man-to-Man, 2-3 Zone | Switch Everything |
| Pick-and-Roll | Man-to-Man, 1-3-1 Zone | Switch Everything |
| Five-Out | Pack Line, 2-3 Zone | Switch Everything |
| Post-Up | Switch Everything, 1-3-1 Zone | Pack Line, 2-3 Zone |
| Dribble Drive | Man-to-Man, Switch Everything | Pack Line, 2-3 Zone |
| Backdoor Offense | Man-to-Man, 1-2-2 Press | Pack Line, 2-3 Zone |
| Run-and-Gun | 2-2-1 Press, 1-3-1 Zone | 1-2-2 Press |

Matchup edges should be small enough that the better team still usually wins, and every offense
and defense needs at least one good and one bad matchup. Show the player the edge before the
game, or choosing a package is guesswork.

Lineup fit, judged on the five players on the floor at the time:

- A Slasher or Post Scorer gains from shooters around them; two Post Scorers crowd each other.
- A Sharpshooter gains from a passer such as a Floor General or Point Forward.
- A lineup with nobody made to run the offense, rebound or defend the paint pays for it, whatever the ratings.

Notes for building it:

- Packages should change shot mix, pace, turnovers, fouls and rebounding, and trade strengths
  rather than add free quality, so no package is best for every roster.
- Keep fit effects smaller than the gap between a good and a poor player, and show the player
  why a lineup fits or does not.
- The engine already reads skills from the lineup on the floor, so some fit exists today only
  through team averages (passing, help defense, rebounding). There is no spacing effect yet.

## Team settings (built, `js/tactics.js`)

**Decided by the project owner:** teams have adjustable settings, tactics should matter more, and knowing a style helps.

Pace, defensive aggression, crashing the boards, three-point volume and leaning on stars each have a *fit*: which
archetypes the two fives on the floor have decides which way the slider should go, and how much it's worth (about half a
point a game for each step and each point of fit). Ratings don't count, so weak teams aren't marked down twice.
Rotation depth and foul trouble only change who plays.

| Against an even opponent (9,000 games each) | Margin | Wins |
|---|---|---|
| Every slider as far as it should go | +3.1 | 62% |
| The staff sets them | −0.1 | 50% |
| All in the middle | −1.5 | 44% |
| Every slider the wrong way | −5.6 | 29% |

Rival coaches move their own style toward the matchup, so the league's scoring stays where it was; `base` in rules.js takes
back what that adds.

**Knowing a style.** Every team knows each offense and defense from 20 (new) to 100. It learns 6% of what's left in every
game it runs one, slowly forgets the others, and loses some each summer with the minutes that leave. A new offense and
defense cost about four points a game at first, against a team that knows its own.

Double-teaming their star is not built.

## Statistics (partly built)

**Decided by the project owner:** the game has both regular and advanced stats.

- Regular: points, rebounds, assists, steals, blocks, turnovers, fouls, minutes and shooting
  splits, per game and for the season. Single-game box scores exist; season totals do not.
- Advanced: true shooting, effective field goal %, usage rate, offensive and defensive rating,
  and rebound, assist, steal, block and turnover rates. Today the page only compares teams on
  possessions, points per possession, effective field goal %, turnover rate, offensive rebound
  rate and free throws per shot.
- Everything above can be worked out from the existing box scores, except that individual
  defensive rating is an estimate by nature, and exact player rates need team and opponent
  totals while that player was on the floor, which the engine does not record yet.

## Lineup comparisons (not built)

**Decided by the project owner:** compare five-man lineups using their stats, and let the
manager set the best lineup for scoring, defense or another goal.

- Show each lineup's minutes, points scored and allowed per possession, shooting, rebound rates
  and turnover rate.
- Build first: the engine only records stats per player, so it must also total possessions and
  results for each five on the floor.
- Flag lineups with few minutes together as too small a sample, and count the opponents they
  faced. Early in a season, lean on ratings and fit rather than results.
- Let the manager save lineups and say when each is used.

One-tap lineups. **Decided by the project owner:** best overall, best potential, best
three-point shooters, best defensive ratings, best chemistry,
best rebounding, ball security, best free throw shooters (to protect a late lead), fastest,
biggest, small ball, freshest legs, closing lineup.

- "Best potential" ranks on the staff's scouting estimate, never the hidden true value.
- "Best chemistry" uses the lineup fit described under packages.
- Built: all of them.
- Each still has to respect positions, foul trouble and injuries.

## Playing out of position (built, `js/spots.js`)

**Decided by the project owner:** players can move between positions, based on size, speed and
athleticism, and also on:

- Wingspan, and strength for holding up in the post
- Ball handling and passing, for moving down to guard
- Shooting range
- Which positions the player can defend
- Experience, so learning a new spot takes time and practice

Also agreed: each player has a natural position and a comfort level at the other four, with
a ratings penalty when out of place.

How it works. The sizes are my estimates; I found no source that measures this.

- **Comfort** runs 1 to 99. A player has 95 at his own position. One position away it averages about 70,
  two away about 40, three away about 10, before he learns anything. Versatility helps everywhere.
- **What it costs.** Nothing at 78 or better. Below that he loses 0.14 rating points for every point of comfort, and 0.2 more
  for every point below 50, on everything except his speed, his strength and where he likes to shoot from.
- **Who plays where.** When five go in, the staff sends them where they lose least. The coach can choose instead, for the
  starters on the Lineup page or during a game by tapping two players on the floor.
- **Learning.** Every hour on the floor at another position adds comfort, and so does practice, for up to three players at a time.
  The development coach's position training, and the player's versatility and IQ, set how fast. It's added at the two progress checks and over
  the summer, up to 40 points at each position. Players on other teams learn from playing time only.
- **Changing position.** At a comfort of 80 a player can make the position his own, before the season's first game.
- **Recruits.** Wingspan is public. Which other positions he could play shows once you've scouted him.
- Games from before this was built still play back as they were.

## Big games (built, `js/gameday.js`)

Asked for by the project owner: a pregame show before big games, and picking the game a recruit comes to see. The sizes are my estimates.

- **The Tip-Off Tour** is a made-up national show. Every Monday it picks the week's biggest game from the rankings and rivalries, never the same campus twice in
  four weeks. Every fourth week it leaves the five power conferences. Three regulars make picks: one backs the home side, one the favorite, one loves an upset.
- At the game, up to 20% more fans come, both sides' fans care half as much again about the result, and every recruit on the coach's board warms to him, more after a win.
- **Official visits** are for a home game the coach picks, up to three recruits a game. A win adds 9 to 24 to the bond by the size of the game, and a loss adds 6 or takes up to 6 away.
  A blowout is worse and a close loss better. Or he can come for a weekend without a game, for about 10.
- **Others host him too.** Up to three schools book their own visits, shown on the board. If one of them leads on that day, he commits on the spot three times in ten.
  The same can happen for the coach: up to four times in ten after a huge win.

## Your job (built, `js/jobs.js`)

Asked for by the project owner: schools can fire the coach, and others can offer him jobs. The sizes are my estimates.

- **Job security** and **your name** both run 1 to 99. After every season the school compares regular-season wins with its goal, then counts the conference tournament
  and the national one. Falling short costs more at a big school. Below 20 the coach is let go, but never in his first season at a school.
- **Other schools** change coaches too, about 40 a year. With a name of 54 or more, up to three of those a step above may call. A coach who's let go always has at least two
  smaller schools to choose from.
- **Moving** happens in the spring, before the portal opens. He keeps his name, his standing with recruits and his history. He gets the new school's players, staff, books and boosters.
  Recruits who know him well may follow.
- **The old school** becomes a rival, and the first season includes a trip back there.
- **Hot seat.** In January, if the job looks shaky, it gets out, and recruits hear it. Denying it calms them more, but costs his word if he's let go.
- **Coaching tree.** A good assistant sometimes gets a school of his own. He shows up when you play him, and recruits think better of how you develop people.

## November tournaments and your own schedule (built, `js/events.js`, `js/scheduling.js`)

Asked for by the project owner.

- **Sixteen tournaments** of eight teams, in made-up places, two for the best teams, four for good ones and ten for everybody else. No two teams from one conference.
  Everyone plays three games in three days on a neutral floor, and they count as ordinary regular-season games. Winning one lifts fan interest.
- **Choosing.** Until the season's first game, the coach can pick a tournament that wants him, or stay home, and ask schools for home, away or neutral games. Much better teams
  won't visit, much weaker ones want to be paid, and visiting a bigger school pays. Rivals say yes to anything. The staff fills the rest.
- The school's goal for wins follows the schedule, so an easy one isn't a shortcut. The selection committee already rewards hard ones.

## Storylines (built, `js/stories.js`)

Chosen by the project owner from a list. None of them changes a game that has been played. The sizes are my estimates.

- **Last-second shots.** About one game in 40 is won by a shot in the last four seconds. Fans and recruits notice, and the coach lets him enjoy it or keeps him grounded.
- **Court storming.** A home win over a top-12 team, or a top-40 one ranked 70 places higher, by a team outside the top 25. More fan interest, and a fine of $15K to $100K.
- **Revenge games.** Players who transferred away and recruits who turned down an offer are remembered for three years. Meeting them heats up the rivalry and moves the locker room.
- **Senior night.** Before the last home game of the regular season the coach chooses whether the seniors start. A bigger crowd comes either way.
- **Feuds.** At most one a season, likelier when players are unhappy and the captain isn't a leader. He can back one of them or sit both down; left alone for two weeks, both end up unhappy.
- **Underdog runs.** A No. 11 seed or lower that wins twice in the national tournament gains fans and pull with recruits for every round after that, whichever school it is.

## History (built, `js/history.js`)

Asked for by the project owner: a History tab, with the pro draft's results, to show which programs produce pros.

- **Your program:** record, titles, tournament trips, players drafted, and a line for every season.
- **Pro draft:** all 60 places each year, your players, and the schools with the most picks. Places that go to players from abroad say so.
- **Records:** career totals and best seasons by your players, since you took over.
- **Awards, national:** Player, Freshman, Defender and Sixth Man of the Year, Most Improved Player, Coach of the Year, the national
  tournament's Most Outstanding Player, and three All-America teams of five.
- **Awards, conference:** your conference's Player and Coach of the Year, and its best five.
- Players win on what they did in their minutes and how strong their team was. A sixth man starts less than 30% of his games. Most Improved
  compares a player with his own last season, so a career's first season has none. Coaches win by climbing furthest from their
  preseason rank, with climbs near the top counting for more. The balance is my estimate.
- **Awards help recruiting** (asked for by the project owner). Each adds to its school's pull on recruits and transfers, more for those who care about
  getting better or winning a title. It works the same for every school, including every conference's Player of the Year. Half is forgotten each year and there's a limit. The most a school
  can gain is about as much as a recruit's personal taste usually counts for.
- Seasons finished before this was built have their records, and the first round of any draft still in the inbox. Player totals and awards start with the season under way.

## New player ratings (built, except those marked later)

**Built:** strength (shots at the rim and rebounds), speed (fast breaks and beating a man to the rim), athleticism
(finishing on the break and after offensive rebounds), basketball IQ (running packages at both ends, fewer turnovers)
and versatility (switching on defense). Each acts only where no older rating does, as a difference between the two
sides. They aren't part of a player's overall. **Later:** wingspan and comfort at other positions.

Original plan. There were 17 ratings; see the list at the top of `js/util.js`. The project owner asked about
adding strength, athleticism and versatility. Plan:

| Rating | What it would affect |
|---|---|
| Strength | Post play, rebounding, holding position inside |
| Athleticism | Finishing, blocks, transition |
| Versatility | Playing other positions, switching on defense |
| Speed | Transition, staying in front of guards; needed for position changes and the "fastest" lineup |

Also needed by features already agreed: hidden potential and development speed (busts and late
bloomers), wingspan, and a comfort level at each position that grows with experience.
Archetype, package fit and chemistry can be worked out from ratings instead.

Agreed by the project owner: basketball IQ, for running packages well, and durability. Durability
only matters with injuries, so injuries are part of the plan unless they say otherwise.

**Decided by the project owner:** there is also a leadership rating (built). Captain types help a team keep
good momentum going and pull out of a slump faster, so it is built together with momentum.

These overlap with existing ratings (a high block rating already implies athleticism), so
decide whether each one feeds the existing skills or acts in the engine directly, and avoid
counting it twice. Re-run the calibration and bump `ENGINE_VERSION` afterwards.

## Coaching staff (built)

Every team has the six people, with ratings, experience and salary. The coordinators' ratings and
the strength coach's conditioning affect games; [features.md](features.md) shows by how much. Every
rating now does something.

**Hiring and firing (built, `js/hiring.js`).** Sizes are my estimates.

- Contracts run one to four years and count down when the season ends. Then some are up, bigger schools come for good people, and a few retire.
  What the coach leaves open is settled before the next season, and the school fills an empty job.
- Spring is the main market, with five candidates a job, two of them working at other schools. During the season there are two. First impressions
  are ranges; a limited number of interviews show the real ratings and the kind of person. One offer each, and the chance shown is the real one.
- Letting someone go costs half of what's left on the contract. Salaries come out of the same money as NIL. An in-season change costs only the rest of that season.
- Old players with a good head for the game can come back as coaches after two years. Coaches help with recruits from the state that knows them.
- **Decided by the project owner:** staff can improve, and how far is a hidden rating. Each person has a hidden ceiling, mostly settled by the 16th year.
  The page only gives a feel for it in words, which can be wrong by several points.
- Games already played keep the staff of that day (`season.staffWas`), so they still play back the same.

**Decided by the project owner:** the staff has these six jobs, and its scouting ability sets
how accurate potential estimates are.

| Job | What it improves |
|---|---|
| Offensive coordinator | How well offensive packages run |
| Defensive coordinator | How well defensive packages run |
| Recruiting coordinator / head scout | Accuracy of recruit estimates |
| Player development coach | How fast players improve |
| Strength coach | Strength, athleticism, stamina |
| Athletic trainer | Injury risk and recovery |

**Decided by the project owner:** each job has its own unique ratings, on the same 1–99
scale as players:

| Job | Ratings |
|---|---|
| Offensive coordinator | Play design, shooting instruction, in-game adjustments |
| Defensive coordinator | Scheme, opponent prep, in-game adjustments |
| Recruiting coordinator / head scout | Talent evaluation, potential evaluation, persuasion |
| Player development coach | Skill teaching, work with young players, position training |
| Strength coach | Strength, athleticism and speed, conditioning |
| Athletic trainer | Injury prevention, diagnosis, rehab |

Experience and salary are facts about everyone rather than ratings.

## Facilities (built)

**Decided by the project owner:** facilities are part of the game. Suggested, awaiting their edits:

| Facility | Effect | Can work today? |
|---|---|---|
| Arena | Home-court edge, ticket income | Built |
| Practice facility | Player development | Built |
| Weight room | Strength and conditioning | Built for stamina and injury risk; strength waits for the rating |
| Medical center | Injuries | Built: recovery time and setbacks |
| All of them | Recruiting appeal | Needs recruiting |

The average arena must leave the league's home-court edge where the calibration has it.

**Arena (built).** Each school has seats, atmosphere and condition, and fan interest that rises when the
team wins more than its roster says it should and falls when it doesn't. Interest, condition, the
opponent and the kind of game set the crowd. How full the building is, how many people are in it and its
atmosphere set the home edge. Only 28% of the edge moves with the crowd, because home teams still won by
3.1 in 2020-21 with few fans, against 4.29 the season before (Marshall, Locke and Wooten, working paper). That makes home courts worth
roughly 2.3 to 4.6 points, and KenPom's strongest was 4.5. Seats and crowds are fitted to the NCAA's
2025-26 attendance report (see calibration.md).

**Weight room and medical center (built).** Each school has a 1-99 rating for both. Per 10 points, a weight room saves
3% of energy and cuts injury risk by 5%; a medical center shortens recovery by 5% and makes setbacks rarer.
These sizes are estimates, kept modest: injury-prevention programs cut injuries by roughly 25-42% in
pooled youth studies, which is the whole gap between training and none. Rooms lose 3 points a year, and an
upgrade adds 25.

One project at a time, with conditions such as how full the arena is. The program finds 20% of an arena project (10% of a
new building) and half of a room, and the school pays the rest. Other schools renovate and add seats by themselves.

## Academics (built, `js/academics.js`)

**Decided by the project owner:** each school has one academic rating covering both its level and
how much it values academics. Recruits who care about school lean toward higher-rated ones, and a
demanding school may find it harder to keep players eligible.

How it works. The sizes are my estimates; I have no figures for how often college players fail a term.

- **Schools** have an academic rating, 50 on average. One conference, Ivory Tower, is far above the rest. It doesn't change over the years.
- **Players** have a schoolwork rating. Good students are a bit more common at demanding schools and among players who care about education.
- **Recruits.** "A good education" is the thing about 8% of players care about most, and some others care about it second. They lean to better schools as
  recruits, as transfers, and in how happy they are. Nobody else minds.
- **Grades** come out in the week before Christmas and in the spring. Failing is rare, as the project owner asked: about 0.6% of players in a fall. An ordinary school
  loses somebody about once in 13 years, and a demanding one (70 or better) about once in 8. No school loses more than two at once.
- **Failing** costs about four weeks, or the rest of the season three times in ten. A player who fails in the spring sits until the next fall grades.
- **Tutors.** Warnings come a month before the fall grades. The coach has four tutors, who cut the chance of failing by about four fifths. They cost nothing but the choice.
- It works the same at every school, though other schools have no tutors.

## Finances (built)

**Decided by the project owner:** finances are part of the game. Suggested, awaiting their edits:

- Money in: ticket sales, TV and conference payouts, tournament money, donors and boosters,
  sponsorships and merchandise.
- Money out: staff salaries, building and upkeep of facilities, NIL, recruiting and scouting,
  travel, and payouts to smaller schools for home games.
- Winning, arena size and fan interest drive income. The school sets a budget and expectations
  each season.

**Decided by the project owner:** fan interest comes and goes with how the team is performing,
and signing a big-time recruit gives it a bump. The bump should fade if results do not follow.

**Decided by the project owner:** boosters fund some things, such as facilities, NIL and staff
salaries. They come and go over time, and a small school can sometimes find a very rich and
generous one. Handling those relationships is part of the manager's job. Suggested: each booster
has a relationship level that moves with winning, kept promises and attention. Each booster has
their own requirements, so one may want wins and another a new arena or a say in scheduling, and
pleasing one does not satisfy the rest. Also suggested: their generosity follows winning and fan interest, and some want something
back, like a tournament trip or a new arena.

**How it works now** (`js/money.js`, `js/boosters.js`). Only your own program keeps books.

- Steady money (TV, sponsor, salaries, NIL) arrives evenly over the season. Tickets, merchandise, travel and visit fees are
  booked game by game. What's left carries over, up to 40% of a year's budget.
- The school fills the gap between what a program earns and spends, so small schools live mostly on support and some big ones pay
  into other sports. It sets a regular-season win goal from the rosters. Its support moves by +4%, +1.5% or -3% of the budget
  when you beat, meet or badly miss it, and drifts back. In three test seasons 16-20% of programs beat the goal, 39-46% met it,
  18-23% came close and 18-20% missed.
- Ticket prices have five levels. Dearer ones shrink crowds, the home edge and goodwill, so they pay mostly at full arenas.
- Each player has a one-year NIL deal. You set next season's budget, and the school won't sign off on one that would end in debt.
  Returning players ask for part of the way to their market value, are paid first, and newcomers share the rest. Underpaid
  players are less happy and may ask for a raise.
- Boosters have a mood, one thing they'll pay for, two things they care about and one wish each season: wins, crowds, a building
  project, ticket prices, minutes for a player, beating a rival, or your time. You can host one every two weeks and ask each for
  extra once a season. About 6% are very rich, at any size of school.

Not built yet: consequences for the coach beyond the school's support.

**What the numbers rest on.** Most sizes are my estimates, fitted to a few public figures found in January 2027:

| Figure | Real | In the game |
|---|---|---|
| National tournament game ("unit") | About $2M, paid to the conference over six years [20] | The same, split evenly in the conference |
| Power-conference roster | $4.2M average revenue share, or $7M to $10M with NIL deals, in 2025-26 [21][22] | $4.3M to $6.6M on average in the five strongest conferences |
| Ticket sales, small | Buffalo, $163K in 2017-18 [23] | $170K at a middling school |
| Ticket sales, large | Memphis, $5.1M in 2017-18 [24] | $5.2M on average in the strongest conference |
| Fee to a visiting school | Louisville paid $85,000 each in 2022-23 [25] | $25K to $105K by size |
| Average program's spending before NIL | $5.8M, from a recruiting guide that gives no source [26] | About $4.3M |

The sources were read as search summaries, not in full, so treat them as rough. Building costs, salaries, travel, sponsors,
booster gifts and ticket price effects are estimates with no source behind them.

[20] [Front Office Sports](https://frontofficesports.com/ncaa-mens-womens-march-madness-conference-unit-pay-out-millions/)
[21] [Opendorse](https://biz.opendorse.com/wp-content/uploads/2026/03/FastBreak_NILTheEvolutionOfCollegeHoops.pdf)
[22] [Sportscasting](https://www.sportscasting.com/news/college-basketball-analyst-says-teams-need-12-million-in-nil-or-more-to-compete/)
[23] Stadium, 2018-19 attendance and ticket series (Mid-American Conference)
[24] [Stadium](https://watchstadium.com/american-athletic-conference-college-basketball-attendance-and-ticket-sales-data-from-2018-19-08-20-2019/)
[25] [On3](https://on3.com/news/louisville-basketball-college-non-conference-schedule-2023-buy-game-guarantees-cal-florida-state)
[26] [Get Recruited](https://getrecruited.cc/programs/mens-basketball/report)

## Injuries (built)

**Decided by the project owner:** injuries have different severities, some linger, a hurt player
can play through some of them at a cost to his ratings, the manager decides whether he does, and
the trainer advises.

Built in `js/injuries.js`; rates and effects are in [features.md](features.md). Over a season
every team follows its trainer. The page lets you bring in a midseason injury report and make each
call yourself. Still to do: carrying these choices through a season you manage, and choosing to
send someone back in during a game.

## Momentum and surprise seasons (built)

**Decided by the project owner:** there is a momentum factor, and in some years some teams
underperform or overperform. Two separate pieces:

- A hidden swing for the whole season that lifts or lowers a team against its talent.
- Momentum that builds or fades with recent results.

Built in `js/form.js`. The season swing has a spread of 1.7 points per 100 possessions and is never shown; the
game only shows how far a team has moved from its preseason rank. Momentum runs 1-99: a win counts by how
unlikely it was, a fifth of it fades each game, and 10 points of it are worth 0.6 points per 100 possessions.
The coach names a captain (the staff picks one otherwise). Good leaders slow the fading of a hot run and
speed up the end of a slump, fully only when they play 20 minutes. Over a season a captain rated 80 was worth about 0.3 wins
more than one rated 20. These sizes are my estimates: one NBA study of 2007-2009 found momentum beyond team quality
(Journal of Quantitative Analysis in Sports 7(3), 2011), and others found none.

**Clutch (built).** Decided by the project owner: a hidden rating for players who can take over the end of games.
It counts only in the last five minutes, or overtime, of a game within five points, where it changes how often
a player gets the ball and how well he shoots, free throws included. About 1 in 45 players rates 70 or more, whatever his
other ratings. No page shows it. The LATE and L-FG columns under Advanced stats, and news when someone scores eight or more
late in a close win, are how a coach finds out.

Agreed: keep both modest so talent still wins out most years. They widen the gap between teams and add
upsets, so re-run the calibration: the spread in season scoring margin and the No. 1 seed checks are
the ones most likely to move.

## Conference moves (built)

**Decided by the project owner:** teams can move between conferences, but it does not happen often. Reshuffles come every 7-10 years, read as a
wave in which several teams move at once, with no movement in between, and moves are based on program performance and location.

**How it works** (`js/realign.js`). Sizes are my estimates.

- A new career's first wave comes after three to eight seasons, then every seven to ten.
- The season before, the inbox says the conferences are talking, and the standings page shows which stronger conferences would take the coach's
  school, and whether its own is losing patience. Whatever that page shows when the season ends is what happens: up to three invitations, or being
  voted out with a choice of two places to go. The coach can turn invitations down.
- Everyone else moves by how well they suit a conference: the gap between their reputation and its members', and the miles to them. Programs that have
  outgrown a league go up, ones far below it drop, and a few move for shorter trips. When sizes don't allow a single move, two teams swap.
- Conferences keep 8 to 14 or 16 teams, because an odd number above 13 doesn't fit the schedule.
- In tests a wave moved 8 to 23 schools. CBS counted nearly 20 programs changing conference in 2023 [27].
- A move changes TV and tournament money, costs and crowds at once. The school keeps 60% of the gain, or covers 60% of the loss.
- Hot rivals in different conferences still play once a year, so a move doesn't end a rivalry by itself.

Not built: exit fees, and new or folding conferences.

[27] [CBS Sports, realignment tracker 2023-24](https://www.cbssports.com/college-basketball/news/conference-realignment-tracker-ranking-top-moves-for-the-2023-2024-college-basketball-season)

## Names

**Decided by the project owner:** no real tournament names in the game. Rounds are Play-In, First
Round, Second Round, Regional Semifinal, Regional Final, National Semifinal and National
Championship. Real names appear only in the calibration report, where it cites real data.

## Open questions

- Whether "roster chaos" (transfer portal, NIL budgets, keeping a team together each spring)
  is the heart of the game. Suggested, not confirmed.
- Whether the game is for friends or a wider release.

## What later features can rely on

- League, team and player objects are plain JSON, so saves can store them as they are.
- The sim (every script before `js/link.js`) is pure: same inputs and seed, same result. A save only needs the seeds.
- `ENGINE_VERSION` must be bumped when a change alters how an old seed plays out.
- Rosters are plain arrays of players with a class year, so the portal and recruiting can
  change them without touching the engine.
