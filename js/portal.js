"use strict";
/* Spring: the days after the national title game, before the offseason. Players decide whether to stay, enter the
   draft or transfer, and transfers find a new school. Every school but yours decides here by the same rules. */
const SPRING = {
  /** Log odds of entering the portal for someone just content (PEOPLE.base), and per ten points below it. Truly happy players rarely go. */
  transfer: 1.35, unhappy: 2.3, loyal: -1.2, usedTransfer: -1.9, star: 0.12,
  /** Chance of leaving early for the draft by projected pick, for someone not yet out of eligibility. */
  draft: [[14, 0.93], [30, 0.8], [45, 0.55], [60, 0.28], [100, 0.04]], oneAndDone: [[45, 0.97], [75, 0.8], [140, 0.45]], draftMoney: 0.12, draftLoyal: -0.15,
  /** A sure thing goes however happy he is. Later in the draft, each ten points of happiness makes leaving this much less likely (log). */
  sureThing: 14, happyStays: 0.4,
  /** The draft likes younger players: points added by year of school. */
  youth: [8, 5, 2, 0],
  picks: 60, abroad: 12, stockNoise: 2.2, upside: 0.55,
  /** How far below its usual standard a school will go for a transfer, how many schools look at each one, and what he weighs. */
  /** Most players a school will take who have to sit out a season. */
  mostSitting: 2,
  slack: 7, looks: 26, level: 7, minutes: 0.22, taste: 1.6,
  /** Share of spots left after the portal that go to freshmen; the rest come up from smaller colleges. */
  freshmen: 0.72,
};
/** How the draft sees a player: what he is now, and some of what he could be. */
const draftStock = (p) => p.overall + SPRING.upside * Math.max(0, p.hidden.potential - p.overall) + SPRING.youth[p.year - 1];
/** Projected pick for the country's best players: player id -> 1, 2, 3... with a little doubt built in. */
function draftBoard(league, seed) {
  const all = league.teams.flatMap((t) => t.players).map((p) => [p.id, draftStock(p) + new Rng(`stock|${seed}|${p.id}`).normal(0, 1)]).sort((a, b) => b[1] - a[1]).slice(0, 150);
  // Players from abroad take some of the places.
  return new Map(all.map(([id], i) => [id, Math.round((i + 1) * SPRING.picks / (SPRING.picks - SPRING.abroad))]));
}
/** What one player decides: {choice: 'stay' | 'draft' | 'transfer', why, projection, happy}. */
function springChoice(seed, team, state, p, board, mood) {
  const S = SPRING, rng = new Rng(`spring|${seed}|${p.id}`), projection = board.get(p.id) ?? null, h = happiness(team, state, p, mood);
  const done = p.oneAndDone && p.year === 1, early = (done ? S.oneAndDone : S.draft).find(([to]) => projection && projection <= to)?.[1] ?? 0;
  const pull = projection > S.sureThing ? exp(-S.happyStays * (h.score - PEOPLE.base) / 10) : 1;
  if (early && rng.chance(clamp(pull * early + (done ? 0 : p.cares === 'money' ? S.draftMoney : p.cares === 'loyal' ? S.draftLoyal : 0), 0, 0.98))) return { choice: 'draft', why: done ? 'plan' : 'draft', projection, happy: h.score };
  const odds = S.transfer + S.unhappy * (PEOPLE.base - h.score) / 10 + (p.cares === 'loyal' ? S.loyal : 0) + (p.transfers ? S.usedTransfer : 0) + S.star * (p.stars >= 4 ? 1 : 0);
  return rng.chance(logistic(odds)) ? { choice: 'transfer', why: complaint(h.parts) ?? (p.cares === 'money' ? 'money' : 'change'), projection, happy: h.score } : { choice: 'stay', why: null, projection, happy: h.score };
}
/**
 * Plays out the spring for the whole country. `mine` is {teamId, choices: Map(player id -> choice), redshirts: ids, plan},
 * with plan 'staff', 'freshmen' or 'transfers'. Everyone who leaves is taken off his roster, and transfers join their new one.
 * Returns {graduated, drafted, entered, joined, lost, moves}: counts and every move, and keeps the old rosters in
 * state.rosters and state.gone so this season's games can still be shown.
 */
