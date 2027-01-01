"use strict";
/* A small expect() on top of node:assert, so the tests need nothing installed. */
const nodeTest = require("node:test"), assert = require("node:assert/strict");
const sim = require("../load.js");

const contains = (a, b) => (typeof b === "object" && b !== null && Object.keys(b).length
  ? Object.keys(b).every(k => contains(a?.[k], b[k])) : require("util").isDeepStrictEqual(a, b));
function expect(actual, label) {
  const say = text => `${label ? label + ": " : ""}${text}`;
  const check = (ok, text) => assert.ok(ok, say(text));
  const build = not => ({
    toBe: x => check(Object.is(actual, x) !== not, `${actual} ${not ? "is" : "is not"} ${x}`),
    toEqual: x => (not ? assert.notDeepEqual(actual, x, label) : assert.deepEqual(actual, x, label)),
    toMatchObject: x => check(contains(actual, x) !== not, `${JSON.stringify(actual)} does not match ${JSON.stringify(x)}`),
    toMatch: x => check(x.test(actual) !== not, `${actual} does not match ${x}`),
    toContain: x => check(actual.includes(x) !== not, `${not ? "contains" : "is missing"} ${x}`),
    toHaveLength: n => check((actual.length === n) !== not, `has ${actual.length}, expected ${n}`),
    toBeUndefined: () => check((actual === undefined) !== not, `found ${actual}`),
    toBeNull: () => check((actual === null) !== not, `is ${actual}`),
    toBeGreaterThan: n => check((actual > n) !== not, `${actual} is not above ${n}`),
    toBeGreaterThanOrEqual: n => check((actual >= n) !== not, `${actual} is below ${n}`),
    toBeLessThan: n => check((actual < n) !== not, `${actual} is not below ${n}`),
    toBeLessThanOrEqual: n => check((actual <= n) !== not, `${actual} is above ${n}`),
    toBeCloseTo: (n, d = 2) => check((Math.abs(actual - n) < 0.5 * 10 ** -d) !== not, `${actual} is not close to ${n}`),
    toThrow: () => (not ? assert.doesNotThrow(actual) : assert.throws(actual)),
  });
  return { ...build(false), not: build(true) };
}
const { describe } = nodeTest;
const test = (name, f) => nodeTest.test(name, () => f());
test.each = rows => (name, f) => {
  for (const row of rows) {
    const args = Array.isArray(row) ? row : [row];
    test(name.replace(/%[sj]/, typeof args[0] === "string" ? args[0] || "(empty)" : JSON.stringify(args[0])), () => f(...args));
  }
};

const league = sim.generateLeague("test");
const STAT_KEYS = ["pts", "fgm", "fga", "tpm", "tpa", "ftm", "fta", "orb", "drb", "ast", "stl", "blk", "tov", "pf"];
/** A deterministic spread of pairings across the whole league, mismatches included. */
function pairing(i) {
  const n = league.teams.length;
  const home = league.teams[(i * 37) % n], away = league.teams[(i * 101 + 1 + (i % 7)) % n];
  return home.id === away.id ? { home, away: league.teams[(i * 37 + 1) % n] } : { home, away };
}

/**
 * Names that invented schools must not match. Division I names, plus other colleges whose
 * names are built the way our word lists build them (Ashford, Glenville and so on).
 */
const REAL_SCHOOLS = `Abilene Christian|Air Force|Akron|Alabama|Albany|Alcorn|American|Appalachian|Arizona|Arkansas|Army|Auburn|Austin Peay|Ball|Baylor|Bellarmine|Belmont|Binghamton|Boise|Boston|Bowling Green|Bradley|Brown|Bryant|Bucknell|Buffalo|Butler|Cal Poly|California|Campbell|Canisius|Central Connecticut|Charleston|Charlotte|Chattanooga|Chicago|Cincinnati|Clemson|Cleveland|Colgate|Colorado|Columbia|Connecticut|Coppin|Cornell|Creighton|Dartmouth|Davidson|Dayton|Delaware|Denver|DePaul|Detroit Mercy|Drake|Drexel|Duke|Duquesne|Elon|Evansville|Fairfield|Fairleigh Dickinson|Fordham|Fresno|Furman|Gardner-Webb|Georgetown|Georgia|Gonzaga|Grambling|Hampton|Hartford|Harvard|High Point|Hofstra|Holy Cross|Houston|Howard|Idaho|Illinois|Incarnate Word|Indiana|Iona|Iowa|Jackson|Jacksonville|Kansas|Kennesaw|Kent|Kentucky|La Salle|Lafayette|Lamar|Lehigh|Liberty|Lindenwood|Lipscomb|Longwood|Louisville|Loyola|Maine|Manhattan|Marist|Marquette|Marshall|Maryland|McNeese|Memphis|Mercer|Mercyhurst|Merrimack|Miami|Michigan|Minnesota|Mississippi|Missouri|Monmouth|Montana|Morehead|Morgan|Murray|Navy|Nebraska|Nevada|New Hampshire|New Haven|New Mexico|Niagara|Nicholls|Norfolk|Northeastern|Northwestern|Notre Dame|Oakland|Ohio|Oklahoma|Old Dominion|Omaha|Oral Roberts|Oregon|Pacific|Penn|Pepperdine|Pittsburgh|Portland|Prairie View|Presbyterian|Princeton|Providence|Purdue|Queens|Quinnipiac|Radford|Rhode Island|Rice|Richmond|Rider|Robert Morris|Rutgers|Sacramento|Sacred Heart|Saint Louis|Sam Houston|Samford|San Diego|San Francisco|San Jose|Santa Clara|Seattle|Seton Hall|Siena|Stanford|Stetson|Stonehill|Stony Brook|Syracuse|Tarleton|Temple|Tennessee|Texas|Toledo|Towson|Troy|Tulane|Tulsa|Utah|Valparaiso|Vanderbilt|Vermont|Villanova|Virginia|Wagner|Wake Forest|Washington|Weber|Wichita|Winthrop|Wisconsin|Wofford|Wright|Wyoming|Xavier|Yale|Youngstown|Alderson Broaddus|Ashford|Ashland|Bloomfield|Bluefield|Bridgewater|Elkhurst|Elmhurst|Fitchburg|Glendale|Glenville|Lindenwood|Linfield|Lynchburg|Millersville|Oakwood|Oakton|Oxford|Pinehurst|Ravensbourne|Redlands|Rockford|Rockhurst|Shippensburg|Springfield|Stockton|Stonehill|Sweet Briar|Westfield|Whitman|Whittier|Whitworth|Wingate`.split('|');

module.exports = { describe, test, expect, league, STAT_KEYS, pairing, REAL_SCHOOLS };
