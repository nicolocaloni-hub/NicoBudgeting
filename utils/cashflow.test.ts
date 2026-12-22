import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Rome'; // il difetto si vedeva solo in un fuso con l'ora legale
const { addDays, cashflowTotals, dailyBalances, formatDay, outsidePeriod, periodError, todayISO } = await import('./cashflow.ts');

const S = { productionId: 'p', startDate: '2026-03-27', endDate: '2026-04-01', initialCash: 1000, threshold: 900 };
const mv = (date: string, amount: number, type: 'in' | 'out' = 'out') => ({ id: date + amount, date, amount, type, category: '', note: '' });

// ora legale di marzo e ora solare di ottobre: ogni giorno compare una volta sola
const days = dailyBalances(S, [mv('2026-03-29', 100), mv('2026-03-30', 50, 'in'), mv('2026-05-01', 7)]);
assert.deepEqual(days.map(d => d.date), ['2026-03-27', '2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31', '2026-04-01']);
assert.deepEqual(days.map(d => d.balance), [1000, 1000, 900, 950, 950, 950]);
assert.equal(dailyBalances({ ...S, startDate: '2026-10-24', endDate: '2026-10-26' }, []).length, 3);
assert.equal(addDays('2026-03-29', 1), '2026-03-30');
assert.equal(addDays('2026-03-30', -1), '2026-03-29');
assert.equal(addDays('2024-02-28', 1), '2024-02-29');

// dopo mezzanotte in Italia è già il giorno nuovo
assert.equal(todayISO(new Date('2026-06-10T22:30:00Z')), '2026-06-11');
assert.equal(formatDay('2026-03-29'), '29/03/2026');
assert.equal(formatDay(''), '—');

// centesimi senza errori di virgola mobile
assert.equal(cashflowTotals(0, [mv('a', 0.1, 'in'), mv('b', 0.2, 'in')]).balance, 0.3);
assert.equal(outsidePeriod(S, [mv('2026-05-01', 7), mv('2026-03-27', 1)]).length, 1);

assert.equal(periodError('2026-01-01', '2026-01-01'), null);
assert.ok(periodError('2026-01-02', '2026-01-01') && periodError('', '2026-01-01') && periodError('2026-01-01', '2062-01-01'));
assert.deepEqual(dailyBalances({ ...S, endDate: '9999-12-31' }, []), []);
console.log('ok cashflow');
