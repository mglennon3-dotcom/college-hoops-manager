"use strict";
/* Conference moves. Every seven to ten years the conferences reshuffle: programs that have outgrown theirs move up, ones that
   have fallen behind drop out, and a few move to play closer to home. Nothing moves in between.
   league.realign = {next: the season (its starting year) after which the next wave comes}.
   Career: c.moves = {wish: 'stay' or 'up'; offer: {to: [conference ids], kind: 'up' | 'down'} in the spring of a wave, choice} */
const REALIGN = {
  /** Years between waves, and how soon the first one can come in a new career. Set by the project owner: 7 to 10. */
  gap: [7, 10], first: [3, 8],
  /** Teams in a wave, at most; most one conference gains or loses; and what size a conference can be. */
  moves: 22, each: 3, least: 8, most: 16, mostOdd: 13,
  /** How well a team suits a conference: points lost per deviation of level between them, and per 1,000 miles from its members. */
  level: 10, miles: 3,
  /** A conference invites programs at least this close to its own level, and a program has to be this far below to be dropped. */
  invites: -0.03, dropped: 0.3,
  /** How much better off a team has to be, alone or the two teams in a swap together. Chance adds a little. */
  gain: 1.5, chance: 0.5,
  /** Share of a new league's bigger crowds a team picks up at once, and of the change in money that the school keeps. */
  crowds: 0.3, keeps: 0.6,
};
const confSizeOk = (n) => n >= REALIGN.least && n <= REALIGN.most && (n <= REALIGN.mostOdd || n % 2 === 0);
const membersOf = (league, id) => league.teams.filter((t) => t.conferenceId === id);
const levelOfConf = (league, id, without = null) => { const m = membersOf(league, id).filter((t) => t.id !== without); return m.reduce((a, t) => a + t.level, 0) / m.length; };
/** Average trip to the other members. */
function confMiles(league, team, id) { const m = membersOf(league, id).filter((t) => t !== team); return m.reduce((a, t) => a + milesBetween(team.place, t.place), 0) / m.length; }
/** How well a team suits a conference; 0 is perfect. */
const confFit = (league, team, id) => -REALIGN.level * Math.abs(team.level - levelOfConf(league, id, team.id)) - REALIGN.miles * confMiles(league, team, id) / 1000;
/** Why a team might change: 'up' if the better league wants it, 'down' if its own has had enough, 'near' for shorter trips at the same level, or null. */
function moveKind(league, team, to) {
  const R = REALIGN, here = levelOfConf(league, team.conferenceId, team.id), there = levelOfConf(league, to);
  if (there > here + 0.06) return team.level >= there + R.invites ? 'up' : null;
  if (there < here - 0.06) return team.level < here - R.dropped ? 'down' : null;
  return confMiles(league, team, to) < confMiles(league, team, team.conferenceId) - 250 ? 'near' : null;
}
function changeConference(league, team, to) {
  const from = league.conferences.find((c) => c.id === team.conferenceId), dest = league.conferences.find((c) => c.id === to), was = levelOfConf(league, from.id, team.id), now = levelOfConf(league, to);
  from.teamIds = from.teamIds.filter((id) => id !== team.id); dest.teamIds = [...dest.teamIds, team.id]; team.conferenceId = to;
  // Bigger visitors fill more seats, and smaller ones fewer.
  team.arena.base = Math.max(60, Math.round(team.arena.base * exp(REALIGN.crowds * ARENA_TUNING.perConference * (now - was) * 10 / GROWTH.levelShare)));
}
/**
 * One wave. `hold` are team ids that stay put, and `first` a list of [team id, conference id] that are settled already. Returns
 * [{id, from, to, kind}]. With `dry`, the league is left as it was.
 */
