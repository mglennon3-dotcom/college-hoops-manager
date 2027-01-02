"use strict";
/**
 * Plays one game and prints the box score.
 *   node tools/game.js --home bramfell --away wrengate --seed 7
 * Leave out a team or the seed and one is picked for you.
 */
const { parseArgs } = require("util");
const { generateLeague, POSITION_NAMES, simulateGame } = require("./load.js");
const { values: a } = parseArgs({
  options: {
    home: { type: 'string' }, away: { type: 'string' }, seed: { type: 'string' },
    league: { type: 'string', default: '1' }, neutral: { type: 'boolean', default: false },
  },
});
const league = generateLeague(a.league);
const any = () => league.teams[Math.floor(Math.random() * league.teams.length)].id;
const find = (id) => {
  const team = league.teams.find((t) => t.id === id);
  if (!team)
    throw new Error(`No team called "${id}". Ids look like "${league.teams[0].id}".`);
  return team;
};
const home = find(a.home ?? any());
let awayId = a.away ?? any();
while (!a.away && awayId === home.id)
  awayId = any();
const away = find(awayId);
const seed = a.seed ?? String(Math.floor(Math.random() * 1e9));
const g = simulateGame(home, away, { seed, neutral: a.neutral, skills: true, spots: true, share: true, roles: true, tactics: true });
console.log(`${away.school} ${g.away.score}, ${home.school} ${g.home.score}${g.overtimes ? ` (${g.overtimes}OT)` : ''}   seed ${seed}`);
for (const [team, box] of [[away, g.away], [home, g.home]]) {
  console.log(`\n${team.school} ${team.nickname}   ${box.byPeriod.join(' + ')} = ${box.score}`);
  console.table(Object.fromEntries(box.players.filter((p) => p.seconds > 0).map((p) => [
    `${p.name} (${POSITION_NAMES[p.position]})`,
    {
      MIN: Math.round(p.seconds / 60), PTS: p.pts, FG: `${p.fgm}-${p.fga}`, '3PT': `${p.tpm}-${p.tpa}`,
      FT: `${p.ftm}-${p.fta}`, REB: p.orb + p.drb, AST: p.ast, STL: p.stl, BLK: p.blk, TO: p.tov, PF: p.pf,
    },
  ])));
}
