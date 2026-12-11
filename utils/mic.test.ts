import assert from 'node:assert/strict';
import { computeMic } from './mic.ts';

const acc = (code: string, total: number, fringe = 0, mic?: string) =>
  ({ id: code, code, name: 'c' + code, total, mic, lines: [{ id: 'l' + code, description: '', amount: '1', multiplierX: '1', rate: '0', unit: 'D', fringeIds: [], total, fringeTotal: fringe }] });
const cat = (code: string, accounts: ReturnType<typeof acc>[]) => ({ id: code, code, name: code, total: 0, accounts });

// CP = 1000: regia 400 (di cui 100 contributi) -> sopra la linea netto 300 = esattamente il 30%
const cats = [cat('1200', [acc('1201', 400, 100)]), cat('3400', [acc('3401', 425)]), cat('9999', [acc('9901', 50)])];
const mk = [{ id: 'm1', name: 'Spese generali', rate: 0.05, amount: 50 }, { id: 'm2', name: 'Producer fee', rate: 0.075, amount: 75 }];
const s = computeMic(cats, mk);
assert.equal(s.cp, 1000);
assert.equal(s.rows['2.1'].total, 400);
assert.equal(s.rows['6.4'].total, 425);
assert.equal(s.rows['7.1'].total, 50);
assert.equal(s.rows['7.3'].total, 75);
assert.equal(s.unassigned.total, 50);           // codice sconosciuto: da assegnare
assert.ok(s.checks.every(c => c.ok));
assert.equal(s.eligible, 825);                   // 400 regia + 425 montaggio; generali, fee e non assegnati esclusi

// sopra la linea oltre il tetto: eleggibile limitato al 30% del CP (+ contributi)
const s2 = computeMic([cat('1300', [acc('1301', 600, 0)]), cat('3400', [acc('3401', 400)])], []);
assert.equal(s2.checks[0].ok, false);
assert.equal(s2.eligible, 300 + 400);
// abbinamento manuale sul conto vince sul codice categoria
assert.equal(computeMic([cat('3400', [acc('3401', 10, 0, '6.6')])], []).rows['6.6'].total, 10);
console.log('mic ok');
