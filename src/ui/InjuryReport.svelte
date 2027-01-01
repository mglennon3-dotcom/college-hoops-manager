<script lang="ts">
  import { midseasonReport, POSITION_NAMES, trainerAdvice, type HealthStatus, type Player, type Team } from '../sim/index.ts';

  let { team, report, decisions = $bindable() }: {
    team: Team; report: string; decisions: Record<string, boolean>;
  } = $props();

  const toRow = (player: Player, status: HealthStatus) => {
    const advice = trainerAdvice(team, player, status, 0);
    return { player, status, advice, plays: decisions[player.id] ?? advice.play };
  };
  const rows = $derived.by(() => {
    const health = midseasonReport(team, report);
    return team.players.flatMap((player) => {
      const status = health.status(player.id, 0);
      return status ? [toRow(player, status)] : [];
    });
  });
  const wait = (days: number): string =>
    days > 150 ? 'out for the season' : days > 10 ? `about ${Math.round(days / 7)} weeks left` : `${days} ${days === 1 ? 'day' : 'days'} left`;
  const about = (risk: number): string => (risk < 0.01 ? 'under 1%' : `about ${Math.round(100 * risk)}%`);
</script>

<fieldset>
  <legend>{team.school}</legend>
  {#if rows.length === 0}<p>Nobody is hurt.</p>{/if}
  <ul class="report">
    {#each rows as { player, status, advice, plays } (player.id)}
      <li>
        <strong>{player.name}</strong> {POSITION_NAMES[player.position]}, {player.overall} overall
        <p>
          {status.injury.kind}, {status.lingering ? 'back, but it could flare up' : wait(status.daysLeft)}
        </p>
        {#if status.canPlay}
          <p>
            Playing costs him {status.penalty} {status.penalty === 1 ? 'point' : 'points'} off every skill. The trainer puts
            the chance of hurting it again at {about(advice.risk)} and says: <strong>{advice.play ? 'play him' : 'sit him'}</strong>.
          </p>
          <div class="options" role="radiogroup" aria-label="{player.name}: play or sit">
            <label><input type="radio" name="hurt-{player.id}" checked={plays} onchange={() => { decisions = { ...decisions, [player.id]: true }; }} /> Play</label>
            <label><input type="radio" name="hurt-{player.id}" checked={!plays} onchange={() => { decisions = { ...decisions, [player.id]: false }; }} /> Sit</label>
          </div>
        {:else}
          <p>Can’t play.</p>
        {/if}
      </li>
    {/each}
  </ul>
</fieldset>
