"use strict";
/* Things that happen around a team: last-second shots, court storming, revenge games, senior night, feuds and underdog runs.
   Nothing here changes a game that has been played. c.past is [{id, name, how: 'left' | 'passed', to, year}]: players who left you, and recruits who turned you down. */
const STORY = {
  shot: { seconds: 4, fans: 4, bond: 2, enjoy: 6, jealous: -2, ground: -3, teach: 2 },
  storm: { rank: 12, above: 25, upset: 40, gap: 70, fans: 5, guests: 4, fine: [15_000, 100_000] },
  revenge: { keeps: 3, most: 40, heat: 4, mood: 2, sting: -1 },
  seniors: { crowd: 1.1, start: 8, others: -2, wave: 4, ask: 6 },
  feud: { every: 14, from: 20, to: 118, chance: 0.1, side: -11, sided: 5, talk: 3, fail: -5, ignore: -6 },
  run: { seed: 11, fans: 6, honors: 0.25, name: 3 },
};

/* ---------- last-second shots ---------- */
/** The shot that won a game in its last seconds: {player, team, three, clock}, or null. Plays the game again to find it. */
function winningShot(c, g) {
  if (Math.abs(g.homeScore - g.awayScore) > 3) return null;
  const { events } = simulateGame(...teamsIn(c, g), { ...replayOptions(g), log: true }), last = Math.max(...events.map((e) => e.period)), won = g.homeScore > g.awayScore ? 0 : 1; let lead = 0, shot = null;
  for (const e of events) {
    const now = e.score[won] - e.score[1 - won]; if (now === lead) continue;
    if (lead <= 0 && now > 0) shot = (e.kind === 'made2' || e.kind === 'made3') && e.period === last && e.clock <= STORY.shot.seconds ? { player: e.playerId, team: won ? g.away : g.home, three: e.kind === 'made3', clock: e.clock } : null; else if (now <= 0) shot = null;
    lead = now;
  }
  return shot;
}
function shotDay(c, g) {
  const x = winningShot(c, g); if (!x) return; const ours = x.team === c.teamId, t = schoolOf(c, x.team), p = t.players.find((y) => y.id === x.player); if (!p) return;
  const text = `${p.name} hit a ${x.three ? 'three' : 'shot'} ${x.clock < 1 ? 'at the buzzer' : `with ${Math.ceil(x.clock)} seconds left`}`;
  if (!ours) { addNews(c, `${text} to beat you`, { game: g.id, good: false, who: { id: p.id, name: p.name } }); return; }
  c.season.interest[c.teamId] = clamp(c.season.interest[c.teamId] + STORY.shot.fans, 1, 99); p.clips = (p.clips ?? 0) + 1;
  if (!c.recruiting.staff) for (const [id, b] of Object.entries(c.recruiting.board)) if (!findRecruit(c, id)?.commit) b.bond = Math.min(100, b.bond + STORY.shot.bond);
  addNews(c, `${text}, and the whole country has seen it`, { game: g.id, good: true }); send(c, { kind: 'shot', title: `${p.name} wins it ${x.clock < 1 ? 'at the buzzer' : 'in the last seconds'}`, player: p.id, name: p.name, text, game: g.id, answer: null });
}
function answerShot(c, id, option) {
  const m = c.inbox.find((y) => y.id === id), S = STORY.shot; if (!m || m.kind !== 'shot' || m.answer) return; m.answer = option; if (!roster(c).some((p) => p.id === m.player)) return;
  if (option === 'enjoy') { changeMood(c, m.player, S.enjoy); for (const p of [...roster(c)].sort((a, b) => b.overall - a.overall).slice(0, 5)) if (p.id !== m.player) changeMood(c, p.id, S.jealous); } else { changeMood(c, m.player, S.ground); moveStanding(c, 'develops', S.teach); }
}

/* ---------- court storming ---------- */
function stormDay(c, g, at) {
  const T = STORY.storm; if (g.home !== c.teamId || g.neutral || g.homeScore <= g.awayScore || !at.size) return; const them = at.get(g.away), us = at.get(c.teamId); if (us <= T.above || !(them <= T.rank || (them <= T.upset && us - them >= T.gap))) return;
  const fine = roundMoney(clamp(T.fine[0] * exp(3 * Math.max(0, confLevel(c.league, careerTeam(c)) + 0.1)), ...T.fine)); c.money.year.gameday += fine; c.season.interest[c.teamId] = clamp(c.season.interest[c.teamId] + T.fans, 1, 99);
  send(c, { kind: 'storm', title: 'The fans stormed the court!', game: g.id, opp: g.away, rank: at.get(g.away), fine }); addNews(c, `The fans stormed the court after you beat No. ${at.get(g.away)} ${schoolOf(c, g.away).school}`, { game: g.id, good: true });
}

