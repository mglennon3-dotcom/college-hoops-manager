import { expect, test } from 'vitest';
import { fromQuery, toQuery } from '../src/ui/link.ts';

const ids = new Set(['a', 'b-c']);
const game = { home: 'a', away: 'b-c', seed: 'x & y=1', neutral: true, version: 3 };

test('a link round-trips', () => {
  expect(fromQuery(toQuery(game), ids)).toEqual(game);
  expect(fromQuery(toQuery({ ...game, neutral: false }), ids)?.neutral).toBe(false);
});

test.each(['', '?home=a', '?home=a&away=zzz&seed=1', '?home=a&away=a&seed=1', '?home=a&away=b-c&seed=%20'])(
  'rejects %j', (q) => { expect(fromQuery(q, ids)).toBeNull(); },
);
