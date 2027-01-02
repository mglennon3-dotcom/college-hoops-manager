"use strict";
/* Your job. c.job is {security, name, since, judged, fired, offers, rumor, was}: how safe you are at your school, what the game thinks of you as a coach
   (both 1-99), the season you started, the last season you were judged, offers waiting for an answer, how you answered talk about your job, and the schools before this one.
   league.coaches is team id -> {n, name, tree}: who has taken over where, for schools that have changed coaches. */
const JOB = {
  start: 60, fresh: 62, settle: 0.1, usual: 55, fired: 20, grace: 2, shaky: 38, talk: 63,
  /** What a season does to your job, by how it compares with the school's goal, and then for everything else. */
  result: { beat: 12, met: 5, close: -5, missed: -13 }, far: -6, farBy: 6, bigSchool: 0.9, cupWin: 3, champion: 12, confTitle: 6, national: 4,
  /** Your name moves by this share of it, and a little for awards. */
  name: 0.6, coach: 8, confCoach: 4, drift: 0.05,
  /** Other schools: chance a coach leaves in an ordinary year, and after a bad one or a very good one; how far up you can go, and what they ask of you. */
  leaves: 0.07, bad: 0.16, good: 0.12, up: 0.5, most: 3, needs: 54, down: 0.7,
  follow: 0.35, heat: 65, tree: 0.25, treeLevel: 57,
  rumor: { none: -1.2, deny: -0.3, honest: -0.7 }, lied: -12, straight: 2,
};
const freshJob = (team, year) => ({ security: JOB.start, name: Math.round(0.5 * 50 + 0.5 * reputation(team)), since: year, judged: null, fired: false, offers: null, rumor: null, was: [] });
const jobWord = (v) => (v >= 75 ? 'Very safe' : v >= 55 ? 'Safe' : v >= JOB.shaky ? 'Steady' : v >= JOB.fired + 6 ? 'Shaky' : 'Hot seat');
/** The school you coached in a past season. */
const myTeamIn = (c, year) => (year === c.startYear && c.filed !== year ? c.teamId : c.history.find((h) => h.year === year)?.teamId ?? c.teamId);
/** Your wins so far and where you're heading: {won, goal, pace}. */
function jobPace(c) { const won = regularWins(c), left = c.season.fixtures.filter((f) => mine(c, f) && !f.cup).length + eventGamesLeft(c.season, c.teamId), played = myGames(c).filter((g) => !g.cup).length, goal = c.money.goal?.wins ?? null, hope = played + left ? (goal ?? 0) / (played + left) : 0; return { won, goal, pace: Math.round(won + left * (played ? (won + 6 * hope) / (played + 6) : hope)) }; }

