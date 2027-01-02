"use strict";
/* November tournaments: eight teams, three days, three games each, on a neutral floor. They're ordinary regular-season games.
   state.events is [{id, name, state, tier, day, teams: [8 team ids by seed], round, next: [[a, b, label]], places: {team id: 1-8}, champion}]. */
const EARLY = {
  rounds: ['First Round', 'Second Round', 'Final Day'],
  /** [name, state]. The first ones are the biggest. `tiers` is where in the country's ranking each draws its teams from, and how many events there are of each. */
  names: [['Coral Bay Classic', 'FL'], ['Desert Star Invitational', 'NV'], ['Lighthouse Classic', 'SC'], ['Red Mesa Shootout', 'AZ'], ['Gulf Breeze Invitational', 'AL'], ['Timberline Classic', 'CO'], ['Harbor Lights Invitational', 'MA'], ['Palm Court Challenge', 'CA'],
    ['Riverbend Shootout', 'MO'], ['Snowcap Classic', 'UT'], ['Prairie Wind Invitational', 'KS'], ['Ironbridge Classic', 'PA'], ['Blue Lantern Classic', 'TN'], ['Lakeshore Invitational', 'MI'], ['Cypress Shootout', 'LA'], ['Evergreen Challenge', 'WA']],
  tiers: [[2, 0, 50], [4, 15, 130], [10, 60, 360]], days: [[21, 24], [14, 26], [11, 27]], noise: 2.5,
  /** Fan interest for winning one, by tier. */
  interest: [5, 4, 3],
};
/** Draws up the year's events. `mine` is {teamId, event}: an event id to play in, or null to stay home. Leaves a team alone that isn't asked for. */
function makeEvents(league, seed, strength, mine = null) {
  const rng = new Rng(`events|${seed}`), ranked = [...league.teams].map((t) => [t, strength.get(t.id) + rng.normal(0, EARLY.noise)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]), used = new Set(mine ? [mine.teamId] : []), out = []; let n = 0;
  for (const [tier, [count, from, to]] of EARLY.tiers.entries()) for (let i = 0; i < count; i++) {
    const [name, state] = EARLY.names[n++], id = slug(name), teams = mine?.event === id ? [league.teams.find((t) => t.id === mine.teamId)] : [], start = rng.int(...EARLY.days[tier]);
    for (const t of rng.shuffle(ranked.slice(from, to))) { if (teams.length === 8) break; if (used.has(t.id) || teams.some((x) => x.conferenceId === t.conferenceId)) continue; used.add(t.id); teams.push(t); }
    if (teams.length < 8) { for (const t of teams) if (t.id !== mine?.teamId) used.delete(t.id); continue; }
    const s = teams.sort((a, b) => strength.get(b.id) - strength.get(a.id)).map((t) => t.id);
    out.push({ id, name, state, tier: tier + 1, day: start, teams: s, round: 0, next: [[s[0], s[7]], [s[3], s[4]], [s[1], s[6]], [s[2], s[5]]].map((p) => [...p, EARLY.rounds[0]]), places: {}, champion: null });
  }
  return out;
}
/** The best country-wide rank an event usually draws from: teams ranked no worse than this are welcome. */
const eventLimit = (i) => EARLY.tiers[i < 2 ? 0 : i < 6 ? 1 : 2][2];
const eventFixtures = (e) => e.next.map(([a, b, label]) => ({ home: a, away: b, neutral: true, day: e.day + e.round, kind: 'nonconference', event: e.id, round: label }));
/** After a day's games: winners meet winners and losers meet losers. Returns the next day's fixtures. */
function advanceEvents(events, games) {
  const out = [];
  for (const e of events ?? []) {
    const played = e.next.map(([a, b]) => games.find((g) => g.event === e.id && g.home === a && g.away === b)); if (e.champion || played.some((g) => !g)) continue;
    const won = played.map((g) => (g.homeScore > g.awayScore ? g.home : g.away)), lost = played.map((g, i) => (won[i] === g.home ? g.away : g.home)); e.round++;
    if (e.round === 1) e.next = [[won[0], won[1], 'Semifinal'], [won[2], won[3], 'Semifinal'], [lost[0], lost[1], 'Consolation'], [lost[2], lost[3], 'Consolation']];
    else if (e.round === 2) e.next = [[won[0], won[1], 'Championship'], [lost[0], lost[1], 'Third place'], [won[2], won[3], 'Fifth place'], [lost[2], lost[3], 'Seventh place']];
    else { e.next = []; won.forEach((id, i) => { e.places[id] = 2 * i + 1; e.places[lost[i]] = 2 * i + 2; }); e.champion = won[0]; continue; }
    out.push(...eventFixtures(e));
  }
  return out;
}
/** Games a team still has coming in its event that aren't on the calendar yet. */
function eventGamesLeft(state, teamId) { const e = (state.events ?? []).find((x) => x.teams.includes(teamId)); return !e || e.champion ? 0 : Math.max(0, 2 - e.round); }