function realignWave(league, seed, { hold = [], first = [], dry = false } = {}) {
  const R = REALIGN, L = dry ? { ...league, conferences: league.conferences.map((c) => ({ ...c })), teams: league.teams.map((t) => ({ ...t, arena: { ...t.arena } })) } : league;
  const by = new Map(L.teams.map((t) => [t.id, t])), still = new Set(hold), count = new Map(L.conferences.map((c) => [c.id, 0])), out = [], size = (id) => membersOf(L, id).length;
  const go = (team, to, kind) => { const from = team.conferenceId; changeConference(L, team, to); still.add(team.id); count.set(from, count.get(from) + 1); count.set(to, count.get(to) + 1); out.push({ id: team.id, from, to, kind }); };
  /** Who would go the other way, and how little it would mind. */
  const partner = (team, to, strict) => membersOf(L, to).filter((t) => !still.has(t.id)).map((t) => [t, confFit(L, t, team.conferenceId) - confFit(L, t, to), moveKind(L, t, team.conferenceId)]).filter((x) => !strict || (x[2] && x[1] > -1)).sort((a, b) => b[1] - a[1])[0] ?? null;
  for (const [id, to] of first) {
    const team = by.get(id), from = team.conferenceId; if (from === to) continue; const kind = levelOfConf(L, to) > levelOfConf(L, from) ? 'up' : 'down';
    if (!(confSizeOk(size(from) - 1) && confSizeOk(size(to) + 1))) { const p = partner(team, to, false); if (!p) continue; go(p[0], from, kind === 'up' ? 'down' : 'up'); }
    go(team, to, kind);
  }
  for (const id of first.map((x) => x[0])) still.add(id);
  for (let step = 0; step < R.moves && out.length < R.moves; step++) {
    let best = null;
    const levels = new Map(L.conferences.map((c) => [c.id, levelOfConf(L, c.id)]));
    for (const team of L.teams) {
      if (still.has(team.id) || count.get(team.conferenceId) >= R.each) continue;
      const own = confFit(L, team, team.conferenceId);
      for (const c of L.conferences) {
        if (c.id === team.conferenceId || count.get(c.id) >= R.each || Math.abs(team.level - levels.get(c.id)) > 0.45) continue;
        const kind = moveKind(L, team, c.id); if (!kind) continue;
        let gain = confFit(L, team, c.id) - own + new Rng(`luck|${seed}|${team.id}|${c.id}`).normal(0, R.chance), other = null;
        if (!(confSizeOk(size(team.conferenceId) - 1) && confSizeOk(size(c.id) + 1))) { other = partner(team, c.id, true); if (!other) continue; gain = (gain + other[1]) * 0.75; }
        if (gain > R.gain && (!best || gain > best.gain)) best = { gain, team, to: c.id, kind, other };
      }
    }
    if (!best) break;
    const from = best.team.conferenceId; if (best.other) go(best.other[0], from, best.other[2]); go(best.team, best.to, best.kind);
  }
  return out;
}
const nextWave = (league, year, span) => year + new Rng(`wave|${league.seed}|${year}`).int(...span);
function startRealign(league, year) { league.realign ??= { next: nextWave(league, year, REALIGN.first) }; return league; }

