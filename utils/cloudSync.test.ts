import assert from 'node:assert/strict';
import { decideSync, hashText } from './cloudSync.ts';

const m = { at: 't1', hash: 'h1' };
assert.equal(decideSync('h1', undefined, undefined), 'push');            // nuovo budget
assert.equal(decideSync('h1', m, undefined), 'push');                    // eliminato altrove: ricrea
assert.equal(decideSync('h1', undefined, { at: 't1', hash: 'h1' }), 'adopt');
assert.equal(decideSync('h2', undefined, { at: 't1', hash: 'h1' }), 'conflict');
assert.equal(decideSync('h1', m, { at: 't1', hash: 'h1' }), 'none');     // niente di nuovo
assert.equal(decideSync('h1', m, { at: 't2', hash: 'hX' }), 'apply');    // cambiato solo altrove
assert.equal(decideSync('h2', m, { at: 't1', hash: 'h1' }), 'push');     // cambiato solo qui
assert.equal(decideSync('h2', m, { at: 't2', hash: 'hX' }), 'conflict'); // cambiato in entrambi
assert.notEqual(hashText('a'), hashText('b'));
console.log('sync ok');
