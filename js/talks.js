"use strict";
/* Your players' moods: talks through the inbox, promises, and the spring talks. Works on a career (see js/career.js).
   c.moods[id] = {v, patience}   added to happiness; fades by half each summer
   c.promises = [{id, name, kind, target, from, due, next}]   checked on the day they're due */
const TALK = {
  /** Talks come every ten days from day 30 to day 115, to the least happy player below this, at most once in this many days. */
  every: 10, first: 30, last: 115, below: 43, again: 30, ignored: 14, most: 30,
  promised: 9, kept: 5, broken: -16, ignoredMood: -4, period: 28,
  redshirt: -10, hurt: -4,
};
const TOPICS = {
  minutes: { title: 'wants to play more', says: (x) => `“Coach, I came here to play. I’m getting ${x.minutes} minutes a game and I think I’ve earned about ${x.expects}.”`,
    options: [['promise', (x) => `Promise him ${x.target} minutes a game`], ['honest', () => 'Be honest: he has to earn it'], ['patience', () => 'Ask for patience']] },
  role: { title: 'wants a bigger role', says: () => '“Coach, I can do more for us with the ball. I’m not getting the shots I should.”',
    options: [['promise', () => 'Promise him more of the offense'], ['honest', () => 'Be honest: others are ahead of him'], ['patience', () => 'Ask for patience']] },
  winning: { title: 'is tired of losing', says: () => '“Coach, I hate losing. Tell me this is going somewhere.”',
    options: [['plan', () => 'Walk him through the plan'], ['lead', () => 'Challenge him to lead'], ['honest', () => 'Be honest: this is a hard year']] },
  growth: { title: 'feels stuck', says: () => '“Coach, I’m not getting any better, and I don’t know why.”',
    options: [['work', () => 'Set up extra work with the development coach'], ['honest', () => 'Be honest: it’s on him'], ['patience', () => 'Ask for patience']] },
  money: { title: 'wants more NIL money', says: () => '“Coach, guys I grew up with are getting a lot more than me. I think I’m worth it.”',
    options: [['raise', (x) => `Raise him to ${x.worth}`], ['honest', () => 'Be honest: there’s no more money'], ['patience', () => 'Ask for patience until the spring']] },
};
const roster = (c) => careerTeam(c).players;
const moodOf = (c, p, missed = missedGames(c.season, c.teamId)) => ({ missed, mood: c.moods[p.id]?.v ?? 0, captain: captainOf(c) === p.id, fair: nilFair(c, p), out: !!p.sits || c.redshirts.includes(p.id) });
/** One of your players' happiness, as happiness() gives it. */
const happyOf = (c, p, missed) => happiness(careerTeam(c), c.season, p, moodOf(c, p, missed));
function changeMood(c, id, by) { const m = (c.moods[id] ??= { v: 0, patience: 0 }); m.v = clamp(m.v + by, -TALK.most, TALK.most); }
/** What a happy or unhappy team is worth, in points per 100 possessions. */
function teamSpirit(c) {
  const missed = missedGames(c.season, c.teamId), nine = roster(c).filter((p) => !p.sits && !c.redshirts.includes(p.id)).sort((a, b) => b.overall - a.overall).slice(0, 9);
  if (!nine.length) return 0;
  const mean = nine.reduce((t, p) => t + happyOf(c, p, missed).score, 0) / nine.length;
  return clamp(PEOPLE.spirit * (mean - PEOPLE.base) / 10, -PEOPLE.mostSpirit, PEOPLE.mostSpirit);
}
const teamGames = (c) => { const r = c.season.records[c.teamId]; return r.wins + r.losses; };
const playedSoFar = (c, id) => { const x = c.season.stats[id], t = c.season.teamStats[c.teamId]; return { sec: x?.sec ?? 0, used: x ? x.fga + 0.44 * x.fta + x.tov : 0, team: t ? t.us.fga + 0.44 * t.us.fta + t.us.tov : 0, games: teamGames(c), missed: missedGames(c.season, c.teamId).get(id) ?? 0 }; };
function makePromise(c, p, kind, next = false, minutes = null) {
  const h = happyOf(c, p), target = kind === 'minutes' ? minutes ?? promisedMinutes(h, next) : Math.round(100 * ((next ? 0.2 : Math.max(0.15, shareOf(playedSoFar(c, p.id)) ?? 0.2)) + 0.025)) / 100;
  c.promises = c.promises.filter((x) => x.id !== p.id);
  c.promises.push({ id: p.id, name: p.name, kind, target, from: next ? null : playedSoFar(c, p.id), due: next ? 60 : c.season.day + TALK.period, next });
}
const promisedMinutes = (h, next) => Math.round(clamp(next ? Math.max(18, h.expects) : Math.min(h.expects, h.minutes + 8), 8, 30));
const shareOf = (x) => (x.sec > 3000 && x.team ? (x.used / x.team) * (x.games * 2400) / x.sec : null);
/** How a promise is going: {now, games}, with `now` in its own terms, or null before he could play. */
function promiseSoFar(c, pr) {
  const a = pr.from ?? { sec: 0, used: 0, team: 0, games: 0, missed: 0 }, b = playedSoFar(c, pr.id), d = Object.fromEntries(Object.keys(b).map((k) => [k, b[k] - a[k]])), could = d.games - d.missed;
  if (could < 3) return null;
  return { now: pr.kind === 'minutes' ? d.sec / 60 / could : (d.sec ? (d.used / d.team) * (d.games * 2400) / d.sec : 0), games: could };
}
/** Every ten days: promises come due, unanswered players get annoyed, and someone unhappy may come to see you. */
function checkPlayers(c) {
  const T = TALK, day = c.season.day, here = new Map(roster(c).map((p) => [p.id, p]));
  for (const pr of c.promises.filter((x) => !x.next && x.due <= day)) {
    c.promises = c.promises.filter((x) => x !== pr);
    const so = here.has(pr.id) ? promiseSoFar(c, pr) : null; if (!so) continue;
    const kept = so.now >= pr.target * 0.92;
    changeMood(c, pr.id, kept ? T.kept : T.broken); moveStanding(c, 'word', kept ? STANDING.kept : STANDING.broken);
    send(c, { kind: 'promise', title: `${pr.name}: promise ${kept ? 'kept' : 'broken'}`, player: pr.id, name: pr.name, about: pr.kind, target: pr.target, now: so.now, kept });
  }
  for (const m of c.inbox) if (m.kind === 'talk' && !m.answer && (m.year !== c.startYear || day - m.day >= T.ignored)) { m.answer = 'ignored'; if (here.has(m.player)) changeMood(c, m.player, T.ignoredMood); }
  if (day < T.first || day > T.last) return;
  const recent = new Set(c.inbox.filter((m) => m.kind === 'talk' && m.year === c.startYear && day - m.day < T.again).map((m) => m.player)), missed = missedGames(c.season, c.teamId);
  const sad = roster(c).filter((p) => !recent.has(p.id) && !p.sits && !c.redshirts.includes(p.id) && !c.promises.some((x) => x.id === p.id)).map((p) => [p, happyOf(c, p, missed)])
    .filter(([, h]) => h.score < T.below && complaint(h.parts)).sort((a, b) => a[1].score - b[1].score)[0];
  if (!sad) return;
  const [p, h] = sad, topic = complaint(h.parts);
  send(c, { kind: 'talk', title: `${p.name} ${TOPICS[topic].title}`, player: p.id, name: p.name, topic, facts: { minutes: Math.round(h.minutes), expects: Math.round(h.expects), target: promisedMinutes(h, false), worth: `$${Math.round(nilPrice(p) / 1000).toLocaleString('en-US')}K` }, answer: null, reply: null });
}
/** Answers a player. Returns what he says. */
function answerTalk(c, id, option) {
  const m = c.inbox.find((x) => x.id === id), p = roster(c).find((x) => x.id === m?.player);
  if (!m || m.answer || !p) return '';
  const grown = p.ratings.leadership >= 50 || p.ratings.iq >= 56, mood = (c.moods[p.id] ??= { v: 0, patience: 0 });
  let by = 0, says = '';
  if (option === 'raise') { const more = nilPrice(p) - (c.money.deals[p.id] ?? 0); if (more > nilSpare(c)) return ''; c.money.deals[p.id] = nilPrice(p); by = 6; says = '“Thank you, Coach. That means a lot.”'; }
  if (option === 'promise') { makePromise(c, p, m.topic); by = TALK.promised; says = '“That’s all I wanted to hear. I’ll hold you to it.”'; }
  if (option === 'honest') { by = grown ? 4 : -4; says = grown ? '“I don’t love it, but I respect you telling me straight.”' : '“So that’s how it is.”'; }
  if (option === 'patience') { by = mood.patience ? -4 : 3; says = mood.patience ? '“You said that last time.”' : '“Okay. I can wait a little.”'; mood.patience++; }
  if (option === 'plan') { by = p.cares === 'loyal' || grown ? 5 : 2; says = '“All right. I’m with you.”'; }
  if (option === 'lead') { const up = p.ratings.leadership >= 55; by = up ? 8 : -3; says = up ? '“Then I’ll lead. Watch.”' : '“I’m not sure I’m that guy.”'; }
  if (option === 'work') { by = 5; says = '“Thanks. I’ll be there early.”'; if (!c.training[p.id] && p.year < 4) c.training[p.id] = weakest(p); }
  changeMood(c, p.id, by); m.answer = option; m.reply = says; m.better = by > 0;
  return says;
}
/** The area a player most needs to work on, for his position. */
function weakest(p) {
  const at = (k) => dev(p.ratings[k]) - (SHAPE[k]?.[p.position - 1] ?? 0);
  return Object.entries(FOCUS).filter(([id]) => id !== 'balanced' && id !== 'body').map(([id, f]) => [id, f.keys.reduce((t, k) => t + at(k), 0) / f.keys.length]).sort((a, b) => a[1] - b[1])[0][0];
}

