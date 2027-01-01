<script lang="ts">
  import type { GameEvent, GameResult, Team } from '../sim/index.ts';

  let { result, home, away, periodName }: {
    result: GameResult; home: Team; away: Team; periodName: (i: number) => string;
  } = $props();

  const names = $derived(new Map([...home.players, ...away.players].map((p) => [p.id, p.name])));
  const clock = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  function text(e: GameEvent): string {
    const who = names.get(e.playerId)!;
    const other = e.otherId ? names.get(e.otherId) : '';
    switch (e.kind) {
      case 'made2': return `${who} scores${other ? `, assist ${other}` : ''}`;
      case 'made3': return `${who} hits a three${other ? `, assist ${other}` : ''}`;
      case 'miss2': return other ? `${who} blocked by ${other}` : `${who} misses`;
      case 'miss3': return other ? `${who} three blocked by ${other}` : `${who} misses a three`;
      case 'madeFt': return `${who} makes a free throw`;
      case 'missFt': return `${who} misses a free throw`;
      case 'offReb': return `${who} offensive rebound`;
      case 'defReb': return `${who} rebound`;
      case 'turnover': return `${who} turnover${other ? `, stolen by ${other}` : ''}`;
      case 'foul': return `Foul on ${who}${other ? ` (fouled ${other})` : ''}`;
      case 'injury': return `${who} is hurt and leaves the game`;
      case 'offFoul': return `Offensive foul on ${who}`;
    }
  }
</script>

<details class="plays">
  <summary>Play-by-play</summary>
  {#each result.home.byPeriod as _, i}
    <h3>{periodName(i)}</h3>
    <ol>
      {#each (result.events ?? []).filter((e) => e.period === i + 1) as e}
        <li class={{ scoring: e.kind.startsWith('made') }}>
          <span class="clock">{clock(e.clock)}</span>
          <span class="abbr">{(e.side === 'home' ? home : away).abbr}</span>
          <span class="what">{text(e)}</span>
          {#if e.kind.startsWith('made')}<span class="tally">{e.score[1]}–{e.score[0]}</span>{/if}
        </li>
      {/each}
    </ol>
  {/each}
</details>
