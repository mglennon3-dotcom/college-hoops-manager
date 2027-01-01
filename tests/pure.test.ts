import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { exp, ln } from '../src/sim/mathx.ts';
import { Rng } from '../src/sim/rng.ts';

/** Math functions whose last digit may differ between browsers, and anything unseeded. */
const BANNED = /Math\.(random|exp|log\w*|pow|sin|cos|tan|a?tan2?|cbrt|hypot|expm1|sinh|cosh|tanh)\b|\*\*|Date\b|performance\.|crypto\.|localeCompare|toLocale/;

test('the sim uses only exactly reproducible operations', () => {
  const dir = new URL('../src/sim/', import.meta.url);
  for (const file of readdirSync(dir)) {
    const code = readFileSync(new URL(file, dir), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(code.match(BANNED)?.[0], file).toBeUndefined();
    for (const [, from] of code.matchAll(/from '([^']+)'/g)) expect(from, file).toMatch(/^\.\//);
  }
});

test('the game does not use real tournament branding', () => {
  for (const dir of ['../src/sim/', '../src/ui/']) {
    const url = new URL(dir, import.meta.url);
    for (const file of readdirSync(url)) {
      const text = readFileSync(new URL(file, url), 'utf8');
      expect(text.match(/Sweet (16|Sixteen)|Elite (8|Eight)|Final Four|First Four|March Madness|Big Dance/i)?.[0], file).toBeUndefined();
    }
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
