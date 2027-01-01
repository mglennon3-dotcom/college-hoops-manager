<script lang="ts">
  import { ACTIVE_STAFF_RATINGS, STAFF_JOBS, STAFF_LABELS, STAFF_RATINGS, type StaffJob, type Team } from '../sim/index.ts';

  let { teams }: { teams: Team[] } = $props();

  const words = (key: string): string => {
    const text = key.replace(/([A-Z])/g, ' $1').toLowerCase();
    return text[0]!.toUpperCase() + text.slice(1);
  };
  const summary = (team: Team, job: StaffJob): string => {
    const { name, experience, salary } = team.staff[job];
    return `${name}, ${experience} ${experience === 1 ? 'year' : 'years'}, $${Math.round(salary / 1000)}k`;
  };
  const ratings = (team: Team, job: StaffJob): { key: string; label: string; value: number; idle: boolean }[] => {
    const values = team.staff[job].ratings as Record<string, number>;
    return STAFF_RATINGS[job].map((key) => ({
      key, label: words(key), value: values[key]!, idle: !ACTIVE_STAFF_RATINGS.has(`${job}.${key}`),
    }));
  };
</script>

<details class="staff">
  <summary>Coaching staffs</summary>
  <p>Ratings run from 1 to 99, and 50 is average. Ratings marked * don’t affect games yet.</p>
  <div class="staffs">
    {#each teams as team (team.id)}
      <div>
        <h3>{team.school}</h3>
        {#each STAFF_JOBS as job (job)}
          <h4>{STAFF_LABELS[job]}</h4>
          <p>{summary(team, job)}</p>
          <dl>
            {#each ratings(team, job) as r (r.key)}
              <div><dt>{r.label}{r.idle ? '*' : ''}</dt><dd>{r.value}</dd></div>
            {/each}
          </dl>
        {/each}
      </div>
    {/each}
  </div>
</details>
