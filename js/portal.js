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
  /** With a recruiting class: how many of the places it leaves open go to older players. */
  movers: 0.8,
  /** Share of the portal that decides in each week of the spring, and what money and home are worth to a transfer. */
  weeks: [0.4, 0.35, 0.25], money: 4, home: 5,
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
 * The start of the spring for the whole country: everyone decides, and the draft is held. `mine` is {teamId, choices: Map(player id ->
 * choice), redshirts: ids}. Everyone who leaves is taken off his roster; state.rosters and state.gone keep the old ones, so this
 * season's games can still be shown. Returns {graduated, early, picks, portal, joined, lost}: every move, by player id.
 */
function springLeave(league, state, mine = null, recruits = []) {
  const S = SPRING, seed = state.seed, board = draftBoard(league, seed), out = { graduated: [], early: [], picks: [], portal: [], joined: [], lost: [] };
  state.rosters = Object.fromEntries(league.teams.map((t) => [t.id, t.players.map((p) => p.id)]));
  state.gone = {};
  const declared = [], choices = new Map();
  for (const team of league.teams) {
    const ours = mine?.teamId === team.id, missed = missedGames0(state, team.id);
    for (const p of team.players) choices.set(p.id, lastYear(p) && !(ours && mine.redshirts.includes(p.id)) ? 'graduate' : ours ? mine.choices.get(p.id) ?? 'stay' : springChoice(seed, team, state, p, board, { missed }).choice);
    // A school that signed more recruits than it has places for carries extra players, and past the limit tells its weakest to look elsewhere.
    const signedUp = ours ? 0 : recruits.filter((r) => r.commit === team.id).length;
    if (!ours && signedUp) for (const pos in GROWTH.positions) {
      const back = team.players.filter((p) => p.position === +pos && choices.get(p.id) === 'stay').sort((a, b) => a.overall - b.overall), coming = recruits.filter((r) => r.commit === team.id && r.position === +pos).length;
      while (coming && back.length && back.length + coming > GROWTH.positions[pos] && team.players.filter((p) => choices.get(p.id) === 'stay').length + signedUp > GROWTH.mostPlayers) choices.set(back.shift().id, 'transfer');
    }
    if (signedUp) { const back = team.players.filter((p) => choices.get(p.id) === 'stay').sort((x, y) => x.overall - y.overall); while (back.length + signedUp > GROWTH.mostPlayers) choices.set(back.shift().id, 'transfer'); }
  }
  for (const team of league.teams) {
    team.players = team.players.filter((p) => {
      if (p.sits) { p.satOut = true; delete p.sits; }
      const choice = choices.get(p.id); if (choice === 'stay') return true;
      out[{ graduate: 'graduated', draft: 'early', transfer: 'portal' }[choice]].push({ id: p.id, teamId: team.id }); state.gone[p.id] = p;
      if (choice !== 'transfer') declared.push(p);
      return false;
    });
  }
  // The draft: the best of everyone who's in it, with a few places going to players from abroad.
  const rng = new Rng(`draft|${seed}`), order = declared.map((p) => [p, draftStock(p) + rng.normal(0, S.stockNoise)]).sort((a, b) => b[1] - a[1]);
  const places = rng.shuffle(Array.from({ length: S.picks }, (_, i) => i + 1)).slice(0, S.picks - S.abroad).sort((a, b) => a - b);
  order.slice(0, places.length).forEach(([p], i) => out.picks.push({ id: p.id, pick: places[i] }));
  return out;
}
/** Places still open at each school, by position, less the recruits who have signed. */
function springPlaces(league, recruits = []) {
  const open = new Map(league.teams.map((t) => [t.id, { ...GROWTH.positions }]));
  for (const t of league.teams) for (const p of t.players) open.get(t.id)[p.position]--;
  for (const r of recruits) if (r.commit) open.get(r.commit)[r.position]--;
  // `left` is how many more players fit on the roster at all.
  for (const n of open.values()) n.left = GROWTH.mostPlayers; for (const t of league.teams) open.get(t.id).left -= t.players.length; for (const r of recruits) if (r.commit) open.get(r.commit).left--;
  return open;
}
/** What a player in the portal thinks of a school. `offer` is {nil, promise}, as for recruits. */
function transferLikes(p, t, offer = {}) {
  const S = SPRING, rank = t.players.filter((x) => x.overall > p.overall).length, wantsBall = p.cares === 'minutes' || p.cares === 'role';
  const pitched = ROLES[roleId(offer.promise)], minutes = pitched ? pitched.mins : PEOPLE.expected[rank] ?? 1;
  return S.level * (t.level + (p.cares === 'title' ? 0.8 * winningAt(p, t) : 0)) + S.minutes * minutes * (wantsBall ? 1.7 : 1) + (pitched === ROLES.star && p.cares === 'role' ? 2 : 0) + (p.cares === 'home' ? S.home * closeness(p, t) : 0) + S.money * clamp((offer.nil ?? 1) - 1, -0.6, 0.8) * (p.cares === 'money' ? 2 : 1) + honorsPull(p, t) + (p.cares === 'academics' ? ACADEMICS.transfer * academicPull(t) : 0);
}
/** Whether a school would take a transfer, if it has a place at his position. */
const wouldTake = (p, t, from, slack = SPRING.slack) => t.id !== from && p.overall >= 50 + 10 * t.level - slack && !((p.transfers ?? 0) >= 1 && t.players.filter((x) => x.sits).length >= SPRING.mostSitting) && !t.players.some((x) => x.name === p.name);
/**
 * One week of the portal: the next best players choose, the best first. `mine` is {teamId, offer: player -> {like} or null,
 * join(player) if he picks you} when you sign your own. Without it your school is like any other.
 */
