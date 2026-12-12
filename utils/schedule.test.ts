import assert from 'node:assert/strict';
import { summarizeSchedule, applySchedule, castVarName } from './schedule.ts';

// 3 giorni: [s1 s2] | [s3] | [s4]; Mario in s1,s3 ; Lucia in s2 ; comparse in s4
const slice = {
  project: { id: 'p', name: 'Film' },
  scenes: [{ id: 's1', elementIds: ['mario'] }, { id: 's2', elementIds: ['lucia'] }, { id: 's3', elementIds: ['mario'] }, { id: 's4', elementIds: ['folla'] }, { id: 's5', elementIds: ['mario'] }],
  elements: [{ id: 'mario', name: 'Mario Rossi', category: 'Cast' }, { id: 'lucia', name: 'Lucìa Bianchi', category: 'Cast' }, { id: 'folla', name: 'Folla', category: 'Comparse' }],
  stripboards: [{ strips: [
    { sceneId: 's1', order: 1 }, { sceneId: 's2', order: 2 }, { sceneId: '', order: 3, isDayBreak: true },
    { sceneId: 's3', order: 4 }, { sceneId: '', order: 5, isDayBreak: true }, { sceneId: '', order: 6, isDayBreak: true },
    { sceneId: 's4', order: 7 }, { sceneId: '', order: 8, isDayBreak: true },
  ] }],   // s5 non pianificata: non conta
};
const sum = summarizeSchedule(slice);
assert.equal(sum.days, 3);
assert.deepEqual(sum.cast, [{ name: 'Mario Rossi', days: 2 }, { name: 'Lucìa Bianchi', days: 1 }]);
assert.equal(sum.extrasDays, 1);
assert.equal(castVarName('Lucìa Bianchi'), 'CAST_LUCIA_BIANCHI');

// senza strisce di fine giornata: date delle scene
assert.equal(summarizeSchedule({ project: { id: 'p', name: 'x' }, scenes: [{ id: 'a', shootDay: '2027-01-04' }, { id: 'b', shootDay: '2027-01-04' }, { id: 'c', shootDay: '2027-01-05' }] }).days, 2);

const g = applySchedule([{ id: 'g1', name: 'GIORNI', value: 30, description: '' }, { id: 'x', name: 'PREP', value: 4, description: 'a mano' },
  { id: 'old', name: 'CAST_VECCHIO', value: 9, description: 'Giorni di X (da Scheduling Pro)' }], sum, 5);
const v = Object.fromEntries(g.map(x => [x.name, x.value]));
assert.equal(v.GIORNI, 3); assert.equal(v.SETTIMANE, 1); assert.equal(v.PREP, 4); assert.equal(v.CAST_MARIO_ROSSI, 2);
assert.equal(v.CAST_VECCHIO, undefined);
assert.equal(g.find(x => x.name === 'GIORNI')!.id, 'g1');   // stesso id: le formule restano valide
console.log('schedule ok');
