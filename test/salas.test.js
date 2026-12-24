import test from 'node:test';
import assert from 'node:assert/strict';
import { agesText, readRoom, roomFor } from '../salas.js';
import { today } from '../validate.js';

const birth = (years) => `${Number(today().slice(0, 4)) - years}-01-01`;
const rooms = [{ id: 'g', name: 'Grandes', from: 6, to: 8 }, { id: 'b', name: 'Bebês', from: 0, to: 2 }, { id: 's', name: 'Sem idade' }];
test('a sala vem da idade, e a escolha da equipe vale mais', () => {
  assert.equal(roomFor(null, birth(1), rooms).id, 'b');
  assert.equal(roomFor(null, birth(7), rooms).id, 'g');
  assert.equal(roomFor(null, birth(4), rooms), undefined);
  assert.equal(roomFor(null, birth(7), [{ id: 't', name: 'Todos', from: 0, to: 17 }, ...rooms]).id, 'g');
  assert.equal(roomFor('s', birth(1), rooms).id, 's');
  assert.equal(roomFor('apagada', birth(1), rooms).id, 'b');
});
test('texto da faixa de idade', () => {
  assert.deepEqual([[0, 2], [3, 5], [1, 1], [0, 0], [null, null], [0, 1]].map(([from, to]) => agesText({ from, to })), ['até 2 anos', '3 a 5 anos', '1 ano', 'menos de 1 ano', '', 'até 1 ano']);
});
test('formulário da sala', () => {
  assert.deepEqual(readRoom({ from: '0', to: '2', icon: 'ursinho' }, 'Azul').data, { name: 'Azul', icon: 'ursinho', from: 0, to: 2 });
  assert.deepEqual(readRoom({ from: '', to: '', icon: 'constructor' }, 'Azul').data, { name: 'Azul', icon: null, from: null, to: null });
  for (const f of [{ from: '3', to: '' }, { from: '5', to: '3' }, { from: '1.5', to: '3' }, { from: '0', to: '18' }]) assert.ok(readRoom(f, 'Azul').problem);
  assert.ok(readRoom({}, '').problem);
});
