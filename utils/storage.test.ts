import assert from 'node:assert/strict';
const mem = new Map<string, string>();
let quota = Infinity;
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  get length() { return mem.size; },
  key: (i: number) => [...mem.keys()][i] ?? null,
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => { const used = [...mem].reduce((t, [x, y]) => t + (x === k ? 0 : y.length), 0); if (used + v.length > quota) throw new Error('quota'); mem.set(k, v); },
  removeItem: (k: string) => { mem.delete(k); },
};
const { exportBackup, importBackup, readLocal, saveLocal } = await import('./storage.ts');

mem.set('nicobudget_archive_v1', JSON.stringify([{ id: 'a', title: 'vecchio' }]));
mem.set('nccf_movements_a', '[]');
mem.set('smartset-auth', '{"access_token":"segreto"}');
const backup = exportBackup();
assert.ok(!backup.includes('segreto'), 'la sessione non finisce nel backup');

mem.set('nicobudget_archive_v1', JSON.stringify([{ id: 'a', title: 'nuovo' }, { id: 'b' }]));
assert.equal(importBackup(backup), 2);
assert.deepEqual(readLocal('nicobudget_archive_v1', []), [{ id: 'a', title: 'vecchio' }, { id: 'b' }]);

assert.throws(() => importBackup('ciao'), /leggibile/);
assert.throws(() => importBackup('{"app":"altro","data":{}}'), /non è un backup/);
assert.throws(() => importBackup('{"app":"plan-budget-pro","data":{"nccf_x":"{"}}'), /danneggiato/);

mem.set('nicobudget_archive_v1', '[]');
mem.set('nccf_movements_a', '[1]');
const before = [...mem].sort();
quota = before.reduce((t, [, v]) => t + v.length, 0) + 5;
assert.equal(saveLocal('nccf_y', 'troppo lungo'), false);
assert.throws(() => importBackup(backup), /Spazio/);
quota = Infinity;
assert.deepEqual([...mem].sort(), before);
mem.set('rotto', '{');
assert.deepEqual(readLocal('rotto', [1]), [1]);
console.log('ok storage');
