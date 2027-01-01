<script lang="ts">
  import {
    DEFENSES, ENGINE_VERSION, generateLeague, matchup, OFFENSES, simulateGame,
    type DefenseId, type GameResult, type OffenseId, type Packages, type Side, type Team,
  } from '../sim/index.ts';
  import Box from './Box.svelte';
  import PackagePicker from './PackagePicker.svelte';
  import Plays from './Plays.svelte';
  import Staff from './Staff.svelte';
  import TeamPicker from './TeamPicker.svelte';
  import TeamStats from './TeamStats.svelte';
  import { cleanSeed, fromQuery, toQuery, type Matchup } from './link.ts';

  // One fixed league for now, so links only need team names and a game seed.
  const league = generateLeague('1');
  const teams = new Map(league.teams.map((t) => [t.id, t]));
  const ids = new Set(teams.keys());

  const hadQuery = new URLSearchParams(location.search).has('home');
  const linked = fromQuery(location.search, ids);
  const randomId = (): string => league.teams[Math.floor(Math.random() * league.teams.length)]!.id;

  let home = $state(linked?.home ?? league.conferences[0]!.teamIds[0]!);
  let away = $state(linked?.away ?? league.conferences[0]!.teamIds[1]!);
  let seed = $state(linked?.seed ?? '');
  let neutral = $state(linked?.neutral ?? false);
  let homeOffense = $state<OffenseId | ''>(linked?.homePackages.offense ?? '');
  let homeDefense = $state<DefenseId | ''>(linked?.homePackages.defense ?? '');
  let awayOffense = $state<OffenseId | ''>(linked?.awayPackages.offense ?? '');
  let awayDefense = $state<DefenseId | ''>(linked?.awayPackages.defense ?? '');
  let notice = $state(
    hadQuery && !linked ? 'That link doesn’t name a game we can play. Pick two teams below.'
      : linked && linked.version !== ENGINE_VERSION
        ? 'This link was made with a different version of the game, so the result may not match what was shared.'
        : '',
  );
  let played = $state.raw<{ matchup: Matchup; result: GameResult } | null>(linked ? run(linked) : null);
  let copied = $state('');

  const same = $derived(home === away);
  const chosen = (offense: OffenseId | '', defense: DefenseId | ''): Partial<Packages> =>
    ({ ...(offense && { offense }), ...(defense && { defense }) });
  const homePackages = $derived(chosen(homeOffense, homeDefense));
  const awayPackages = $derived(chosen(awayOffense, awayDefense));
  const edges = $derived(([[away, awayPackages, home, homePackages], [home, homePackages, away, awayPackages]] as const)
    .map(([us, mine, them, theirs]) => {
      const team = teams.get(us)!;
      const offense = mine.offense ?? team.packages.offense;
      const defense = theirs.defense ?? teams.get(them)!.packages.defense;
      const verdict = ['a bad matchup', 'an even matchup', 'a good matchup'][matchup(offense, defense) + 1]!;
      return `${team.school}’s ${OFFENSES[offense].name} against ${DEFENSES[defense].name}: ${verdict}.`;
    }));
  const r = $derived(played?.result);
  const homeTeam = $derived(played && teams.get(played.matchup.home)!);
  const awayTeam = $derived(played && teams.get(played.matchup.away)!);

  function run(m: Matchup): { matchup: Matchup; result: GameResult } {
    const result = simulateGame(teams.get(m.home)!, teams.get(m.away)!, {
      seed: m.seed, neutral: m.neutral, log: true,
      packages: { home: m.homePackages, away: m.awayPackages },
    });
    return { matchup: m, result };
  }

  function play(newSeed: string): void {
    if (same) return;
    seed = cleanSeed(newSeed) || String(Math.floor(Math.random() * 1e9));
    const game = { home, away, seed, neutral, version: ENGINE_VERSION, homePackages, awayPackages };
    played = run(game);
    notice = '';
    copied = '';
    history.pushState(null, '', toQuery(game));
  }

  function onpopstate(): void {
    const m = fromQuery(location.search, ids);
    notice = '';
    copied = '';
    if (!m) { played = null; return; }
    ({ home, away, seed, neutral } = m);
    homeOffense = m.homePackages.offense ?? '';
    homeDefense = m.homePackages.defense ?? '';
    awayOffense = m.awayPackages.offense ?? '';
    awayDefense = m.awayPackages.defense ?? '';
    played = run(m);
  }

  function usual(): void {
    homeOffense = awayOffense = '';
    homeDefense = awayDefense = '';
  }

  function shuffle(): void {
    usual();
    home = randomId();
    do away = randomId(); while (away === home);
  }

  function swap(): void {
    [home, away] = [away, home];
    [homeOffense, awayOffense] = [awayOffense, homeOffense];
    [homeDefense, awayDefense] = [awayDefense, homeDefense];
  }

  async function copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(location.href);
      copied = 'Link copied';
    } catch {
      copied = 'Couldn’t copy. Use the address bar instead.';
    }
  }

  const periodName = (i: number): string => (i < 2 ? ['1st', '2nd'][i]! : i === 2 ? 'OT' : `OT${i - 1}`);
  const sides = $derived<[Side, Team][]>(homeTeam && awayTeam ? [['away', awayTeam], ['home', homeTeam]] : []);
