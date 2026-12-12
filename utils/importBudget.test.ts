import assert from 'node:assert/strict';
import { parseCsv, parseRows, mergeImport } from './importBudget.ts';
import { recalculateBudget } from './calculations.ts';

// CSV italiano con ; e numeri all'italiana
const csv = '﻿Conto;Descrizione;Q.tà;Unità;X;Tariffa\n1301;Protagonista;30;Giorni;1;"3.500,00"\n1301;Coprotagonista;20;gg;;2200\n;Totale conto;;;;\n3401;Montatore;12;Sett.;1;1800\n';
const rows = parseCsv(csv);
assert.equal(rows.length, 5);
const r = parseRows(rows);
assert.equal(r.lines.length, 3);
assert.deepEqual(r.lines[0], { acct: '1301', category: '', accountName: '', line: { description: 'Protagonista', amount: '30', unit: 'D', multiplierX: '1', rate: '3.500,00' } });
assert.equal(r.lines[2].line.unit, 'W');

// stile Movie Magic in inglese: riga-titolo del conto, poi le voci; solo Total senza Rate
const mmb = [['Budget export'], ['Acct#', 'Description', 'Amount', 'Units', 'X', 'Total'], ['1801', 'CAMERA OPERATOR', '', '', '', ''],
  ['', 'Operator', 6, 'Weeks', 1, 12600], ['', 'Total Fringes', '', '', '', 2000]];
const m = parseRows(mmb);
assert.deepEqual(m.lines.map(l => [l.acct, l.accountName, l.line.rate, l.line.amount]), [['1801', 'CAMERA OPERATOR', '12600', '6']]);

// unione: sostituisce il conto esistente, crea quelli nuovi
const base = [{ id: 'c', code: '1300', name: 'CAST', total: 0, accounts: [{ id: 'a', code: '1301', name: 'Attori', total: 0, lines: [{ id: 'old', description: 'vecchia', amount: '1', multiplierX: '1', rate: '99', unit: 'D' as const, fringeIds: [], total: 0 }] }] }];
const merged = recalculateBudget(mergeImport(base, r.lines, 'replace'), [], []);
assert.equal(merged.find(c => c.code === '1300')!.accounts[0].lines.length, 2);
assert.equal(merged.find(c => c.code === '1300')!.total, 30 * 3500 + 20 * 2200);
assert.equal(merged.find(c => c.code === '3400')!.accounts[0].code, '3401');
assert.equal(mergeImport(base, r.lines, 'append').find(c => c.code === '1300')!.accounts[0].lines.length, 3);
assert.deepEqual(parseRows([['a', 'b']]).lines, []);
console.log('import ok');
