import test from 'node:test';
import assert from 'node:assert/strict';
import { isOn, movesOf } from '../cultos.js';

test('o culto só fica verde do começo ao fim cadastrados', () => {
  const e = { id: 'a', name: 'Manhã', day: '2026-12-27', from: '09:00', to: '11:00' };
  const at = (clock) => Date.parse(`2026-12-27T${clock}-03:00`);
  assert.deepEqual(['08:30:00', '08:59:59', '09:00:00', '10:59:59', '11:00:00', '15:00:00'].map((c) => isOn(e, at(c))), [false, false, true, true, false, false]);
});

test('entradas e saídas de cada culto, e o que ficou fora', () => {
  const at = (h) => Date.parse(`2026-12-27T${h}:00-03:00`);
  const k = (child_id, kind, h) => ({ child_id, child: child_id, kind, at: at(h) });
  const moves = [k('ana', 'entrada', '08:50'), k('ana', 'retirada', '11:20'), k('bia', 'entrada', '14:00'), k('bia', 'retirada', '14:10'), k('caio', 'retirada', '00:20')];
  const keyOf = (t) => (t < at('11:00') ? 'a' : 'fora');
  assert.deepEqual(movesOf('a', moves, keyOf, 'fora').map((x) => x.at), [at('08:50'), at('11:20')]);
  assert.deepEqual(movesOf('fora', moves, keyOf, 'fora').map((x) => x.child_id), ['bia', 'bia', 'caio']);
});
