<script lang="ts">
  import { POSITION_NAMES, type Team, type TeamBox } from '../sim/index.ts';

  let { box, team }: { box: TeamBox; team: Team } = $props();

  const rows = $derived(
    box.players.filter((p) => p.seconds > 0)
      .sort((a, b) => Number(b.started) - Number(a.started)
        || (a.started ? a.position - b.position : b.seconds - a.seconds)),
  );
  const benched = $derived(box.players.length - rows.length);
  const t = $derived(box.totals);
  const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
  const pct = (m: number, a: number): string => (a ? `${Math.round((100 * m) / a)}%` : '–');
</script>

<section class="box">
  <h2><i style:background={team.color}></i>{team.school} {team.nickname}</h2>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users need to scroll it) -->
  <div class="scroll" role="region" aria-label="{team.school} box score" tabindex="0">
    <table>
      <thead>
        <tr>
          <th scope="col">Player</th>
          <th scope="col"><abbr title="Minutes">MIN</abbr></th>
          <th scope="col"><abbr title="Points">PTS</abbr></th>
          <th scope="col"><abbr title="Field goals">FG</abbr></th>
          <th scope="col"><abbr title="Three-pointers">3PT</abbr></th>
          <th scope="col"><abbr title="Free throws">FT</abbr></th>
          <th scope="col"><abbr title="Offensive rebounds">OR</abbr></th>
          <th scope="col"><abbr title="Rebounds">REB</abbr></th>
          <th scope="col"><abbr title="Assists">AST</abbr></th>
          <th scope="col"><abbr title="Steals">STL</abbr></th>
          <th scope="col"><abbr title="Blocks">BLK</abbr></th>
          <th scope="col"><abbr title="Turnovers">TO</abbr></th>
          <th scope="col"><abbr title="Personal fouls">PF</abbr></th>
          <th scope="col"><abbr title="Team scoring margin while on the floor">+/−</abbr></th>
        </tr>
      </thead>
      <tbody>
        {#each rows as p, i (p.playerId)}
          <tr class={{ 'first-bench': !p.started && rows[i - 1]?.started }}>
            <th scope="row">{p.name} <small>{POSITION_NAMES[p.position]}</small></th>
            <td>{p.seconds < 30 ? '<1' : Math.round(p.seconds / 60)}</td>
            <td class="pts">{p.pts}</td>
            <td>{p.fgm}-{p.fga}</td>
            <td>{p.tpm}-{p.tpa}</td>
            <td>{p.ftm}-{p.fta}</td>
            <td>{p.orb}</td>
            <td>{p.orb + p.drb}</td>
            <td>{p.ast}</td>
            <td>{p.stl}</td>
            <td>{p.blk}</td>
            <td>{p.tov}</td>
            <td>{p.pf}</td>
            <td>{signed(p.plusMinus)}</td>
          </tr>
        {/each}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Team</th>
          <td></td>
          <td class="pts">{t.pts}</td>
          <td>{t.fgm}-{t.fga}<br /><small>{pct(t.fgm, t.fga)}</small></td>
          <td>{t.tpm}-{t.tpa}<br /><small>{pct(t.tpm, t.tpa)}</small></td>
          <td>{t.ftm}-{t.fta}<br /><small>{pct(t.ftm, t.fta)}</small></td>
          <td>{t.orb}</td>
          <td>{t.orb + t.drb}</td>
          <td>{t.ast}</td>
          <td>{t.stl}</td>
          <td>{t.blk}</td>
          <td>{t.tov}</td>
          <td>{t.pf}</td>
          <td></td>
        </tr>
      </tfoot>
    </table>
  </div>
  {#if benched}<p class="dnp">{benched} did not play.</p>{/if}
</section>
