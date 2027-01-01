<script lang="ts">
  import type { GameInjury, GameResult, Team } from '../sim/index.ts';

  let { result, teams, periodName }: {
    result: GameResult; teams: Team[]; periodName: (i: number) => string;
  } = $props();

  const school = (id: string): string => teams.find((t) => t.id === id)!.school;
  const outcome = (i: GameInjury): string =>
    i.severity === 'knock' ? 'only a knock'
      : i.severity === 'season' ? 'out for the season'
      : i.days > 10 ? `out about ${Math.round(i.days / 7)} weeks`
      : `out ${i.days} ${i.days === 1 ? 'day' : 'days'}`;
</script>

{#if result.injuries.length}
  <section>
    <h2>Injuries in this game</h2>
    {#each result.injuries as i (i.playerId + i.period + i.clock)}
      <p>
        <strong>{i.name}</strong>, {school(i.teamId)}: {i.kind}, {outcome(i)}
        ({periodName(i.period - 1)}, {Math.floor(i.clock / 60)}:{String(i.clock % 60).padStart(2, '0')})
      </p>
    {/each}
  </section>
{/if}