/* ---------- people who chose somebody else ---------- */
function rememberPast(c, list) { const R = STORY.revenge; c.past = [...list, ...(c.past ?? []).filter((x) => c.startYear - x.year < R.keeps && !list.some((y) => y.id === x.id))].slice(0, R.most); }
/** Who at a school used to be yours, or turned you down: [{player, how}]. */
const grudges = (c, teamId) => (c.past ?? []).filter((x) => x.to === teamId).map((x) => ({ ...x, player: schoolOf(c, teamId).players.find((p) => p.id === x.id) })).filter((x) => x.player);
function revengeDay(c, g) {
  const them = g.home === c.teamId ? g.away : g.home, l = grudges(c, them); if (!l.length) return; const won = (g.home === c.teamId) === (g.homeScore > g.awayScore), box = simulateGame(...teamsIn(c, g), replayOptions(g)), lines = (g.home === c.teamId ? box.away : box.home).players;
  const x = l.map((y) => ({ ...y, line: lines.find((z) => z.playerId === y.id) })).filter((y) => y.line?.seconds).sort((a, b) => b.line.pts - a.line.pts)[0]; if (!x) return;
  heatUp(c.league, c.teamId, them, STORY.revenge.heat); for (const p of roster(c)) changeMood(c, p.id, won ? STORY.revenge.mood : STORY.revenge.sting);
  addNews(c, `${x.name}, who ${x.how === 'left' ? 'left you' : 'turned you down'}, scored ${x.line.pts} ${won ? 'but lost to you' : 'and beat you'}`, { game: g.id, good: won, who: { id: x.id, name: x.name } });
}

/* ---------- senior night ---------- */
/** Your last home game of the regular season, once the schedule is settled. */
const lastHome = (c) => c.season.fixtures.filter((f) => f.home === c.teamId && !f.neutral && !f.cup).at(-1) ?? null;
const seniorsOf = (c) => roster(c).filter((p) => p.year >= 4 && !p.sits && !c.redshirts.includes(p.id));
function seniorWeek(c, day) {
  if (c.season.seniors || day < 90) return; const f = lastHome(c); if (!f || f.day - day > STORY.seniors.ask) return; const l = seniorsOf(c); c.season.seniors = { game: f.id, start: false, done: false }; if (!l.length) return;
  send(c, { kind: 'seniors', title: 'Senior night is coming', list: l.map((p) => ({ id: p.id, name: p.name })), opp: f.away, on: f.day, game: f.id, answer: null });
}
function answerSeniors(c, id, option) { const m = c.inbox.find((y) => y.id === id); if (!m || m.kind !== 'seniors' || m.answer || !c.season.seniors || c.season.seniors.done) return; m.answer = option; c.season.seniors.start = option === 'start'; }
/** The five who start on senior night: every senior who can play, then the usual starters. */
function seniorFive(c, f, starters) {
  const s = c.season.seniors; if (!s?.start || s.game !== f.id) return null; const can = new Set(availablePlayers(c).map((p) => p.id)), old = seniorsOf(c).filter((p) => can.has(p.id)).sort((a, b) => b.overall - a.overall).map((p) => p.id);
  const usual = starters.length === 5 ? starters : pickFive(availablePlayers(c), LINEUP_PRESETS[0][3], c.packages)?.map((p) => p.id) ?? []; const five = [...new Set([...old, ...usual])].slice(0, 5); return five.length === 5 ? five : null;
}
function seniorDay(c, games) {
  const s = c.season.seniors, g = s && !s.done && games.find((x) => x.id === s.game); if (!g) return; s.done = true; const l = seniorsOf(c), S = STORY.seniors, won = g.homeScore > g.awayScore; if (!l.length) return;
  for (const p of l) changeMood(c, p.id, s.start ? S.start : S.wave); if (s.start) for (const id of c.orders.starters) if (!l.some((p) => p.id === id)) changeMood(c, id, S.others);
  moveStanding(c, 'word', s.start ? 2 : 1); addNews(c, `${l.length === 1 ? `${l[0].name} said` : `${l.length} seniors said`} goodbye to the home fans ${won ? 'with a win' : 'in a loss'}`, { game: g.id, good: won ? true : undefined });
}

