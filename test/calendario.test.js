import test from 'node:test';
import assert from 'node:assert/strict';
import { monthData } from '../calendario.js';
import { levelOf, levelRange, readLevels, setOptions } from '../opcoes.js';

const at = (s) => Date.parse(`${s}-03:00`);
const e = (id, s) => ({ child_id: id, child: id.toUpperCase(), at: at(s) });
test('calendário conta por dia e por culto cadastrado, e tira as médias', () => {
  const event = (id, name, day, from, to) => ({ id, name, day, from, to });
  const m = monthData(at('2026-12-01T00:00:00'), [
    e('a', '2026-12-06T08:50:00'), e('b', '2026-12-06T09:10:00'), e('b', '2026-12-06T09:30:00'), e('b', '2026-12-06T17:40:00'),
    e('a', '2026-12-13T09:00:00'), e('c', '2026-12-31T23:30:00'), e('a', '2026-12-06T14:00:00')],
  [event('1', 'Manhã', '2026-12-06', '09:00', '11:00'), event('2', 'Noite', '2026-12-06', '18:00', '20:00'), event('3', 'manhã', '2026-12-13', '09:00', '11:00'), event('4', 'Marcado', '2026-12-20', '09:00', '11:00'), event('5', 'Outro mês', '2027-01-03', '09:00', '11:00')]);
  assert.deepEqual([m.month, m.blank, m.length], [12, 2, 31]);
  assert.deepEqual(m.days.map((d) => [d.n, d.total, d.services.map((s) => [s.name, s.kids.length])]), [[6, 2, [['Manhã', 2], ['Noite', 1], ['Sem culto cadastrado', 1]]], [13, 1, [['manhã', 1]]], [20, 0, [['Marcado', 0]]], [31, 1, [['Sem culto cadastrado', 1]]]]);
  assert.deepEqual(m.services.map((s) => [s.week, s.name, s.count, s.mean]), [[0, 'Manhã', 2, 1.5], [0, 'Noite', 1, 1]]);
});
test('mês sem presença', () => assert.deepEqual(monthData(at('2027-02-01T00:00:00'), [], []).days, []));
test('cores do dia: verde, azul, amarelo e vermelho, com números que o administrador muda', () => {
  assert.deepEqual([1, 10, 11, 20, 21, 30, 31, 80].map(levelOf), ['green', 'green', 'blue', 'blue', 'yellow', 'yellow', 'red', 'red']);
  assert.deepEqual([0, 1, 2, 3].map(levelRange), ['até 10', '11 a 20', '21 a 30', '31 ou mais']);
  setOptions(readLevels({ blue: '2', yellow: '3', red: '9' }).data);
  assert.deepEqual([0, 1, 2, 3].map(levelRange), ['1', '2', '3 a 8', '9 ou mais']);
  assert.equal(levelOf(9), 'red');
  setOptions();
  for (const f of [{ blue: '1', yellow: '5', red: '9' }, { blue: '5', yellow: '5', red: '9' }, { blue: '5', yellow: '', red: '9' }]) assert.ok(readLevels(f).problem);
});
