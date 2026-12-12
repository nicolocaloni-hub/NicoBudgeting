import assert from 'node:assert/strict';
import { TAX_CREDIT_PRESETS, estimateTaxCredit } from './taxCredit.ts';

const p = (id: string) => TAX_CREDIT_PRESETS.find(x => x.id === id)!;

assert.equal(estimateTaxCredit(1_000_000, p('film-indip')).credit, 400_000);
// scaglioni: 5M*40% + 5M*35% + 2M*30% = 2.000.000 + 1.750.000 + 600.000
assert.equal(estimateTaxCredit(12_000_000, p('film-indip-alta')).credit, 4_350_000);
assert.equal(estimateTaxCredit(3_000_000, p('film-indip-alta')).credit, 1_200_000);
assert.equal(estimateTaxCredit(200_000, p('estero')).credit, 0);
assert.equal(estimateTaxCredit(200_000, p('estero')).belowMinimum, true);
assert.equal(estimateTaxCredit(1_000_000, p('tv'), 0.35).credit, 350_000);
const e = estimateTaxCredit(100_000, p('film-indip'));
assert.equal(e.firstTranche + e.balance, e.credit);
assert.equal(e.firstTranche, 28_000);
assert.equal(estimateTaxCredit(-5, p('film-indip')).credit, 0);
console.log('taxcredit ok');
