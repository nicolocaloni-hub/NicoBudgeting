import assert from 'node:assert/strict';
import { evaluate, tryEvaluate, recalculateBudget, summarize, isFormula } from './calculations.ts';
const G = [{ id: 'g', name: 'SETTIMANE', value: 8, description: '' }];
const cases: [string, number][] = [['5',5],['1.200,50',1200.5],['1.500',1500],['1.5',1.5],['1500,5',1500.5],
 ['SETTIMANE*5',40],['settimane x 5',40],['3x5',15],['(6+2)*1,5',12],['10%',0.1],['=2+3',5],['abc',0],['',0],['5/0',0],['-3+10',7]];
for (const [i, e] of cases) assert.equal(evaluate(i, G), e, i);
for (const bad of ['abc','5 5','SETTIMANA*5','(2+3','2**3']) assert.equal(tryEvaluate(bad, G), null, bad);
for (const zero of ['','0','SETTIMANE*0','5-5']) assert.equal(tryEvaluate(zero, G), 0, zero);
assert.equal(tryEvaluate('10.000', G), 10000);
assert.ok(isFormula('SETTIMANE*5') && !isFormula('1.200,50') && !isFormula('12'));
const F = [{ id: 'f', name: 'INPS', rate: 0.3, isAppliedByDefault: true, cap: 1000 }];
const line = { id:'l', description:'', amount:'10', multiplierX:'1', rate:'200', unit:'D', fringeIds:['f'], total:0 };
const cats = recalculateBudget([{ id:'c', code:'1200', name:'REGIA', total:0, accounts:[{ id:'a', code:'1201', name:'R', total:0, lines:[line] }] },
  { id:'c2', code:'3400', name:'MONT', total:0, accounts:[{ id:'a2', code:'3401', name:'M', total:0, lines:[{...line, id:'l2', fringeIds:[]}] }] }], G, F);
assert.equal(cats[0].total, 2300); // 2000 + 30% di min(2000,1000)
const s = summarize(cats, [{ id:'m', name:'Imprevisti', rate:0.1 }], '5.000', G);
assert.equal(s.net, 4300); assert.equal(s.fringes, 300); assert.equal(s.grandTotal, 4730); assert.equal(s.variance, 270);
assert.equal(s.sections.find(x=>x.key==='atl')!.total, 2300); assert.equal(s.sections.find(x=>x.key==='post')!.total, 2000);
console.log('ok', cases.length + 8, 'assert');
