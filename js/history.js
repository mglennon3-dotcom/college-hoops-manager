"use strict";
/* The record book: everything worth remembering after a season is over. No page access here.
   c.book.drafts   newest first: {year, picks: [{pick, id, name, position, year, overall, stars, teamId}]}, and first: true if only the
                   first 30 places are known. Places missing from a full draft went to players from abroad.
   c.book.players  your players: id -> {name, position, stars, seasons: [[year, ...BOOK_STATS]], pick, drafted}
   c.book.awards   newest first: {year, player, freshman, defender, sixth, improved, mop, team: [5], second: [5], third: [5], conf: {id, player, coach, team: [5]}, coach},
                   players as {id, name, position, year, teamId, pts, reb, ast, stl, blk} and coaches as {name, teamId, before, now}. The newer ones are missing from old years.
   c.book.last     {year, work: player id -> what he did a game}, to see who improved
   One line per past season is in c.history. */
const BOOK_STATS = ["gp", "sec", "pts", "reb", "ast", "stl", "blk", "tpm", "overall"];
/** Awards: how much a team's strength counts next to what a player did a game, the share of games he has to play, and the most he can start as a sixth man. */
const AWARDS = { strength: 0.3, defense: 0.12, games: 0.65, bench: 0.3 };
const freshBook = () => ({ drafts: [], players: {}, awards: [], last: null });
const bookLine = (c, p) => { const x = c.season.stats[p.id]; return x && [c.startYear, x.gp, Math.round(x.sec), x.pts, x.orb + x.drb, x.ast, x.stl, x.blk, x.tpm, p.overall]; };
/** Writes this season's numbers for the players who were yours. */
function filePlayers(c, players) {
  for (const p of players) {
    const line = bookLine(c, p); if (!line) continue;
    const x = (c.book.players[p.id] ??= { stars: p.stars, seasons: [] }); Object.assign(x, { name: p.name, position: p.position });
    if (!x.seasons.some((s) => s[0] === c.startYear)) x.seasons.push(line);
  }
}
/** What a player did in his minutes, a game: workRate without evening out the minutes. */
const workAGame = (x, games, sec) => workRate(x, sec) * sec / 2400 / games;
/** Every player's work a game, for next year's Most Improved Player: player id -> number. */
const workBook = (c, players) => Object.fromEntries(players.map((p) => [p.id, c.season.stats[p.id]]).filter(([, x]) => x?.gp >= 10).map(([id, x]) => [id, Math.round(10 * workAGame(x, x.gp, x.sec)) / 10]));
/** The best player on the national champion's run, from those games played again. The last two games count double. */
function bestOfRun(c) {
  const champ = c.season.cups.national?.champion; if (!champ) return null;
  const games = c.season.games.filter((g) => g.cup === 'national' && (g.home === champ || g.away === champ)), all = new Map();
  games.forEach((g, i) => {
    const r = simulateGame(...teamsIn(c, g), replayOptions(g));
    for (const l of (g.home === champ ? r.home : r.away).players) {
      if (!l.seconds) continue; const x = all.get(l.playerId) ?? { id: l.playerId, name: l.name, position: l.position, gp: 0, work: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0 };
      x.gp++; x.work += workAGame(l, 1, l.seconds) * (i >= games.length - 2 ? 2 : 1); x.pts += l.pts; x.reb += l.orb + l.drb; x.ast += l.ast; x.stl += l.stl; x.blk += l.blk; all.set(l.playerId, x);
    }
  });
  const x = [...all.values()].sort((a, b) => b.work - a.work)[0], p = [...c.league.teams.flatMap((t) => t.players), ...Object.values(c.season.gone ?? {})].find((y) => y.id === x?.id); if (!p) return null;
  const per = (n) => Math.round(10 * n / x.gp) / 10; return { id: x.id, name: x.name, position: x.position, year: p.year, teamId: champ, pts: per(x.pts), reb: per(x.reb), ast: per(x.ast), stl: per(x.stl), blk: per(x.blk) };
}
/** The season's awards, from what players did and how good their teams were. `all` adds every conference's player of the year, as conference id -> team id. */
function seasonAwards(c, all = {}) {
  const ranks = rankings(c), net = new Map(ranks.map((x) => [x.id, x.net])), list = [], last = c.book.last?.year === c.startYear - 1 ? c.book.last.work : {};
  for (const t of c.league.teams) {
    const r = c.season.records[t.id], games = r.wins + r.losses;
    for (const p of t.players) {
      const x = c.season.stats[p.id]; if (!x || x.gp < AWARDS.games * games) continue; const per = (n) => Math.round(10 * n / x.gp) / 10, work = workAGame(x, x.gp, x.sec);
      list.push({ value: work + AWARDS.strength * net.get(t.id), stops: (2 * x.stl + 1.8 * x.blk + 0.35 * x.drb) / x.gp + AWARDS.defense * net.get(t.id), bench: x.gs < AWARDS.bench * x.gp, alone: work + AWARDS.defense * net.get(t.id), better: last[p.id] === undefined ? null : work - last[p.id] + AWARDS.defense * net.get(t.id), conf: t.conferenceId,
        who: { id: p.id, name: p.name, position: p.position, year: p.year, teamId: t.id, pts: per(x.pts), reb: per(x.orb + x.drb), ast: per(x.ast), stl: per(x.stl), blk: per(x.blk) } });
    }
  }
  list.sort((a, b) => b.value - a.value); const ours = careerTeam(c).conferenceId, near = list.filter((x) => x.conf === ours), five = (l, n = 0) => l.slice(n, n + 5).map((x) => x.who), most = (l, k) => l.reduce((a, b) => (!a || b[k] > a[k] ? b : a), null)?.who ?? null;
  for (const x of list) all[x.conf] ??= x.who.teamId;
  // Coaches: who climbed the furthest from where his roster ranked on opening day. Climbs near the top count for more.
  const before = preseasonRanks(c), climb = ranks.map((x, i) => ({ id: x.id, before: before.get(x.id), now: i + 1, v: ln((before.get(x.id) + 8) / (i + 5)) })).sort((a, b) => b.v - a.v);
  const coach = (x) => x && { name: x.id === c.teamId ? c.coach : rivalCoach(c.league, x.id).name, teamId: x.id, before: x.before, now: x.now }, conf = new Map(c.league.teams.map((t) => [t.id, t.conferenceId]));
  return { year: c.startYear, player: list[0].who, freshman: list.find((x) => x.who.year === 1)?.who ?? null, defender: most(list, 'stops'), sixth: most(list.filter((x) => x.bench), 'alone'), improved: most(list.filter((x) => x.better !== null), 'better'), mop: bestOfRun(c), coach: coach(climb[0]),
    team: five(list), second: five(list, 5), third: five(list, 10), conf: { id: ours, player: near[0]?.who ?? null, coach: coach(climb.find((x) => conf.get(x.id) === ours)), team: five(near) } };
}
const AWARD_NAMES = { player: "National Player of the Year", freshman: "National Freshman of the Year", defender: "National Defender of the Year", sixth: "National Sixth Man of the Year", improved: "National Most Improved Player", mop: "National tournament Most Outstanding Player" };
const AWARD_TEAMS = { team: "All-America first team", second: "All-America second team", third: "All-America third team" };
/** What one player won that year, in words. */
function awardsWon(a, id) {
  return [...Object.keys(AWARD_NAMES).filter((k) => a[k]?.id === id).map((k) => AWARD_NAMES[k]), ...Object.keys(AWARD_TEAMS).filter((k) => a[k]?.some((x) => x.id === id)).map((k) => AWARD_TEAMS[k]), ...(a.conf.player?.id === id ? ["Conference Player of the Year"] : []), ...(a.conf.team.some((x) => x.id === id) ? ["All-conference team"] : [])];
}
/** What a school's coach won that year, in words. */
const coachWon = (a, teamId) => [...(a.coach?.teamId === teamId ? ["National Coach of the Year"] : []), ...(a.conf.coach?.teamId === teamId ? ["Conference Coach of the Year"] : [])];
/** Recruits and transfers notice who wins awards, at every school alike: team.honors, half forgotten each year. See HONORS in js/recruits.js. */
function spreadHonors(league, a, conferences = {}) {
  const H = HONORS.points, won = new Map(), add = (id, v) => won.set(id, (won.get(id) ?? 0) + v);
  for (const k of [...Object.keys(AWARD_NAMES), 'coach']) if (a[k]) add(a[k].teamId, H[k]);
  for (const k of Object.keys(AWARD_TEAMS)) for (const x of a[k] ?? []) add(x.teamId, H[k]);
  for (const id of Object.values(conferences)) add(id, H.conf);
  for (const t of league.teams) { const v = Math.round(100 * Math.min(HONORS.most, (t.honors ?? 0) * HONORS.keeps + (won.get(t.id) ?? 0))) / 100; if (v >= 0.05) t.honors = v; else delete t.honors; }
}
/** When the season ends, before anybody leaves. */
function fileSeason(c) {
  if (c.book.awards.some((a) => a.year === c.startYear)) return;
  const players = careerTeam(c).players, all = {}; filePlayers(c, players); const a = seasonAwards(c, all); c.book.awards.unshift(a); spreadHonors(c.league, a, all);
  c.book.last = { year: c.startYear, work: workBook(c, c.league.teams.flatMap((t) => t.players)) };
  const mine = players.map((p) => ({ id: p.id, name: p.name, won: awardsWon(a, p.id) })).filter((x) => x.won.length), you = coachWon(a, c.teamId);
  send(c, { kind: "awards", title: you.length ? `You’re the ${you[0]}` : mine.length ? `Season awards: ${mine.length === 1 ? mine[0].name : `${mine.length} of your players`} honored` : "Season awards", mine, you, award: a });
}
/** A book from before coaches, sixth men and the rest had awards: what earlier awards are worth with recruits, and this season's numbers if it's over. */
function fillBook(c) {
  for (const a of [...c.book.awards].reverse()) spreadHonors(c.league, a, a.conf.player ? { [a.conf.id]: a.conf.player.teamId } : {});
  c.book.last = c.spring ? { year: c.startYear, work: workBook(c, [...c.league.teams.flatMap((t) => t.players), ...Object.values(c.season.gone ?? {})]) } : null;
}
/** After the draft. `info` is player id -> who he was. */
function fileDraft(c, picks, info) {
  c.book.drafts = [{ year: c.startYear, picks: picks.map((x) => { const p = info.get(x.id); return { pick: x.pick, id: x.id, name: p.name, position: p.position, year: p.year, overall: p.overall, stars: p.stars, teamId: p.teamId }; }).sort((a, b) => a.pick - b.pick) }, ...c.book.drafts.filter((d) => d.year !== c.startYear)];
  markPicks(c, c.book.drafts[0]);
}
function markPicks(c, d) { for (const x of d.picks) { const p = c.book.players[x.id]; if (p && x.teamId === myTeamIn(c, d.year)) { p.pick = x.pick; p.drafted = d.year; } } }
/** A book for a save from before there was one: this season if it's over, and the drafts still in the inbox. */
function startBook(c) {
  c.book = freshBook(); const by = new Map(c.league.teams.map((t) => [t.school, t.id])), S = c.spring;
  if (S) {
    const joined = new Set([...(S.out?.joined ?? []), ...(S.report?.joined ?? [])].map((x) => x.id)), left = S.report ? [...S.report.graduated, ...S.report.drafted, ...S.report.transferred].map((x) => c.season.gone?.[x.id]).filter(Boolean) : [];
    filePlayers(c, [...careerTeam(c).players.filter((p) => !joined.has(p.id)), ...left]); if (S.stage === "talks") c.book.awards.push(seasonAwards(c));
  }
  const reports = c.inbox.filter((m) => m.kind === "spring").map((m) => [m.year, m]); if (S?.stage === "portal") reports.unshift([c.startYear, S.report]);
  for (const [year, r] of reports) {
    if (!r.draft?.length || c.book.drafts.some((d) => d.year === year)) continue;
    const picks = r.draft.map((x) => ({ pick: x.pick, id: x.id, name: x.name, position: x.position, year: x.year, overall: x.overall, stars: x.stars, teamId: by.get(x.school) ?? c.teamId }));
    for (const x of [...r.graduated, ...r.drafted]) if (x.pick && !picks.some((y) => y.id === x.id)) picks.push({ pick: x.pick, id: x.id, name: x.name, position: x.position, year: x.year, overall: x.overall, stars: x.stars, teamId: c.teamId });
    const d = { year, first: true, picks: picks.sort((a, b) => a.pick - b.pick) }; c.book.drafts.push(d); markPicks(c, d);
  }
}
const ROUND = SPRING.picks / 2;
/** Schools by players drafted, most first: {id, picks, first, best}. */
function draftTable(c) {
  const all = new Map();
  for (const d of c.book.drafts) for (const x of d.picks) { const t = all.get(x.teamId) ?? { id: x.teamId, picks: 0, first: 0, best: 99 }; t.picks++; if (x.pick <= ROUND) t.first++; t.best = Math.min(t.best, x.pick); all.set(x.teamId, t); }
  return [...all.values()].sort((a, b) => b.picks - a.picks || b.first - a.first || a.best - b.best);
}
/** Everyone who's played for you with his totals, this season included: {id, name, position, from, to, here, totals, best: {stat: [value a game, year]}}. */
function bookPlayers(c) {
  const live = c.season.games.length && !c.book.awards.some((a) => a.year === c.startYear) && !c.spring ? new Map(careerTeam(c).players.map((p) => [p.id, [p, bookLine(c, p)]]).filter((x) => x[1][1])) : new Map(), here = new Set(careerTeam(c).players.map((p) => p.id));
  const list = Object.entries(c.book.players).map(([id, x]) => ({ id, ...x, seasons: [...x.seasons, ...(live.has(id) ? [live.get(id)[1]] : [])] }));
  for (const [id, [p, line]] of live) if (!c.book.players[id]) list.push({ id, name: p.name, position: p.position, stars: p.stars, seasons: [line] });
  return list.map((x) => ({ ...x, here: here.has(x.id), from: x.seasons[0][0], to: x.seasons.at(-1)[0], totals: Object.fromEntries(BOOK_STATS.map((k, i) => [k, x.seasons.reduce((t, s) => t + s[i + 1], 0)])) }));
}
/** Everything you've done as a coach, in numbers. The season under way counts for wins. */
function coachTotals(c) {
  const filed = c.filed === c.startYear, now = filed ? { wins: 0, losses: 0 } : c.season.records[c.teamId], sum = (f) => c.history.reduce((t, h) => t + f(h), 0), done = c.season.done && !filed, cup = done ? myCup(c) : null, own = c.book.drafts.flatMap((d) => d.picks.filter((x) => x.teamId === myTeamIn(c, d.year)));
  return { seasons: c.history.length + !filed, wins: sum((h) => h.wins) + now.wins, losses: sum((h) => h.losses) + now.losses, trips: sum((h) => +(h.tournament?.name === "National Tournament")) + +(cup?.id === "national"),
    conf: sum((h) => +h.confChampion) + +(done && c.season.cups[careerTeam(c).conferenceId].champion === c.teamId), titles: sum((h) => +(h.champion === (h.teamId ?? c.teamId))) + +(done && c.season.cups.national.champion === c.teamId), picks: own.length, first: own.filter((x) => x.pick <= ROUND).length };
}
