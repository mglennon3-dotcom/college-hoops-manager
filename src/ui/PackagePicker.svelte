<script lang="ts">
  import {
    DEFENSE_IDS, DEFENSES, OFFENSE_IDS, OFFENSES, rankPackages, type DefenseId, type OffenseId, type Team,
  } from '../sim/index.ts';

  let { team, offense = $bindable(), defense = $bindable() }: {
    team: Team; offense: OffenseId | ''; defense: DefenseId | '';
  } = $props();

  const suits = $derived(rankPackages(team));
</script>

<fieldset>
  <legend>{team.school}</legend>
  <label>Offense
    <select bind:value={offense}>
      <option value="">Usual: {OFFENSES[team.packages.offense].name}</option>
      {#each OFFENSE_IDS as id (id)}<option value={id}>{OFFENSES[id].name}</option>{/each}
    </select>
  </label>
  <label>Defense
    <select bind:value={defense}>
      <option value="">Usual: {DEFENSES[team.packages.defense].name}</option>
      {#each DEFENSE_IDS as id (id)}<option value={id}>{DEFENSES[id].name}</option>{/each}
    </select>
  </label>
  <p>Roster best suited to {OFFENSES[suits.offense[0]!].name} and {DEFENSES[suits.defense[0]!].name}.</p>
</fieldset>
