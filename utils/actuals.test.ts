import assert from 'node:assert/strict';
import { accountActual, totalActual, actualCategories, costsCsv } from './actuals.ts';

const cost = (amount: number, date = '2026-12-01') => ({ id: 'c' + amount, date, supplier: 'S', description: 'd', amount });
const acc = (total: number, costs: ReturnType<typeof cost>[], forecast?: number) =>
  ({ id: 'a' + total, code: '1301', name: 'A', total, lines: [], costs, forecast });

assert.deepEqual(accountActual(acc(1000, [cost(300), cost(200)])), { budget: 1000, spent: 500, forecast: 1000, variance: 0 });
assert.deepEqual(accountActual(acc(1000, [cost(1200)])), { budget: 1000, spent: 1200, forecast: 1200, variance: -200 }); // sforato
assert.deepEqual(accountActual(acc(1000, [cost(100)], 800)), { budget: 1000, spent: 100, forecast: 800, variance: 200 }); // stima manuale
const cats = [{ id: 'k', code: '1300', name: 'CAST', total: 2000, accounts: [acc(1000, [cost(300)]), acc(1000, [])] }];
assert.deepEqual(totalActual(cats), { budget: 2000, spent: 300, forecast: 2000, variance: 0 });
assert.equal(actualCategories(cats)[0].total, 300);
const csv = costsCsv(cats);
assert.ok(csv.includes('"2026-12-01";"1301"') && csv.includes('"300,00"'));
console.log('actuals ok');