/* ---------- the season's verdict ---------- */
/** What the season was worth, in points of security. */
function seasonVerdict(c) {
  const J = JOB, M = c.money, team = careerTeam(c), won = regularWins(c), goal = M.goal?.wins ?? won, cup = c.season.cups.national, wins = cup.games.filter((g) => g.winner === c.teamId).length;
  let v = (J.result[M.result] ?? 0) + (goal - won >= J.farBy ? J.far : 0); if (v < 0) v *= 1 + J.bigSchool * Math.max(0, team.level);
  return v + (cup.field.some((e) => e.teamId === c.teamId) ? J.national : 0) + J.cupWin * wins + (cup.champion === c.teamId ? J.champion : 0) + (c.season.cups[team.conferenceId].champion === c.teamId ? J.confTitle : 0);
}
/** The season is over: the school judges you, coaches change everywhere, and somebody may call. */
function jobSpring(c) {
  const J = JOB, x = c.job; if (x.judged === c.startYear) return; x.judged = c.startYear;
  const v = seasonVerdict(c), a = c.book.awards[0], before = x.security;
  x.security = Math.round(clamp(x.security + J.settle * (J.usual - x.security) + v, 1, 99));
  x.name = Math.round(clamp(x.name + J.drift * (50 - x.name) + J.name * v + (a?.coach?.teamId === c.teamId ? J.coach : 0) + (a?.conf.coach?.teamId === c.teamId ? J.confCoach : 0), 1, 99));
  x.fired = x.security < J.fired && c.startYear - x.since + 1 >= J.grace;
  const open = carousel(c); x.offers = jobOffers(c, open);
  if (x.fired) { if (x.rumor?.answer === 'deny') moveStanding(c, 'word', J.lied); send(c, { kind: 'job', about: 'fired', title: `${careerTeam(c).school} has let you go`, from: c.teamId }); }
  else if (x.offers) send(c, { kind: 'job', about: 'offers', title: x.offers.length === 1 ? `${schoolOf(c, x.offers[0].id).school} wants you as its coach` : `${x.offers.length} schools want you as their coach`, from: c.teamId });
  else if (before >= J.shaky && x.security < J.shaky) send(c, { kind: 'job', about: 'warning', title: 'The school isn’t happy', from: c.teamId });
  if (x.rumor?.answer === 'honest' && !x.fired) moveStanding(c, 'word', J.straight);
}
/** Coaches come and go at other schools. Returns the schools with an opening. */
function carousel(c) {
  const J = JOB, rng = new Rng(`carousel|${c.league.seed}|${c.startYear}`), before = preseasonRanks(c), now = rankIndex(c), open = [], L = (c.league.coaches ??= {});
  for (const t of c.league.teams) { if (t.id === c.teamId) { rng.next(); continue; } const moved = before.get(t.id) - now.get(t.id); if (rng.chance(J.leaves + (moved < -40 ? J.bad : 0) + (moved > 60 && t.level < 0.15 ? J.good : 0))) open.push(t.id); }
  for (const id of open) L[id] = { n: (L[id]?.n ?? 0) + 1 };
  return open;
}
/** What a school would pay its coach. */
const coachPay = (c, t) => roundMoney(steadyCosts(c.league, t).coach);
/** Who wants you: [{id, pay}], the biggest school first, or null. */
function jobOffers(c, open) {
  const J = JOB, x = c.job, here = careerTeam(c), rng = new Rng(`offers|${c.id}|${c.startYear}`), reach = here.level + clamp(J.up * (x.name - 50) / 25, -0.3, 0.7), all = open.map((id) => schoolOf(c, id));
  const list = x.fired ? all.filter((t) => t.level < here.level - 0.05 && t.level > here.level - J.down) : x.name >= J.needs ? all.filter((t) => t.level <= reach && t.level > here.level + 0.02) : [];
  // Someone always has a place for a coach who has been let go.
  if (x.fired && list.length < 2) list.push(...c.league.teams.filter((t) => t !== here && !list.includes(t)).sort((a, b) => Math.abs(a.level - here.level + 0.25) - Math.abs(b.level - here.level + 0.25)).slice(0, 2));
  const out = rng.shuffle(list).slice(0, x.fired ? J.most : rng.int(1, J.most)).sort((a, b) => b.level - a.level).map((t) => ({ id: t.id, pay: coachPay(c, t) })); return out.length ? out : null;
}

/* ---------- moving ---------- */
/** Takes a job that was offered. Returns why not, or "". Only before the portal opens. */
function takeJob(c, id) {
  const J = JOB, x = c.job, offer = x.offers?.find((o) => o.id === id); if (!offer) return 'That job is gone.'; if (c.spring?.stage !== 'talks') return 'It’s too late this year.';
  const old = careerTeam(c), next = schoolOf(c, id), rng = new Rng(`move|${c.id}|${c.startYear}`), R = c.recruiting, fired = x.fired, r = c.season.records[old.id];
  fileYear(c, closeBooks(c)); c.filed = c.startYear;
  const fond = R.class.filter((y) => y.commit === old.id && onBoard(c, y.id)?.bond >= 55 && rng.chance(J.follow + (onBoard(c, y.id).bond - 55) / 100)), deals = new Map(fond.map((y) => [y.id, onBoard(c, y.id)]));
  x.was.unshift({ teamId: old.id, from: x.since, to: c.startYear, fired }); if (c.promises.length && !fired) moveStanding(c, 'word', -4);
  c.league.coaches[old.id] = { n: (c.league.coaches[old.id]?.n ?? 0) + 1 };
  c.inbox = c.inbox.filter((m) => !['staff', 'invite', 'rumors', 'wobble', 'talk', 'classes', 'booster'].includes(m.kind));
  c.teamId = id; Object.assign(c, { ...freshOrders(next), captain: null, training: {}, learning: {}, tutors: [], redshirts: [], moods: {}, promises: [], decisions: {}, moves: null, market: null, lastCrowds: null });
  Object.assign(R, { board: {}, watch: {}, booked: [] }); startMoney(c); c.money.settled = true; startContracts(c);
  const came = []; for (const y of fond) { if (placeProblem(c, y.position)) continue; y.commit = id; R.board[y.id] = { ...deals.get(y.id) }; came.push({ id: y.id, name: y.name, stars: y.stars, position: y.position }); }
  Object.assign(x, { security: J.fresh, since: c.startYear + 1, fired: false, offers: null, rumor: null });
  // The old school won't forget.
  const heat = heatOf(c.league, old.id, id); if (heat < J.heat) heatUp(c.league, old.id, id, J.heat + 8 - heat); const grudge = rivalryOf(c.league, old.id, id); grudge.base = Math.max(grudge.base, RIVALRY.shows + 10);
  movesSpring(c); springTalks(c);
  send(c, { kind: 'job', about: 'hired', title: `Welcome to ${next.school}`, from: old.id, to: id, came, record: `${r.wins}–${r.losses}` }); addNews(c, `You’re the new coach at ${next.school}`, { good: true });
  return '';
}
/** Your first season somewhere new starts with a trip back, unless you meet in the conference anyway: [[home id, away id]]. */
const homecoming = (c) => { const w = c.job.was[0]; return w && w.to === c.startYear - 1 && schoolOf(c, w.teamId).conferenceId !== careerTeam(c).conferenceId ? [[w.teamId, c.teamId]] : []; };
/** Before the portal opens: an offer you left alone goes away, and a coach without a job takes the best one. */
function settleJob(c) { const x = c.job; if (x.fired && x.offers) takeJob(c, x.offers[0].id); x.offers = null; }

