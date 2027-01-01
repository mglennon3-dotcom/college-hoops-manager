"use strict";
/* Links that replay a game exactly. A matchup is {home, away, seed, neutral, version, homePackages, awayPackages,
   report (names the injury report, empty for healthy teams), decisions (player id -> true to play hurt, false to sit)}. */
const MAX_SEED = 40;
const cleanSeed = (text) => text.trim().slice(0, MAX_SEED);
function toQuery(m) {
  const q = new URLSearchParams({ home: m.home, away: m.away, seed: m.seed });
  if (m.neutral)
    q.set('neutral', '1');
  for (const [side, p] of [['h', m.homePackages], ['a', m.awayPackages]]) {
    if (p.offense)
      q.set(`${side}o`, p.offense);
    if (p.defense)
      q.set(`${side}d`, p.defense);
  }
  if (m.report) {
    q.set('ir', m.report);
    for (const [key, play] of [['play', true], ['sit', false]]) {
      const ids = Object.keys(m.decisions).filter((id) => m.decisions[id] === play).sort();
      if (ids.length)
        q.set(key, ids.join(','));
    }
  }
  q.set('v', String(m.version));
  return `?${q}`;
}
function linkPackages(q, side) {
  const offense = q.get(`${side}o`) ?? '';
  const defense = q.get(`${side}d`) ?? '';
  return {
    ...(Object.hasOwn(OFFENSES, offense) && { offense: offense }),
    ...(Object.hasOwn(DEFENSES, defense) && { defense: defense }),
  };
}
/** null when the link names no game, or names one that cannot be played. */
function fromQuery(search, teamIds) {
  const q = new URLSearchParams(search);
  const home = q.get('home') ?? '';
  const away = q.get('away') ?? '';
  const seed = cleanSeed(q.get('seed') ?? '');
  if (!teamIds.has(home) || !teamIds.has(away) || home === away || !seed)
    return null;
  return {
    home, away, seed, neutral: q.get('neutral') === '1', version: Number(q.get('v')) || 0,
    homePackages: linkPackages(q, 'h'), awayPackages: linkPackages(q, 'a'),
    report: cleanSeed(q.get('ir') ?? ''),
    decisions: Object.fromEntries([['play', true], ['sit', false]].flatMap(([key, play]) => (q.get(key) ?? '').split(',').filter(Boolean).slice(0, 26).map((id) => [id, play]))),
  };
}
