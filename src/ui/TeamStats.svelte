<script lang="ts">
  import type { GameResult, Team, TeamBox } from '../sim/index.ts';

  let { result, home, away }: { result: GameResult; home: Team; away: Team } = $props();

  const pct = (x: number): string => (Number.isFinite(x) ? `${(100 * x).toFixed(1)}%` : '–');
  const stats: [string, (us: TeamBox, them: TeamBox) => string][] = [
    ['Possessions', (u) => String(u.possessions)],
    ['Points per possession', (u) => (u.score / u.possessions).toFixed(2)],
    ['Effective field goal %', (u) => pct((u.totals.fgm + 0.5 * u.totals.tpm) / u.totals.fga)],
    ['Turnover rate', (u) => pct(u.totals.tov / u.possessions)],
    ['Offensive rebound rate', (u, o) => pct(u.totals.orb / (u.totals.orb + o.totals.drb))],
    ['Free throws per shot', (u) => (u.totals.fta / u.totals.fga).toFixed(2)],
  ];
</script>

<section class="team-stats">
  <h2>Team comparison</h2>
  <table>
    <thead><tr><td></td><th scope="col">{away.school}</th><th scope="col">{home.school}</th></tr></thead>
    <tbody>
      {#each stats as [label, f] (label)}
        <tr>
          <th scope="row">{label}</th>
          <td>{f(result.away, result.home)}</td>
          <td>{f(result.home, result.away)}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</section>
