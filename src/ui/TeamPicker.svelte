<script lang="ts">
  import type { League } from '../sim/index.ts';

  let { league, label, value = $bindable() }: { league: League; label: string; value: string } = $props();

  const teams = $derived(new Map(league.teams.map((t) => [t.id, t])));
  const sorted = $derived(league.conferences.map((c) => ({
    ...c,
    teams: c.teamIds.map((id) => teams.get(id)!).sort((a, b) => a.school.localeCompare(b.school)),
  })));
</script>

<label class="picker">
  <span>{label}</span>
  <select bind:value>
    {#each sorted as c (c.id)}
      <optgroup label={c.name}>
        {#each c.teams as t (t.id)}<option value={t.id}>{t.school} {t.nickname}</option>{/each}
      </optgroup>
    {/each}
  </select>
</label>
