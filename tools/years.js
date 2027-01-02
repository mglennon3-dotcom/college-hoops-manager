"use strict";
/**
 * Plays leagues for many years and writes docs/growth.md: whether rosters hold steady, and how stars turn out.
 *   node tools/years.js [--years 12] [--leagues 4]
 */
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");
const { writeFileSync } = require("fs"), { parseArgs } = require("util");
const sim = require("./load.js");
function play({ seed, years }) {
  const { generateLeague, Season, summerRosters, summerPackages, otherArenas, rosterStrength, powerRatings, Rng, GROWTH } = sim;
  const league = generateLeague(`years-${seed}`), rows = [], classes = new Map(), ended = [], grown = [], gains = [], springs = [];
  const at = (list, q) => list[Math.floor(q * (list.length - 1))], mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, sd = (l) => { const m = mean(l); return Math.sqrt(mean(l.map((x) => (x - m) ** 2))); };
  const first = league.teams.map(sim.reputation);
  for (let y = 0; y < years; y++) {
    const season = new Season(league, Season.start(league, `years-${seed}|${y}`), {}), s = season.state;
    while (!s.done) { const { day } = season.playDay(); if (GROWTH.checks.includes(day)) sim.seasonGrowth(league, s); }
    const players = league.teams.flatMap((t) => t.players), o = players.map((p) => p.overall).sort((a, b) => a - b), str = league.teams.map(rosterStrength).sort((a, b) => a - b);
    const margin = league.teams.map((t) => { const r = s.records[t.id]; return (s.teamStats[t.id].us.pts - s.teamStats[t.id].them.pts) / (r.wins + r.losses); });
    const by = (n) => mean(players.filter((p) => p.year === n).map((p) => p.overall));
    rows.push({ overall: mean(o), top: at(o, 0.99), best: o.at(-1), strength: mean(str), strengthSd: sd(str), bestTeam: str.at(-1), marginSd: sd(margin), scorer: Math.max(...players.map((p) => s.stats[p.id]).filter((x) => x?.gp >= 20).map((x) => x.pts / x.gp)), pts: mean(league.teams.map((t) => s.teamStats[t.id].us.pts / (s.records[t.id].wins + s.records[t.id].losses))),
      years: [1, 2, 3, 4].map(by), seed: s.cups.national.field.find((f) => f.teamId === s.cups.national.champion).seed, strengthCoach: mean(players.map((p) => p.ratings.strength)), iq: mean(players.map((p) => p.ratings.iq)), three: mean(players.map((p) => p.ratings.three)), usage: mean(players.map((p) => p.ratings.usage)) });
    for (const p of players) if (p.year === 4 && classes.has(p.id)) ended.push([p.stars, classes.get(p.id), p.overall, p.hidden.pace]);
    gains.push(...players.filter((p) => p.year < 4).map((p) => p.gain ?? 0));
    const was = new Map(players.map((p) => [p.id, [p.year, p.hidden.pace]])), net = powerRatings(league.teams.map((t) => t.id), s.games).net;
    const recruits = sim.makeClass(league, `years-${seed}`, 2027 + y); for (let d = 14; d <= 140; d++) sim.decideRecruits(league, recruits, d);
    const spring = sim.springMoves(league, s, null, recruits);
    springs.push({ all: players.length, portal: spring.portal.length, lost: spring.lost.length, early: spring.early.length, sits: league.teams.flatMap((t) => t.players).filter((p) => p.sits).length });
    const report = summerRosters(league, s, 2027 + y, undefined, net, null, true, recruits);
    springs.at(-1).freshmen = Object.values(report).reduce((n, r) => n + r.arrived.length, 0) - league.teams.flatMap((t) => t.players).filter((p) => p.movedUp && p.id.includes(`-${2027 + y}-`)).length;
    for (const r of Object.values(report)) for (const [id, a, b] of r.grew) { const [year, pace] = was.get(id); if (classes.has(id)) grown.push([pace, year, b - a]); }
    summerPackages(league, `years-${seed}|${y}`, null);
    otherArenas(league, s, null, new Rng(`arenas|${seed}|${y}`));
    for (const t of league.teams) for (const p of t.players) if (p.year === 1 && !p.movedUp) classes.set(p.id, p.overall);
  }
  const now = league.teams.map(sim.reputation), moved = now.map((x, i) => Math.abs(x - first[i]));
  return { springs, reputations: { first: sd(first), last: sd(now), moved: mean(moved), far: moved.filter((x) => x >= 10).length, top: first.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).slice(0, 25).filter(([, i]) => now.filter((y) => y > now[i]).length < 25).length }, rows, ended, grown, gains, size: classes.size / years };
}
if (!isMainThread) parentPort.postMessage(play(workerData));
else (async () => {
  const { values: a } = parseArgs({ options: { years: { type: "string", default: "12" }, leagues: { type: "string", default: "4" }, out: { type: "string", default: "docs/growth.md" } } });
  const runs = await Promise.all(Array.from({ length: +a.leagues }, (_, seed) => new Promise((res, rej) => new Worker(__filename, { workerData: { seed, years: +a.years } }).on("message", res).on("error", rej))));
  const mean = (l) => (l.length ? l.reduce((x, y) => x + y, 0) / l.length : NaN), f = (x, d = 1) => x.toFixed(d);
  const ended = runs.flatMap((r) => r.ended), grown = runs.flatMap((r) => r.grown), q = (l, p) => [...l].sort((x, y) => x - y)[Math.floor(p * (l.length - 1))];
  const avg = (y, k) => mean(runs.map((r) => r.rows[y][k]));
  const senior = ended.map((e) => e[2]), good = q(senior, 0.9);
  const text = ["# Player growth", "", `Written by \`node tools/years.js\`. ${a.leagues} leagues, ${a.years} full seasons each. There is no real-world source for the growth numbers yet; they are my estimates, checked for staying steady.`, "",
    "## Do rosters hold steady?", "", "| Season | Average overall | Top 1% | Best player | Average team | Spread of teams | Best team | Spread of scoring margin | Top scorer | Points | Freshmen | Sophomores | Juniors | Seniors |", "|---:|" + "---:|".repeat(13),
    ...Array.from({ length: +a.years }, (_, y) => `| ${y + 1} | ${["overall", "top", "best", "strength"].map((k) => f(avg(y, k))).join(" | ")} | ${f(avg(y, "strengthSd"), 2)} | ${f(avg(y, "bestTeam"))} | ${f(avg(y, "marginSd"), 2)} | ${f(avg(y, "scorer"))} | ${f(avg(y, "pts"))} | ${[0, 1, 2, 3].map((i) => f(mean(runs.map((r) => r.rows[y].years[i])))).join(" | ")} |`), "",
    `Real teams’ season scoring margins have a spread of about 6.5 (see calibration.md, which checks a new league’s first season). In the last season here it’s ${f(avg(+a.years - 1, "marginSd"))}, so after several years ours are somewhat further apart than real teams.`, "",
    `A class has about ${f(mean(runs.map((r) => r.size)), 0)} players.`, "",
    "## Who leaves each spring", "", (() => { const all = runs.flatMap((r) => r.springs), m = (k) => mean(all.map((x) => x[k])); return [
      "| | Real | Simulated |", "|---|---:|---:|",
      `| Players entering the transfer portal | 35–40% | ${f(100 * m("portal") / m("all"))}% |`, `| Of those, playing for no other school here | 29% | ${f(100 * m("lost") / m("portal"))}% |`,
      `| Leaving early for the draft | about 30 | ${f(m("early"), 0)} |`, "", `The transfer figures are the project owner’s targets for 2025 and 2025-26. The draft one is from 2026: 71 early entries, less those who withdrew, including a few from abroad. ${f(m("sits"), 0)} players a year have to sit out after a second transfer, and ${f(m("freshmen"), 0)} freshmen arrive.`].join("\n"); })(), "",
    "## Do programs rise and fall?", "", (() => { const r = (k) => mean(runs.map((x) => x.reputations[k])); return `Over ${a.years} seasons a program’s reputation moves ${f(r("moved"))} points on average, and ${f(r("far"), 0)} of 360 move 10 or more. Of the 25 best-known programs at the start, ${f(r("top"), 0)} are still in the top 25. The spread goes from ${f(r("first"))} to ${f(r("last"))}.`; })(), "",
    "## How stars turn out", "", `For players followed from their first year to their last. "Very good" is ${good} or better as a senior, the top tenth.`, "", "| Stars | Players | Overall as a freshman | As a senior | Very good | Bust (below the average senior) |", "|---:|---:|---:|---:|---:|---:|",
    ...[5, 4, 3, 2, 1].map((s) => { const l = ended.filter((e) => e[0] === s); return `| ${s} | ${l.length} | ${f(mean(l.map((e) => e[1])))} | ${f(mean(l.map((e) => e[2])))} | ${f(100 * mean(l.map((e) => +(e[2] >= good))))}% | ${f(100 * mean(l.map((e) => +(e[2] < mean(senior)))))}% |`; }), "",
    `${f(100 * ended.filter((e) => e[2] >= good && e[0] <= 3 && e[0] >= 2).length / ended.filter((e) => e[2] >= good).length)}% of the very good seniors came in with two or three stars.`, "",
    "## When they improve", "", `Average change in overall each summer. In ${f(100 * grown.filter((g) => g[2] === 0).length / grown.length, 0)}% of summers a player doesn’t change, and in ${f(100 * grown.filter((g) => g[2] < 0).length / grown.length, 0)}% he gets worse. Another ${f(mean(runs.flatMap((r) => r.gains)))} a year comes during the season on average.`, "", "| Pace | Share | After year 1 | After year 2 | After year 3 |", "|---|---:|---:|---:|---:|",
    ...["quick", "normal", "late"].map((p) => `| ${p[0].toUpperCase() + p.slice(1)} | ${f(100 * grown.filter((g) => g[0] === p).length / grown.length, 0)}% | ${[1, 2, 3].map((y) => `+${f(mean(grown.filter((g) => g[0] === p && g[1] === y).map((g) => g[2])))}`).join(" | ")} |`), ""].join("\n");
  writeFileSync(a.out, text); console.log(text);
  console.error("ratings by year", JSON.stringify(Array.from({ length: +a.years }, (_, y) => ["strengthCoach", "iq", "three", "usage"].map((k) => +f(avg(y, k))))), "champion seeds", runs.map((r) => r.rows.map((x) => x.seed).join(",")).join(" | "));
})();