</script>

<svelte:window {onpopstate} />

<header>
  <h1>College Hoops Manager</h1>
  <p>Pick two teams and play a game. Every school and player here is invented.</p>
</header>

<main>
  <form onsubmit={(e) => { e.preventDefault(); play(''); }}>
    <TeamPicker {league} label={neutral ? 'Team A' : 'Away'} bind:value={away} />
    <TeamPicker {league} label={neutral ? 'Team B' : 'Home'} bind:value={home} />
    <div class="options">
      <label class="check"><input type="checkbox" bind:checked={neutral} /> Neutral floor</label>
      <button type="button" class="quiet" onclick={swap}>Swap</button>
      <button type="button" class="quiet" onclick={shuffle}>Random teams</button>
    </div>
    <div class="go">
      <button type="submit" class="primary" disabled={same}>Play game</button>
    </div>
    <details class="packages">
      <summary>Offense and defense</summary>
      <div>
        <PackagePicker team={teams.get(away)!} bind:offense={awayOffense} bind:defense={awayDefense} />
        <PackagePicker team={teams.get(home)!} bind:offense={homeOffense} bind:defense={homeDefense} />
      </div>
      {#if !same}{#each edges as edge (edge)}<p>{edge}</p>{/each}{/if}
    </details>
    <details class="seed">
      <summary>Replay a seed</summary>
      <div>
        <label>Seed <input type="text" bind:value={seed} maxlength="40" autocomplete="off" /></label>
        <button type="button" disabled={same || !seed.trim()} onclick={() => play(seed)}>Play this seed</button>
      </div>
      <p>The same teams, packages, floor and seed always give the same game.</p>
    </details>
    {#if same}<p class="error" role="alert">Pick two different teams.</p>{/if}
  </form>

  {#if notice}<p class="notice" role="status">{notice}</p>{/if}

  {#if r && homeTeam && awayTeam}
    <section class="score" aria-label="Final score">
      <table>
        <thead>
          <tr>
            <th scope="col">Final{r.overtimes ? ` (${r.overtimes > 1 ? r.overtimes : ''}OT)` : ''}</th>
            {#each r.home.byPeriod as _, i}<th scope="col">{periodName(i)}</th>{/each}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {#each sides as [side, team] (side)}
            <tr class={{ won: r[side].score > r[side === 'home' ? 'away' : 'home'].score }}>
              <th scope="row">
                <i style:background={team.color}></i>
                <span class="full">{team.school} {team.nickname}</span><span class="short">{team.school}</span>
              </th>
              {#each r[side].byPeriod as p}<td>{p}</td>{/each}
              <td class="total">{r[side].score}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="share">
        <button type="button" onclick={copyLink}>Copy link to this game</button>
        <span role="status">{copied}</span>
      </p>
    </section>

    {#each sides as [side, team] (side)}<Box box={r[side]} {team} />{/each}
    <Staff teams={[awayTeam, homeTeam]} />
    <TeamStats result={r} home={homeTeam} away={awayTeam} />
    <Plays result={r} home={homeTeam} away={awayTeam} {periodName} />
  {/if}
</main>
