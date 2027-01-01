"use strict";
const { parentPort, workerData } = require("worker_threads");
const { merge, seasonTotals } = require("./aggregate.js");
const { seeds } = workerData;
const totals = {};
for (const seed of seeds) {
  merge(totals, seasonTotals(seed));
  parentPort.postMessage({ done: 1 });
}
parentPort.postMessage({ totals });