function springMoves(league, state, mine = null) {
  const S = SPRING, seed = state.seed, board = draftBoard(league, seed), portal = [], out = { graduated: [], early: [], picks: [], portal: [], joined: [], lost: [] };
  state.rosters = Object.fromEntries(league.teams.map((t) => [t.id, t.players.map((p) => p.id)]));
  state.gone = {};
  const declared = [];
  for (const team of league.teams) {
    const ours = mine?.teamId === team.id, missed = missedGames0(state, team.id);
    const stay = [];
    for (const p of team.players) {
      if (p.sits) { p.satOut = true; delete p.sits; }
      const back = ours && mine.redshirts.includes(p.id);
      if (p.year >= 4 && !back && !(p.satOut && !p.redshirted)) { out.graduated.push({ id: p.id, teamId: team.id }); declared.push(p); state.gone[p.id] = p; continue; }
      const choice = ours ? mine.choices.get(p.id) ?? 'stay' : springChoice(seed, team, state, p, board, { missed }).choice;
      if (choice === 'draft') { out.early.push({ id: p.id, teamId: team.id }); declared.push(p); state.gone[p.id] = p; }
      else if (choice === 'transfer') { portal.push({ p, from: team }); out.portal.push({ id: p.id, teamId: team.id }); }
      else stay.push(p);
    }
    team.players = stay;
  }
  // The draft: the best of everyone who's in it, with a few places going to players from abroad.
  const rng = new Rng(`draft|${seed}`), order = declared.map((p) => [p, draftStock(p) + rng.normal(0, S.stockNoise)]).sort((a, b) => b[1] - a[1]);
  const places = rng.shuffle(Array.from({ length: S.picks }, (_, i) => i + 1)).slice(0, S.picks - S.abroad).sort((a, b) => a - b);
  order.slice(0, places.length).forEach(([p], i) => out.picks.push({ id: p.id, pick: places[i] }));
  // The portal: better players choose first, among schools with a place at their position that want them.
  const open = new Map(league.teams.map((t) => [t.id, Object.fromEntries(Object.entries(GROWTH.positions).map(([pos, n]) => [pos, n - t.players.filter((p) => p.position === +pos).length]))]));
  const pick = new Rng(`portal|${seed}`), wanted = (t) => 50 + 10 * t.level - S.slack - (mine?.teamId === t.id && mine.plan === 'transfers' ? 3 : 0);
  portal.sort((a, b) => b.p.overall - a.p.overall || (a.p.id < b.p.id ? -1 : 1));
  for (const { p, from } of portal) {
    const sits = (p.transfers ?? 0) >= 1;
    const places = league.teams.filter((t) => t !== from && !(sits && t.players.filter((x) => x.sits).length >= S.mostSitting) && open.get(t.id)[p.position] > 0 && p.overall >= wanted(t) && !t.players.some((x) => x.name === p.name) && !(mine?.teamId === t.id && mine.plan === 'freshmen'));
    let best = null, top = -Infinity;
    for (const t of pick.shuffle(places).slice(0, S.looks)) {
      const rank = t.players.filter((x) => x.overall > p.overall).length, like = S.level * t.level * (p.cares === 'title' ? 1.8 : 1) + S.minutes * (PEOPLE.expected[rank] ?? 1) * (p.cares === 'minutes' || p.cares === 'role' ? 1.7 : 1) + pick.normal(0, S.taste);
      if (like > top) { top = like; best = t; }
    }
    if (!best) { out.lost.push({ id: p.id, teamId: from.id }); state.gone[p.id] = p; continue; }
    open.get(best.id)[p.position]--;
    p.transfers = (p.transfers ?? 0) + 1;
    // One free move in a career. After that he sits out a season.
    if (p.transfers > 1) p.sits = true;
    best.players.push(p);
    out.joined.push({ id: p.id, from: from.id, to: best.id });
  }
  return out;
}
/** Missed games for every team at once, worked out the first time they're asked for. */
function missedGames0(state, teamId) {
  if (missedGames0.state !== state || missedGames0.n !== state.games.length) {
    const all = new Map();
    for (const g of state.games) for (const side of [g.home, g.away]) { if (!all.has(side)) all.set(side, new Map()); const m = all.get(side); for (const id of g.out) m.set(id, (m.get(id) ?? 0) + 1); }
    Object.assign(missedGames0, { state, n: state.games.length, all });
  }
  return missedGames0.all.get(teamId) ?? new Map();
}
