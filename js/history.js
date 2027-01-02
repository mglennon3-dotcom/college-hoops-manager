"use strict";
/* The record book: everything worth remembering after a season is over. No page access here.
   c.book.drafts   newest first: {year, picks: [{pick, id, name, position, year, overall, stars, teamId}]}, and first: true if only the
                   first 30 places are known. Places missing from a full draft went to players from abroad.
   c.book.players  your players: id -> {name, position, stars, seasons: [[year, ...BOOK_STATS]], pick, drafted}
   c.book.awards   newest first: {year, player, freshman, defender, team: [5], conf: {id, player, team: [5]}}, each {id, name, position, year, teamId, pts, reb, ast, stl, blk}
   One line per past season is in c.history. */
const BOOK_STATS = ["gp", "sec", "pts", "reb", "ast", "stl", "blk", "tpm", "overall"];
/** Awards: how much a team's strength counts next to what a player did a game, and the share of games he has to play. */
const AWARDS = { strength: 0.3, defense: 0.12, games: 0.65 };
const freshBook = () => ({ drafts: [], players: {}, awards: [] });
const bookLine = (c, p) => { const x = c.season.stats[p.id]; return x && [c.startYear, x.gp, Math.round(x.sec), x.pts, x.orb + x.drb, x.ast, x.stl, x.blk, x.tpm, p.overall]; };
/** Writes this season's numbers for the players who were yours. */
function filePlayers(c, players) {
  for (const p of players) {
    const line = bookLine(c, p); if (!line) continue;
    const x = (c.book.players[p.id] ??= { stars: p.stars, seasons: [] }); Object.assign(x, { name: p.name, position: p.position });
    if (!x.seasons.some((s) => s[0] === c.startYear)) x.seasons.push(line);
  }
}
/** The season's awards, from what players did and how good their teams were. */
function seasonAwards(c) {
  const net = new Map(rankings(c).map((x) => [x.id, x.net])), list = [];
  for (const t of c.league.teams) {
    const r = c.season.records[t.id], games = r.wins + r.losses;
    for (const p of t.players) {
      const x = c.season.stats[p.id]; if (!x || x.gp < AWARDS.games * games) continue; const per = (n) => Math.round(10 * n / x.gp) / 10;
      list.push({ value: workRate(x, x.sec) * x.sec / 2400 / x.gp + AWARDS.strength * net.get(t.id), stops: (2 * x.stl + 1.8 * x.blk + 0.35 * x.drb) / x.gp + AWARDS.defense * net.get(t.id), conf: t.conferenceId,
        who: { id: p.id, name: p.name, position: p.position, year: p.year, teamId: t.id, pts: per(x.pts), reb: per(x.orb + x.drb), ast: per(x.ast), stl: per(x.stl), blk: per(x.blk) } });
    }
  }
  list.sort((a, b) => b.value - a.value); const ours = careerTeam(c).conferenceId, near = list.filter((x) => x.conf === ours), five = (l) => l.slice(0, 5).map((x) => x.who);
  return { year: c.startYear, player: list[0].who, freshman: list.find((x) => x.who.year === 1)?.who ?? null, defender: list.reduce((a, b) => (b.stops > a.stops ? b : a)).who, team: five(list), conf: { id: ours, player: near[0]?.who ?? null, team: five(near) } };
}
const AWARD_NAMES = { player: "National Player of the Year", freshman: "National Freshman of the Year", defender: "National Defender of the Year" };
/** What one player won that year, in words. */
function awardsWon(a, id) {
  return [...Object.keys(AWARD_NAMES).filter((k) => a[k]?.id === id).map((k) => AWARD_NAMES[k]), ...(a.team.some((x) => x.id === id) ? ["All-America team"] : []), ...(a.conf.player?.id === id ? ["Conference Player of the Year"] : []), ...(a.conf.team.some((x) => x.id === id) ? ["All-conference team"] : [])];
}
/** When the season ends, before anybody leaves. */
function fileSeason(c) {
  if (c.book.awards.some((a) => a.year === c.startYear)) return;
  filePlayers(c, careerTeam(c).players); const a = seasonAwards(c); c.book.awards.unshift(a);
  const mine = careerTeam(c).players.map((p) => ({ id: p.id, name: p.name, won: awardsWon(a, p.id) })).filter((x) => x.won.length);
  send(c, { kind: "awards", title: mine.length ? `Season awards: ${mine.length === 1 ? mine[0].name : `${mine.length} of your players`} honored` : "Season awards", mine, award: a });
}
/** After the draft. `info` is player id -> who he was. */
function fileDraft(c, picks, info) {
  c.book.drafts = [{ year: c.startYear, picks: picks.map((x) => { const p = info.get(x.id); return { pick: x.pick, id: x.id, name: p.name, position: p.position, year: p.year, overall: p.overall, stars: p.stars, teamId: p.teamId }; }).sort((a, b) => a.pick - b.pick) }, ...c.book.drafts.filter((d) => d.year !== c.startYear)];
  markPicks(c, c.book.drafts[0]);
}
function markPicks(c, d) { for (const x of d.picks) { const p = c.book.players[x.id]; if (p && x.teamId === c.teamId) { p.pick = x.pick; p.drafted = d.year; } } }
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
  const now = c.season.records[c.teamId], sum = (f) => c.history.reduce((t, h) => t + f(h), 0), done = c.season.done, cup = done ? myCup(c) : null, own = c.book.drafts.flatMap((d) => d.picks).filter((x) => x.teamId === c.teamId);
  return { seasons: c.history.length + 1, wins: sum((h) => h.wins) + now.wins, losses: sum((h) => h.losses) + now.losses, trips: sum((h) => +(h.tournament?.name === "National Tournament")) + +(cup?.id === "national"),
    conf: sum((h) => +h.confChampion) + +(done && c.season.cups[careerTeam(c).conferenceId].champion === c.teamId), titles: sum((h) => +(h.champion === c.teamId)) + +(done && c.season.cups.national.champion === c.teamId), picks: own.length, first: own.filter((x) => x.pick <= ROUND).length };
}
