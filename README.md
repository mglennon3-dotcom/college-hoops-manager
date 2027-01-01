# College Hoops Manager

A men's college basketball game in the browser. Every school, conference and player is invented.

**So far:** a possession-by-possession game simulation with offensive and defensive packages, coaching
staffs and injuries; a league of 360 teams in 32 conferences; full seasons ending in a 68-team
tournament; and a page that plays any two teams and shows the box score. Coaching a school through a
career comes next. Decisions already made are in [docs/design-notes.md](docs/design-notes.md).

## Play it

Open the GitHub Pages address for this repository: <https://mglennon3-dotcom.github.io/college-hoops-manager/>.
The address bar holds the teams, packages, injuries, floor and seed, so a link replays the same game on
any device.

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
| `js/season.js` | Ratings, schedule, tournaments, seasons |
| `js/link.js` | Links that replay a game |
| `js/ui.js`, `js/main.js` | What the page shows, and what its buttons do |

Everything up to `season.js` never touches the page or unseeded random numbers, so the same seed gives
the same result everywhere. If a change alters how an old seed plays out, bump `ENGINE_VERSION` in
`js/util.js`; links made before then say the result may differ.

## Tools

These need only Node (22 or newer). Run the tests before pushing.

```sh
node --test tools/test/*.test.js   # tests, about 15 seconds
node tools/game.js                 # one game in the terminal (--home ID --away ID --seed 7)
node tools/season.js --seed 3      # one season in the terminal
node tools/calibrate.js            # 100 seasons against real numbers; writes docs/calibration.md
node tools/packages.js             # every offense against every defense; writes docs/packages.md
node tools/compare.js              # what packages, staff and injuries change; writes docs/features.md
```

How close the game is to real Division I basketball, including where it misses, is in
[docs/calibration.md](docs/calibration.md).
