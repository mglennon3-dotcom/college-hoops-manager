"use strict";
const { readFileSync, readdirSync } = require("fs"), { join } = require("path");
const sim = require("../load.js");
const { test, expect, league } = require("./helpers.js");
const { nextSeasonByPosition, GROWTH, newCareer, openSeason, simulation, careerTeam, openPortal } = sim;

test("the game speaks American English", () => {
  const british = /\b(dearer|whilst|amongst|towards|afterwards|fortnight|favour\w*|colour\w*|centre\w*|programmes?|honour\w*|behaviour|neighbour\w*|labour|rumour\w*|harbour|defence|offence|licence|practis\w+|organis\w+|recognis\w+|realis\w+|specialis\w+|apologis\w+|travell\w+|cancell\w+|judgement|grey|cheque|maths|learnt|sacked|untick|tick|squad|put it right)\b/i, dir = join(__dirname, "../../js"), found = [];
  for (const file of readdirSync(dir)) { const text = readFileSync(join(dir, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, ""); for (const line of text.split("\n")) for (const m of line.matchAll(/[`'"][^`'"]* [^`'"]*[`'"]/g)) { const hit = british.exec(m[0]); if (hit && !/=>|\(s\b|squad\b.*\(/.test(m[0])) found.push(`${file}: ${m[0].slice(0, 80)}`); } }
  expect(found).toEqual([]);
});
test("next season by position counts who graduates, who might leave and who has signed", () => {
  const c = newCareer({ id: "need", coach: "T", teamId: league.teams[12].id, league: JSON.parse(JSON.stringify(league)) }); openSeason(c); c.stopForInjuries = false; const t = careerTeam(c), check = () => { for (const x of nextSeasonByPosition(c)) { expect(x.back.length + x.out.length).toBe(t.players.filter(p => p.position === x.pos).length); expect(x.need[0]).toBeLessThanOrEqual(x.need[1]); expect(x.usual).toBe(GROWTH.positions[x.pos]); } };
  check(); const old = t.players.filter(p => p.year >= 4); for (const x of nextSeasonByPosition(c)) for (const o of x.out) if (o.why === "graduates") { expect(o.sure).toBe(true); expect(old.includes(o.p)).toBe(true); } expect(nextSeasonByPosition(c).flatMap(x => x.out).filter(o => o.why === "graduates").length).toBe(old.length);
  const pos = 1, before = nextSeasonByPosition(c)[0].need[1], r = c.recruiting.class.find(x => x.position === pos); r.commit = c.teamId; expect(nextSeasonByPosition(c)[0].need[1]).toBe(Math.max(0, before - 1)); r.commit = null;
  const s = simulation(c, "end"); while (!s.step()); check(); openPortal(c); expect(nextSeasonByPosition(c).flatMap(x => x.out)).toEqual([]);
});
