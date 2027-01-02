# The Program

A men's college basketball game in the browser. Every school, conference and player is invented.

You're the head coach. Choose any of 360 programs, take over before the first game, and set the
lineup, playing time, offense, defense and style. Play one game at a time or sim a week, a month or to
the next milestone, through conference tournaments and three postseason tournaments.

Coach a game live from the bench (subs, timeouts, packages, style, fouling on purpose) or sim it.

Fans come or stay away depending on results, and your arena sets how much playing at home helps.

Some teams surprise every year. Winning when you shouldn't builds momentum, and a good captain keeps it going.
A few players have a hidden gift for the end of close games; watch the late-game stats to find them.

Players have archetypes such as Floor General, Slasher or Rim Protector. Each suits some offenses and defenses, and some
players bring out the best in each other.

Players grow at their own pace, mostly over the summer, and sometimes don't. Seniors graduate, and a new class arrives each year.
Scouts only estimate potential, so some five-stars bust and some two-stars become stars.

Players care about different things and tell you when they're unhappy. Each spring some head for the draft or the transfer portal,
and you can try to talk them out of it.

You run the program's money too: ticket prices, a NIL budget, building work, a sponsor, the school's goal for the season, and
boosters who each want something different.

Recruit high school players from around the country, scout travel ball tournaments, chase your state's Mr. Basketball, and sign transfers when
the portal opens. Each one cares about different things. Rivalries heat up and cool off with what happens between schools.

Hire, extend and fire your assistants. Some get better every year, and bigger schools notice.

Every seven to ten years the conferences reshuffle. Win enough and a bigger one may invite you.

Play people out of position, and teach them new ones.

A national pregame show picks a big game every week, and recruits visit for a home game you choose. Wait too long and someone else may host him first.

Your school judges you every year. Win and bigger schools call. Lose and you’ll be looking for work.

Play in a November tournament, and choose your own non-conference opponents before the season.

Buzzer-beaters, court storming, feuds, senior night and old grudges happen along the way.

The History tab keeps every pro draft, the season awards, your record and your players’ career totals.

Every school has an academic rating. Demanding ones draw players who care about their education, and find it harder to keep them eligible.

The decisions behind all of this are in
[docs/design-notes.md](docs/design-notes.md).

## Play it

Open the GitHub Pages address for this repository: <https://mglennon3-dotcom.github.io/college-hoops-manager/>.
**Careers** are saved in the browser's IndexedDB on that device after every sim and change. Export a save
from the Saves page to back it up or move it to another device, and import it on the careers screen.

**Exhibition games** between any two teams have their own links: the address bar holds the teams, packages,
injuries, floor and seed, so a link replays the same game on any device.

Running locally: any static server works, for example `python3 -m http.server 8000` in this folder, then
open <http://localhost:8000>.

## How it is put together

No build step and nothing to install. `index.html` loads `app.css` and the scripts in `js/`, in order.
GitHub Pages serves the main branch as it is, so pushing to main publishes.

| File | What it holds |
|---|---|
| `js/util.js` | Shared helpers, seeded random numbers, and a description of the main data |
| `js/rules.js` | Rules of the sport (halves, shot clock, bonus, fouls, overtime) and the numbers that shape play |
| `js/names.js` | Word lists for schools, nicknames and players |
| `js/packages.js` | Offenses and defenses, matchups, lineup fit |
| `js/staff.js` | Coaching staffs |
| `js/injuries.js` | Injuries, recovery, playing hurt, the trainer's advice |
| `js/league.js` | Builds the league |
| `js/engine.js` | Plays a game |
| `js/arena.js` | Arenas, crowds, weight rooms, medical centers and building work |
| `js/form.js` | Season surprises, momentum and captains |
| `js/skills.js` | Archetypes, physical and mental ratings, teammate chemistry |
| `js/spots.js` | Comfort at each position, who plays where, learning a new one |
| `js/growth.js` | Growth, potential, stars, redshirts and new classes |
| `js/academics.js` | Schools’ academics, grades and who can’t play |
| `js/people.js`, `js/portal.js` | Happiness, and the draft and transfers each spring |
| `js/events.js`, `js/scheduling.js` | November tournaments, and choosing your opponents |
| `js/season.js` | Ratings, schedule, tournaments, and a season that plays a day at a time |
| `js/link.js` | Links that replay an exhibition game |
| `js/career.js` | Careers: choosing a program, orders, simming, lineups, stats, save versions |
| `js/talks.js` | Talks with your players, promises and spring decisions |
| `js/money.js`, `js/boosters.js` | Your program's books, NIL deals, sponsors, and boosters |
| `js/recruits.js`, `js/recruiting.js` | The map, recruiting classes and how recruits decide; your board, scouting, offers and the portal |
| `js/hiring.js` | Staff contracts, candidates, hiring and firing |
| `js/history.js` | The record book: drafts, awards, your players’ totals |
| `js/gameday.js` | The pregame show, and recruits’ visits |
| `js/jobs.js` | Your job, offers from other schools, and your coaching tree |
| `js/stories.js` | Storylines |
| `js/realign.js` | Conference moves |
| `js/rivals.js` | Rivalries |
| `js/character.js` | Recruits’ stories, who they listen to, clubs, rival coaches, changes of heart, and your name as a coach |
| `js/save.js` | Saving careers in the browser |
| `js/ui.js` | Exhibition page, box scores, and drawing the page |
| `js/pages.js` | The career screens |
| `js/recruitpages.js` | The recruiting pages |
| `js/sorting.js` | Sorting tables by tapping a column |
| `js/links.js` | Makes team and player names into links, and the page for players who have left |
| `js/live.js` | Coaching a game from the bench |
| `js/main.js` | What the buttons do |

Everything up to `season.js` never touches the page or unseeded random numbers, so the same seed gives
the same result everywhere. If a change alters how an old seed plays out, bump `ENGINE_VERSION` in
`js/util.js`; links made before then say the result may differ. If the shape of a career changes, raise
`SAVE_VERSION` in `js/career.js` and add a step to `MIGRATIONS`, so old saves still open.
Raise `BUILD` in `js/pages.js` with every push; it shows on the opening screens.

## Tools

These need only Node (22 or newer). Run the tests before pushing.

```sh
node --test tools/test/*.test.js   # tests, about 15 seconds
node tools/game.js                 # one game in the terminal (--home ID --away ID --seed 7)
node tools/season.js --seed 3      # one season in the terminal
node tools/calibrate.js            # 100 seasons against real numbers; writes docs/calibration.md
node tools/packages.js             # every offense against every defense; writes docs/packages.md
node tools/compare.js              # what packages, staff and injuries change; writes docs/features.md
node tools/years.js                # leagues over many years: growth and star outcomes; writes docs/growth.md
```

How close the game is to real Division I basketball, including where it misses, is in
[docs/calibration.md](docs/calibration.md).
