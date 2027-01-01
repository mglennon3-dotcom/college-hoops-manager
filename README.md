# College Hoops Manager

A men's college basketball management game for the browser. Every school, conference and
player is invented. There is no server: everything runs on the player's own machine.

**So far:** a possession-by-possession game simulation, a fictional league of 360 teams in 32
conferences, offensive and defensive packages, coaching staffs, injuries, full seasons ending in a 68-team
tournament, and a page that plays any two teams and shows the box score. Recruiting, the transfer portal and the rest come later; decisions
already made about them are in [docs/design-notes.md](docs/design-notes.md).

## Run it

Needs Node 22.18 or newer.

```sh
npm install
npm run dev         # the web page
npm test            # tests
npm run check       # type checks
npm run game        # one game in the terminal (-- --home ID --away ID --seed 7)
npm run season      # one season in the terminal (-- --seed 3)
npm run packages    # how every offense does against every defense; writes docs/packages.md
npm run compare     # what packages, staff and injuries change; writes docs/features.md
npm run calibrate   # 100 seasons against real numbers, a minute or two; writes docs/calibration.md
```

How close the simulation is to real Division I basketball, including where it misses, is in
[docs/calibration.md](docs/calibration.md).

## Share a game

The address bar holds the teams, the floor and the seed, so a link replays the same game on
any machine. If the engine has changed since the link was made, the page says so.

## Put it online

The workflow in `.github/workflows/ci.yml` tests every push. It deploys `main` to GitHub Pages
once Pages is enabled, and skips that step until then.

1. On a free GitHub plan, Pages only works for public repositories: **Settings → General →
   Danger Zone → Change visibility**. This makes the code and its history public. Paid plans
   can keep the repository private.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**. With "Deploy from a
   branch" GitHub also publishes the raw source, which shows up as a blank page.
3. **Actions → Test and deploy → Run workflow** on `main`.

The game will be at `https://<owner>.github.io/college-hoops-manager/`.

## Layout

| Path | What it is |
|---|---|
| `src/sim` | The simulation. Pure TypeScript with no browser or Node access and no unseeded randomness. |
| `src/sim/rules.ts` | Rules of the sport: halves, shot clock, bonus, foul limit, overtime. |
| `src/sim/tuning.ts` | Numbers that shape play. Change them, then run the calibration. |
| `src/ui` | The Svelte page. |
| `cli` | Terminal commands and the calibration targets with their sources. |

If a change alters how an old seed plays out, bump `ENGINE_VERSION` in `src/sim/index.ts`. A
test fails to remind you.