/* ---------- spring ---------- */
const WHY = { minutes: 'Wants more playing time', role: 'Wants a bigger role', winning: 'Wants to win more', growth: 'Feels he isn’t improving', money: 'Thinks he can get more money elsewhere', change: 'Wants a fresh start', draft: 'Thinks he’s ready for the draft', plan: 'Always planned on one year' };
const PITCHES = {
  transfer: [['minutes', 'Promise him minutes next season'], ['role', 'Promise him a bigger role'], ['school', 'Sell him on what you’re building'], ['nil', 'Offer NIL money'], ['go', 'Wish him well']],
  draft: [['return', 'Make the case for another year'], ['nil', 'Offer NIL money'], ['go', 'Wish him well']],
};
/** The season is over: everyone with eligibility left tells you what he's thinking. */
function openSpring(c) {
  settleSeason(c); fileSeason(c); jobSpring(c); staffSpring(c); treeSpring(c); movesSpring(c); springTalks(c);
}
/** Who's thinking of leaving. */
function springTalks(c) {
  const team = careerTeam(c), s = c.season, board = draftBoard(c.league, s.seed), missed = missedGames(s, c.teamId);
  c.spring = { stage: 'talks', list: roster(c).filter((p) => p.year < 4 || c.redshirts.includes(p.id) || (p.sits && !p.redshirted)).map((p) => ({ id: p.id, ...springChoice(s.seed, team, s, p, board, moodOf(c, p, missed)), ask: nilAsk(c, p), pitch: null, worked: null, price: nilPrice(p, board.get(p.id) ?? null) })) };
  const going = c.spring.list.filter((x) => x.choice !== 'stay').length;
  c.news.unshift({ day: s.day, text: going ? `${going} ${going === 1 ? 'player is' : 'players are'} thinking about leaving` : 'Everyone with time left wants to come back', good: !going });
}
/** One talk with a player who's leaning towards leaving. Returns true if he changes his mind. */
function pitch(c, id, option) {
  const x = c.spring?.stage === 'talks' && c.spring.list.find((y) => y.id === id), p = roster(c).find((y) => y.id === id);
  if (!x || x.choice === 'stay' || x.pitch) return false;
  if (option === 'nil' && x.price > nilLeft(c)) return false;
  x.pitch = option;
  let chance = 0;
  if (option === 'return') chance = (x.projection <= 14 ? 0.05 : x.projection <= 30 ? 0.15 : x.projection <= 60 ? 0.45 : 0.75) * (x.why === 'plan' ? 0.4 : 1);
  else if (option === 'nil') chance = (x.choice === 'draft' ? (x.projection <= 14 ? 0.1 : x.projection <= 30 ? 0.3 : x.projection <= 60 ? 0.65 : 0.85) * (x.why === 'plan' ? 0.5 : 1) : 0.5 + (x.happy - 50) / 100) + (p.cares === 'money' ? NIL.moneyMatters : p.cares === 'loyal' || p.cares === 'title' ? -0.1 : 0);
  else if (option !== 'go') chance = 0.28 + (x.happy - 50) / 100 + (option === x.why || (option === 'school' && (x.why === 'winning' || x.why === 'change')) ? 0.27 : 0) + (option === 'school' ? (reputation(careerTeam(c)) - 50) / 120 + (p.cares === 'loyal' ? 0.2 : 0) : 0) - (x.why === 'money' ? 0.15 : 0);
  x.worked = new Rng(`pitch|${c.season.seed}|${id}|${option}`).chance(clamp(chance, 0, 0.9));
  if (x.worked && option === 'nil') x.deal = x.price;
  if (x.worked) { x.choice = 'stay'; if (option === 'minutes' || option === 'role') makePromise(c, p, option, true); }
  return x.worked;
}
/** Players you'd have next season if the spring ended now, recruits included, and the places to fill by position. */
function springOutlook(c) {
  const t = careerTeam(c), leaving = new Set((c.spring?.stage === 'talks' ? c.spring.list : []).filter((x) => x.choice !== 'stay').map((x) => x.id)), back = new Set((c.spring?.list ?? []).map((x) => x.id));
  const players = [...(c.spring?.stage === 'talks' ? t.players.filter((p) => back.has(p.id) && !leaving.has(p.id)) : t.players), ...c.recruiting.class.filter((r) => r.commit === c.teamId)];
  return { players, open: Object.fromEntries(Object.entries(GROWTH.positions).map(([pos, n]) => [pos, Math.max(0, n - players.filter((p) => p.position === +pos).length)])) };
}
/** The talks are over: everyone in the country who's leaving leaves, the draft is held, and the portal opens. */
function openPortal(c) {
  if (c.spring?.stage !== 'talks') return; settleJob(c);
  const info = new Map(c.league.teams.flatMap((t) => t.players.map((p) => [p.id, { name: p.name, position: p.position, overall: p.overall, year: p.year, stars: p.stars, school: t.school, teamId: t.id }]))), who = (id) => { const { teamId: _t, ...x } = info.get(id); return { id, ...x }; }, ours = (x) => x.teamId === c.teamId;
  const out = springLeave(c.league, c.season, { teamId: c.teamId, choices: new Map(c.spring.list.map((x) => [x.id, x.choice])), redshirts: c.redshirts }, c.recruiting.class), picks = new Map(out.picks.map((x) => [x.id, x.pick]));
  const report = { graduated: out.graduated.filter(ours).map((x) => ({ ...who(x.id), pick: picks.get(x.id) ?? null })), drafted: out.early.filter(ours).map((x) => ({ ...who(x.id), pick: picks.get(x.id) ?? null })), transferred: out.portal.filter(ours).map((x) => ({ ...who(x.id), to: null })), joined: [], draft: out.picks.slice(0, 30).map((x) => ({ pick: x.pick, ...who(x.id) })), portal: out.portal.length, lost: 0 };
  fileDraft(c, out.picks, info);
  rememberAlums(c, out.graduated.filter(ours).map((x) => c.season.gone[x.id]).filter(Boolean));
  Object.assign(c.spring, { stage: 'portal', week: 0, out, offers: {}, deals: {}, report });
}
/** The last week is over: the report, and next year's class. */
function finishSpring(c) {
  const S = c.spring, r = S.report, school = (id) => c.league.teams.find((t) => t.id === id).school, to = new Map(S.out.joined.map((x) => [x.id, x.to])), mineNow = new Map(roster(c).map((p) => [p.id, p]));
  rememberPast(c, r.transferred.filter((x) => to.has(x.id)).map((x) => ({ id: x.id, name: x.name, how: 'left', to: to.get(x.id), year: c.startYear })));
  for (const x of r.transferred) x.to = to.has(x.id) ? school(to.get(x.id)) : null;
  r.joined = S.out.joined.filter((x) => x.to === c.teamId).map((x) => { const p = mineNow.get(x.id); return { id: p.id, name: p.name, position: p.position, overall: p.overall, year: p.year, stars: p.stars, school: school(x.from), sits: !!p.sits }; });
  r.lost = S.out.lost.length; r.signed = c.recruiting.class.filter((x) => x.commit === c.teamId).map((x) => ({ id: x.id, name: x.name, position: x.position, stars: x.stars, home: x.home }));
  c.spring = { stage: 'done', list: S.list, report: r, picks: c.book.drafts[0].picks.filter((x) => x.teamId === myTeamIn(c, c.startYear)).length, signed: newDeals(c) };
  send(c, { kind: 'spring', title: 'Spring moves', ...r });
  c.moods = Object.fromEntries(Object.entries(c.moods).filter(([id]) => mineNow.has(id))); c.promises = c.promises.filter((x) => mineNow.has(x.id));
  openSummer(c);
}
/** Plays out whatever is left of the spring. */
function closeSpring(c) {
  openPortal(c);
  while (c.spring.stage === 'portal') portalWeek(c);
  return c.spring.report;
}