/* ---------- yours ---------- */
/** True in the season before a wave, when everybody is talking. */
const movesComing = (c) => c.league.realign?.next === c.startYear;
/** How another conference would suit you: {id, kind, level, miles, tv, wants}. */
function confOutlook(c, id) {
  const team = careerTeam(c), there = levelOfConf(c.league, id, team.id), here = id === team.conferenceId;
  return { id, level: there, miles: confMiles(c.league, team, id), tv: tvMoney((there * membersOf(c.league, id).filter((t) => t !== team).length + team.level) / (membersOf(c.league, id).filter((t) => t !== team).length + 1)), wants: here ? team.level >= there - REALIGN.dropped : team.level >= there + REALIGN.invites, kind: here ? 'here' : moveKind(c.league, team, id) };
}
/** The leagues a step up that are closest to having you, best fit first, and your own. */
function confOptions(c) {
  const team = careerTeam(c), here = levelOfConf(c.league, team.conferenceId, team.id);
  return c.league.conferences.filter((x) => x.id !== team.conferenceId && levelOfConf(c.league, x.id) > here + 0.06).map((x) => ({ ...confOutlook(c, x.id), fit: confFit(c.league, team, x.id) })).sort((a, b) => b.fit - a.fit).slice(0, 4);
}
/** Opening day of a season with talks. */
function rumors(c) {
  if (!movesComing(c)) return;
  const team = careerTeam(c), here = confOutlook(c, team.conferenceId); c.moves = { wish: 'up', offer: null, choice: null };
  send(c, { kind: 'rumors', title: 'The conferences are talking', risk: !here.wants, near: confOptions(c).filter((x) => x.wants).length });
}
/** The spring of a wave: does somebody want you, or has your own league had enough? */
function movesSpring(c) {
  if (!movesComing(c) || c.moves?.settled) return;
  const team = careerTeam(c); c.moves ??= { wish: 'up', offer: null, choice: null };
  c.moves.settled = true;
  // What the page says is what happens: everyone who'd take you asks, and a league that has had enough says so.
  const here = confOutlook(c, team.conferenceId), up = c.moves.wish === 'stay' ? [] : confOptions(c).filter((x) => x.wants).map((x) => x.id).slice(0, 3);
  const down = here.wants ? [] : c.league.conferences.filter((x) => x.id !== team.conferenceId && moveKind(c.league, team, x.id) === 'down').sort((a, b) => confFit(c.league, team, b.id) - confFit(c.league, team, a.id)).slice(0, 2).map((x) => x.id);
  const plan = down.length ? { to: down, kind: 'down' } : up.length ? { to: up, kind: 'up' } : null; if (!plan) return;
  c.moves.offer = plan;
  const name = (id) => c.league.conferences.find((x) => x.id === id).name;
  send(c, { kind: 'invite', title: plan.kind === 'down' ? `The ${name(team.conferenceId)} has voted you out` : plan.to.length > 1 ? `${plan.to.length} conferences want you` : `The ${name(plan.to[0])} wants you`, about: plan.kind, from: team.conferenceId, to: c.moves.offer.to, answer: null, terms: [team.conferenceId, ...c.moves.offer.to].map((id) => confOutlook(c, id)) });
}
function answerInvite(c, id, option) {
  const m = c.inbox.find((x) => x.id === id); if (!m || m.kind !== 'invite' || m.answer || !c.moves?.offer) return;
  if (option === 'stay' && m.about === 'down') return; if (option !== 'stay' && !m.to.includes(option)) return;
  m.answer = option; c.moves.choice = option;
}
/** The summer of a wave: everybody moves, and your books follow. Returns the message to send once the season has started, or null. */
function movesSummer(c, year) {
  if (c.league.realign?.next !== year) return null;
  const team = careerTeam(c), was = team.conferenceId, o = c.moves?.offer, choice = c.moves?.choice ?? (o?.kind === 'down' ? o.to[0] : 'stay'), going = o && choice !== 'stay' ? choice : null;
  const before = { tv: tvMoney(confLevel(c.league, team)), units: unitMoney(c.money.units, membersOf(c.league, was).length), costs: sumOf(steadyCosts(c.league, team)) + 15 * tripCost(confLevel(c.league, team)) };
  for (const m of c.inbox) if (m.kind === 'invite' && !m.answer) m.answer = going ?? 'stay';
  const moves = realignWave(c.league, year, { hold: [team.id], first: going ? [[team.id, going]] : [] });
  c.league.realign = { next: nextWave(c.league, year, REALIGN.gap) }; c.moves = null;
  if (team.conferenceId !== was) {
    const level = confLevel(c.league, team), M = c.money, rng = new Rng(`newunits|${c.id}|${year}`); M.units = M.units.map(() => Math.max(1, Math.round(usualUnits(level) * rng.range(0.7, 1.3))));
    // The school takes most of a windfall, and covers most of a loss.
    const better = tvMoney(level) - before.tv + unitMoney(M.units, membersOf(c.league, team.conferenceId).length) - before.units - (sumOf(steadyCosts(c.league, team)) + 15 * tripCost(level) - before.costs); M.support = roundMoney(M.support - REALIGN.keeps * better); M.anchor = roundMoney(M.anchor - REALIGN.keeps * better);
  }
  const name = (id) => c.league.conferences.find((x) => x.id === id).name;
  return { kind: 'moves', title: team.conferenceId !== was ? `You’re in the ${name(team.conferenceId)}` : 'The conferences have moved', yours: team.conferenceId !== was ? [was, team.conferenceId] : null, home: team.conferenceId, list: moves };
}
/** Rivals in different conferences who play each other anyway: [[home id, away id]]. Hot ones only, and at most two a team. */
function rivalDates(league, year) {
  const count = new Map(), by = new Map(league.teams.map((t) => [t.id, t])), out = [];
  for (const [k, r] of Object.entries(league.rivalries ?? {}).sort((a, b) => b[1].heat - a[1].heat)) {
    const [a, b] = k.split('|'); if (r.heat < RIVALRY.heated || by.get(a).conferenceId === by.get(b).conferenceId || (count.get(a) ?? 0) >= 2 || (count.get(b) ?? 0) >= 2) continue;
    count.set(a, (count.get(a) ?? 0) + 1); count.set(b, (count.get(b) ?? 0) + 1); out.push(year % 2 ? [a, b] : [b, a]);
  }
  return out;
}