/* ---------- feuds ---------- */
/** Two players fall out now and then, likelier in an unhappy room without a leader. */
function feudDay(c, day) {
  const F = STORY.feud; if (day % F.every !== 5 || day < F.from || day > F.to || c.season.feud) return;
  const rng = new Rng(`feud|${c.season.seed}|${day}|${c.teamId}`), list = roster(c).filter((p) => !p.sits && !c.redshirts.includes(p.id)), lead = list.find((p) => p.id === captainOf(c))?.ratings.leadership ?? 50, missed = missedGames(c.season, c.teamId), low = list.map((p) => [p, happyOf(c, p, missed).score]).sort((a, b) => a[1] - b[1]);
  const mood = low.reduce((t, x) => t + x[1], 0) / low.length; if (!rng.chance(clamp(F.chance * (1 - 0.3 * dev(lead)) * (1 + (52 - mood) / 15), 0.01, 0.35))) return;
  const a = low[rng.int(0, Math.min(2, low.length - 1))][0], b = list.filter((p) => p !== a).sort((x, y) => Math.abs(x.position - a.position) - Math.abs(y.position - a.position) || y.overall - x.overall)[0]; if (!b) return;
  const over = a.position === b.position ? 'playing time' : rng.pick(['shots in the last minutes', 'effort in practice', 'something said after a game']); c.season.feud = true;
  send(c, { kind: 'feud', title: `${a.name} and ${b.name} aren’t speaking`, a: { id: a.id, name: a.name }, b: { id: b.id, name: b.name }, over, answer: null });
}
/** How likely a talk with both is to work: it helps to have a captain they listen to. */
const peaceChance = (c) => clamp(0.55 + 0.1 * dev(roster(c).find((p) => p.id === captainOf(c))?.ratings.leadership ?? 50) + (c.standing.word - 50) / 250, 0.25, 0.9);
function answerFeud(c, id, option) {
  const m = c.inbox.find((y) => y.id === id), F = STORY.feud; if (!m || m.kind !== 'feud' || m.answer) return; m.answer = option; const mood = (x, by) => { if (roster(c).some((p) => p.id === x.id)) changeMood(c, x.id, by); };
  if (option === 'talk') { m.worked = new Rng(`peace|${c.season.seed}|${id}`).chance(peaceChance(c)); mood(m.a, m.worked ? F.talk : F.fail); mood(m.b, m.worked ? F.talk : F.fail); } else if (option === 'a') { mood(m.a, F.sided); mood(m.b, F.side); } else if (option === 'b') { mood(m.b, F.sided); mood(m.a, F.side); } else { mood(m.a, F.ignore); mood(m.b, F.ignore); }
}
/** One left alone for two weeks gets worse by itself. */
function staleFeuds(c, day) { for (const m of c.inbox) if (m.kind === 'feud' && !m.answer && m.year === c.startYear && day - m.day >= 14) answerFeud(c, m.id, 'ignored'); }

/* ---------- underdogs in March ---------- */
/** A low seed that keeps winning becomes everybody's team. */
function runDay(c) {
  const cup = c.season.cups.national; if (!cup?.games.length) return; const told = (c.season.runs ??= {}), R = STORY.run;
  for (const g of cup.games) {
    const w = g.a.teamId === g.winner ? g.a : g.b; if (w.seed < R.seed || g.round === 'Play-In' || told[w.teamId]?.includes(g.round)) continue; const n = (told[w.teamId] ??= []).push(g.round), t = schoolOf(c, w.teamId); if (n < 2) continue;
    c.season.interest[t.id] = clamp(c.season.interest[t.id] + R.fans, 1, 99); t.honors = Math.round(100 * Math.min(HONORS.most, (t.honors ?? 0) + R.honors)) / 100; const where = { 2: 'the round of 16', 3: 'the quarterfinals', 4: 'the national semifinals', 5: 'the title game', 6: 'the title' }[n];
    if (t.id === c.teamId) { c.job.name = Math.round(clamp(c.job.name + R.name, 1, 99)); for (const b of c.money.boosters) changeBooster(b, 3); send(c, { kind: 'run', title: 'The whole country is pulling for you', seed: w.seed, where }); } else addNews(c, `No. ${w.seed} seed ${t.school} has reached ${where}, and everyone loves them`);
  }
}
/** Everything above, after a day's games. `at` is where everybody ranked that morning. */
function storyDay(c, day, games, at) {
  const ours = games.filter((g) => mine(c, g)); for (const g of ours) { shotDay(c, g); stormDay(c, g, at); revengeDay(c, g); } seniorDay(c, games); seniorWeek(c, day); feudDay(c, day); staleFeuds(c, day); if (c.season.selection) runDay(c);
}
