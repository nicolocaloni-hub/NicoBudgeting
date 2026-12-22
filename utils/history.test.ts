import assert from 'node:assert/strict';
import { UndoHistory } from './history.ts';

const h = new UndoHistory<{ a: number; b: object }>(2);
const b = {};
h.record({ a: 1, b });
h.record({ a: 1, b });            // identico: nessun passo
assert.equal(h.canUndo, false);
h.record({ a: 2, b });
h.record({ a: 3, b });
assert.equal(h.undo()!.a, 2);
h.record({ a: 2, b });            // lo stato riapplicato da React non cancella il "ripeti"
assert.equal(h.canRedo, true);
assert.equal(h.redo()!.a, 3);
h.undo();
h.record({ a: 9, b });            // una modifica nuova scarta il futuro
assert.equal(h.canRedo, false);
h.record({ a: 10, b });
assert.equal(h.undo()!.a, 9); assert.equal(h.undo()!.a, 2); assert.equal(h.undo(), null); // limite 2
h.reset({ a: 0, b });
assert.equal(h.canUndo || h.canRedo, false);
console.log('ok history');
