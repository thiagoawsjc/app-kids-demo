import test from 'node:test';
import assert from 'node:assert/strict';
import { monthData } from '../calendario.js';

const at = (s) => Date.parse(`${s}-03:00`);
const e = (id, s) => ({ child_id: id, child: id.toUpperCase(), at: at(s) });
test('calendário conta por dia e por culto, e tira as médias', () => {
  const m = monthData(at('2026-12-01T00:00:00'), [
    e('a', '2026-12-06T08:50:00'), e('b', '2026-12-06T09:10:00'), e('b', '2026-12-06T09:30:00'), e('b', '2026-12-06T17:40:00'),
    e('a', '2026-12-13T09:00:00'), e('c', '2026-12-31T23:30:00')]);
  assert.deepEqual([m.month, m.blank, m.length], [12, 2, 31]);
  assert.deepEqual(m.days.map((d) => [d.n, d.total, d.services.map((s) => [s.part, s.kids.length])]), [[6, 2, [[0, 2], [2, 1]]], [13, 1, [[0, 1]]], [31, 1, [[2, 1]]]]);
  assert.deepEqual(m.parts.map((p) => [p.part, p.count, p.mean]), [[0, 2, 1.5], [2, 2, 1]]);
  assert.deepEqual(m.services.map((s) => [s.week, s.part, s.count, s.mean]), [[0, 0, 2, 1.5], [0, 2, 1, 1], [4, 2, 1, 1]]);
});
test('mês sem presença', () => assert.deepEqual(monthData(at('2027-02-01T00:00:00'), []).days, []));
