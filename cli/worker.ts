import { parentPort, workerData } from 'node:worker_threads';
import { merge, seasonTotals, type Totals } from './aggregate.ts';

const { seeds } = workerData as { seeds: string[] };
const totals: Totals = {};
for (const seed of seeds) {
  merge(totals, seasonTotals(seed));
  parentPort!.postMessage({ done: 1 });
}
parentPort!.postMessage({ totals });
