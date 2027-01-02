"use strict";
/* Choosing your own non-conference schedule, until the season's first game: c.season.wishes is {event, games: [{opp, site}]}. `event` is 'any' (the
   organizers decide), null (stay home) or an event's id, and `site` is home, away or neutral. The rest of the calendar is filled in around them. */
const PLANNING = { /** How much stronger they can be and still come to you, and how close two teams should be for a neutral floor or an even trade. */ visits: -1.5, even: 3, neutral: 6, sure: 2.5, miles: 800 };
const canPlan = (c) => c.season.ready && !c.season.done && c.season.day === 0 && !c.season.games.length;
const wishesOf = (c) => c.season.wishes ?? { event: 'any', games: [] };
const planStrength = (c) => (c.season.strength ??= Object.fromEntries(c.league.teams.map((t) => [t.id, rosterStrength(t)])));
/** November tournaments, biggest first, and whether each would have you: [{id, name, state, tier, wants}]. */
function eventChoices(c) { const rank = preseasonRanks(c).get(c.teamId); return EARLY.names.map(([name, state], i) => ({ id: slug(name), name, state, tier: i < 2 ? 1 : i < 6 ? 2 : 3, wants: rank <= eventLimit(i) })); }
/** Places left for games you pick. */
function planRoom(c) { const w = wishesOf(c), conf = c.season.fixtures.filter((f) => mine(c, f) && f.kind === 'conference').length, inEvent = w.event === 'any' ? (c.season.events ?? []).some((e) => e.teams.includes(c.teamId)) : !!w.event; return Math.max(0, SCHEDULE_TUNING.gamesPerTeam - conf - (inEvent ? 3 : 0) - w.games.length); }
/** What a school says to a game: {yes, why, fee}. A fee above zero is paid to you, below zero by you. */
function askGame(c, id, site) {
  const s = planStrength(c), me = careerTeam(c), t = schoolOf(c, id), gap = s[me.id] - s[id], P = PLANNING, hot = heatOf(c.league, me.id, id) >= RIVALRY.shows, like = new Rng(`ask|${c.season.seed}|${me.id}|${id}|${site}`).next();
  const no = (why) => ({ yes: false, why, fee: 0 }); if (t.conferenceId === me.conferenceId) return no('You play them in the conference.');
  if (site === 'home') { if (!hot && gap < P.visits) return no('They won’t come to you.'); if (!hot && gap < P.even && like < 0.5) return no('They want the game at their place.'); return { yes: true, why: '', fee: -visitFee(me, t, s) }; }
  if (site === 'away') { if (!hot && gap > P.neutral + 2) return no('They don’t want to be beaten at home.'); return { yes: true, why: '', fee: visitFee(t, me, s) }; }
  if (!hot && Math.abs(gap) > P.neutral) return no('It wouldn’t be a close enough game to sell.'); return { yes: true, why: '', fee: 0 };
}
/** Draws the whole calendar again around what you asked for. */
function remakeSchedule(c) {
  const w = wishesOf(c), me = c.teamId, dates = w.games.map((g) => (g.site === 'away' ? [g.opp, me, false] : [me, g.opp, g.site === 'neutral']));
  careerSeason(c).setSchedule(buildSchedule(c.league, c.season.seed, [...dates, ...homecoming(c), ...rivalDates(c.league, c.startYear)], w.event === 'any' ? null : { teamId: me, event: w.event }));
  c.season.show = null; if (c.money.goal) { const was = c.money.goal.wins; c.money.goal = { ...c.money.goal, wins: schoolGoal(c) }; for (const m of c.inbox) if (m.kind === 'budget' && m.year === c.startYear && m.goal === was) m.goal = c.money.goal.wins; }
}
/** Each returns why not, or "". */
function wishGame(c, opp, site) {
  if (!canPlan(c)) return 'The season has started.'; const w = wishesOf(c), ask = askGame(c, opp, site); if (!ask.yes) return ask.why; if (w.games.some((g) => g.opp === opp)) return 'You’ve asked them already.'; if (planRoom(c) < 1) return 'Your schedule is full.';
  c.season.wishes = { ...w, games: [...w.games, { opp, site }] }; remakeSchedule(c); if (c.season.fixtures.some((f) => mine(c, f) && (f.home === opp || f.away === opp))) return '';
  c.season.wishes = w; remakeSchedule(c); return 'Their schedule is full.';
}
function dropGame(c, opp) { if (!canPlan(c)) return 'The season has started.'; const w = wishesOf(c); c.season.wishes = { ...w, games: w.games.filter((g) => g.opp !== opp) }; remakeSchedule(c); return ''; }
function wishEvent(c, id) {
  if (!canPlan(c)) return 'The season has started.'; if (id !== null && id !== 'any' && !eventChoices(c).find((e) => e.id === id)?.wants) return 'They aren’t interested in you this year.';
  const w = wishesOf(c), conf = c.season.fixtures.filter((f) => mine(c, f) && f.kind === 'conference').length, room = SCHEDULE_TUNING.gamesPerTeam - conf - (id && id !== 'any' ? 3 : 0);
  c.season.wishes = { event: id, games: w.games.slice(0, room) };
  remakeSchedule(c); return '';
}
/** Somebody has won a November tournament: news, happy fans, and a word about yours. */
function eventDay(c) {
  for (const e of c.season.events ?? []) {
    if (!e.champion || e.noted) continue; e.noted = true; c.season.interest[e.champion] = clamp(c.season.interest[e.champion] + EARLY.interest[e.tier - 1], 1, 99); const place = e.places[c.teamId], name = schoolOf(c, e.champion).school;
    if (place) { send(c, { kind: 'early', title: place === 1 ? `You won the ${e.name}!` : `${ordinal(place)} at the ${e.name}`, event: { id: e.id, name: e.name, state: e.state }, places: { ...e.places } }); addNews(c, place === 1 ? `You won the ${e.name}!` : `You finished ${ordinal(place)} at the ${e.name}`, { good: place <= 3 ? true : undefined }); } else if (e.tier === 1) addNews(c, `${name} won the ${e.name}`);
  }
}
