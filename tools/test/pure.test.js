"use strict";
const { exp, ln, Rng, SIM_FILES } = require("../load.js");
const { expect, test } = require("./helpers.js");
const { readdirSync, readFileSync } = require("fs");
const { join } = require("path");

/** Math functions whose last digit may differ between browsers, and anything unseeded. */
const BANNED = /Math\.(random|exp|log\w*|pow|sin|cos|tan|a?tan2?|cbrt|hypot|expm1|sinh|cosh|tanh)\b|\*\*|Date\b|performance\.|crypto\.|localeCompare|toLocale/;
const js = (file) => readFileSync(join(__dirname, '../../js', file), 'utf8');
/** The page, and anything that only exists in a browser or only in Node. */
const OUTSIDE = /\b(document|window|location|localStorage|indexedDB|navigator|fetch|require|process|setTimeout)\b/;
test('the sim uses only exactly reproducible operations and never touches the page', () => {
  for (const file of SIM_FILES) {
    const code = js(file + '.js').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').replace(/'[^'\n]*'/g, "''");
    expect(code.match(BANNED)?.[0], file).toBeUndefined();
    expect(code.match(OUTSIDE)?.[0], file).toBeUndefined();
  }
});
test('the page loads the sim files in the same order as the tools', () => {
  const html = readFileSync(join(__dirname, '../../index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script src="js\/(\w+)\.js">/g)].map((m) => m[1]);
  expect(scripts).toEqual([...SIM_FILES, 'link', 'career', 'talks', 'money', 'boosters', 'recruiting', 'hiring', 'history', 'gameday', 'jobs', 'scheduling', 'stories', 'save', 'ui', 'pages', 'recruitpages', 'links', 'sorting', 'live', 'main']);
});
test('the game does not use real tournament branding', () => {
  for (const file of readdirSync(join(__dirname, '../../js'))) {
    expect(js(file).match(/Sweet (16|Sixteen)|Elite (8|Eight)|Final Four|First Four|March Madness|Big Dance/i)?.[0], file).toBeUndefined();
  }
});
test('exp and ln match the built-ins closely', () => {
  for (let x = -20; x <= 20; x += 0.37) {
    expect(Math.abs(exp(x) / Math.exp(x) - 1)).toBeLessThan(1e-13);
    expect(Math.abs(ln(Math.exp(x)) - x)).toBeLessThan(1e-13 * Math.max(1, Math.abs(x)));
  }
});
test('the generator is uniform, normal draws are standard, and seeds are independent', () => {
  const rng = new Rng('stats');
  const n = 200_000;
  let u = 0, m = 0, sq = 0;
  for (let i = 0; i < n; i++) {
    u += rng.next();
    const z = rng.normal();
    m += z;
    sq += z * z;
  }
  expect(u / n).toBeCloseTo(0.5, 2);
  expect(m / n).toBeCloseTo(0, 1);
  expect(sq / n).toBeCloseTo(1, 1);
  expect(new Rng('1').next()).not.toBe(new Rng('2').next());
});