function springWeek(league, state, out, week, recruits = [], mine = null) {
  const S = SPRING, pick = new Rng(`portal|${state.seed}|${week}`), open = springPlaces(league, recruits), done = new Set([...out.joined, ...out.lost].map((x) => x.id));
  const pool = out.portal.map((x) => ({ p: state.gone[x.id], from: x.teamId, id: x.id })).filter((x) => !done.has(x.id)).sort((a, b) => b.p.overall - a.p.overall || (a.id < b.id ? -1 : 1));
  const now = week >= S.weeks.length - 1 ? pool.length : Math.round(out.portal.length * S.weeks[week]);
  for (const { p, from } of pool.slice(0, now)) {
    const places = league.teams.filter((t) => (t.id !== mine?.teamId || mine.fill?.(p)) && open.get(t.id)[p.position] > 0 && open.get(t.id).left > 0 && wouldTake(p, t, from, S.slack + (mine?.plan === 'transfers' && mine.staff === t.id ? 3 : 0)) && !(mine?.plan === 'freshmen' && mine.staff === t.id));
    const yours = mine?.offer?.(p); let best = null, top = -Infinity;
    for (const t of pick.shuffle(places).slice(0, S.looks)) { const like = transferLikes(p, t) + pick.normal(0, S.taste); if (like > top) { top = like; best = t; } }
    if (yours && yours.like + taste(p, mine.teamId) > top) best = league.teams.find((t) => t.id === mine.teamId);
    if (!best) { out.lost.push({ id: p.id, teamId: from }); continue; }
    open.get(best.id)[p.position]--; open.get(best.id).left--;
    p.transfers = (p.transfers ?? 0) + 1;
    // One free move in a career. After that he sits out a season.
    if (p.transfers > 1) p.sits = true;
    delete state.gone[p.id];
    best.players.push(p);
    out.joined.push({ id: p.id, from, to: best.id });
  }
  return out;
}
/** The whole spring at once. `mine` is {teamId, choices, redshirts, plan}, with plan 'staff', 'freshmen' or 'transfers'. */
function springMoves(league, state, mine = null, recruits = []) {
  const out = springLeave(league, state, mine, recruits);
  for (let w = 0; w < SPRING.weeks.length; w++) springWeek(league, state, out, w, recruits, mine && { staff: mine.teamId, plan: mine.plan });
  decideRecruits(league, recruits, SPRING_DAY, null, springPlaces(league, recruits));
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
