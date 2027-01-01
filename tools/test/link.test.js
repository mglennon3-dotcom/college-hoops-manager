"use strict";
const { fromQuery, toQuery } = require("../load.js");
const { expect, test } = require("./helpers.js");

const ids = new Set(['a', 'b-c']);
const game = { home: 'a', away: 'b-c', seed: 'x & y=1', neutral: true, version: 3,
  homePackages: { offense: 'fiveOut', defense: 'zone131' }, awayPackages: {},
  report: 'r1', decisions: { 'a-1': true, 'a-2': true, 'b-c-3': false },
};
test('a link round-trips', () => {
  expect(fromQuery(toQuery(game), ids)).toEqual(game);
  expect(fromQuery(toQuery({ ...game, neutral: false }), ids)?.neutral).toBe(false);
});
test('unknown packages in a link are ignored', () => {
  expect(fromQuery('?home=a&away=b-c&seed=1&ho=toString&ad=nope', ids)).toMatchObject({ homePackages: {}, awayPackages: {} });
});
test.each(['', '?home=a', '?home=a&away=zzz&seed=1', '?home=a&away=a&seed=1', '?home=a&away=b-c&seed=%20'])('rejects %j', (q) => { expect(fromQuery(q, ids)).toBeNull(); });