/* ---------- talk ---------- */
/** In January, if your job is shaky, it gets out. */
function jobTalk(c, day) {
  const x = c.job, p = day === JOB.talk ? jobPace(c) : null; if (!p || c.startYear - x.since + 1 < JOB.grace) return;
  const risk = x.security + (p.pace >= p.goal ? 6 : p.pace <= p.goal - 3 ? -12 : -2); if (risk >= JOB.shaky) return;
  x.rumor = { year: c.startYear, answer: null }; send(c, { kind: 'hotseat', title: 'Reporters are asking about your job', goal: p.goal, pace: p.pace, answer: null });
}
function answerRumor(c, id, option) { const m = c.inbox.find((y) => y.id === id); if (!m || m.kind !== 'hotseat' || m.answer || !c.job.rumor || m.year !== c.startYear) return; m.answer = option; c.job.rumor.answer = option; }
/** What the talk costs you with recruits. */
const rumorPull = (c) => (c.job?.rumor?.year === c.startYear ? JOB.rumor[c.job.rumor.answer ?? 'none'] : 0);

/* ---------- your coaching tree ---------- */
/** A good assistant gets a school of his own now and then. */
function treeSpring(c) {
  const J = JOB, team = careerTeam(c), rng = new Rng(`tree|${c.id}|${c.startYear}`), busy = new Set(c.inbox.filter((m) => m.kind === 'staff' && m.answer === null).map((m) => m.job));
  const ready = ['offense', 'defense', 'recruiting', 'development'].filter((j) => !busy.has(j) && !team.staff[j].interim && staffLevel(team.staff[j]) >= J.treeLevel && team.staff[j].experience >= 5); if (!ready.length || !rng.chance(J.tree)) return;
  const at = Object.keys(c.league.coaches ?? {}).map((id) => schoolOf(c, id)).filter((t) => t.id !== c.teamId && !c.league.coaches[t.id].name && !(c.job.offers ?? []).some((o) => o.id === t.id) && t.level < team.level + 0.05).sort((a, b) => b.level - a.level).slice(0, 12); if (!at.length) return;
  const job = rng.pick(ready), x = team.staff[job], to = rng.pick(at); c.league.coaches[to.id] = { ...c.league.coaches[to.id], name: x.name, tree: true }; (c.tree ??= []).unshift({ name: x.name, teamId: to.id, year: c.startYear, was: job, school: team.id });
  setStaff(c, job, interimFor(c, job)); afterLeaving(c, job); moveStanding(c, 'develops', 3);
  send(c, { kind: 'tree', title: `${x.name} is a head coach now`, name: x.name, to: to.id, job });
}
/** Anyone of yours running another school now: {name, year, was} or null. */
const treeAt = (c, teamId) => (c.league.coaches?.[teamId]?.tree ? (c.tree ?? []).find((x) => x.teamId === teamId && x.name === c.league.coaches[teamId].name) ?? null : null);
