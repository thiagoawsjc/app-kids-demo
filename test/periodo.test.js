import test from 'node:test';
import assert from 'node:assert/strict';
import { byChild, byPeriod, period } from '../periodo.js';

const at = (s) => Date.parse(`${s}-03:00`);
test('períodos no horário de São Paulo', () => {
  assert.equal(period('mes', at('2026-12-31T23:30:00')).label, 'dezembro de 2026');
  assert.equal(period('mes', at('2027-01-01T00:10:00')).label, 'janeiro de 2027');
  assert.equal(period('mes', at('2027-01-31T12:00:00'), -1).label, 'dezembro de 2026');
  assert.equal(period('ano', at('2027-01-01T00:10:00'), -1).label, '2026');
  assert.equal(period('dia', at('2026-12-24T23:59:00')).label, 'Quinta, 24/12/2026');
  assert.equal(period('dia', at('2027-01-01T00:00:00'), -1).label, 'Quinta, 31/12/2026');
  assert.equal(period('dia', at('2026-12-24T10:00:00')).end - period('dia', at('2026-12-24T10:00:00')).start, 24 * 3600e3);
  assert.equal(period('semana', at('2026-12-26T23:59:00')).label, '20/12 a 26/12/2026');
  assert.equal(period('semana', at('2026-12-27T00:00:00')).label, '27/12 a 02/01/2027');
  const p = period('semana', at('2026-12-23T10:00:00'));
  assert.deepEqual([p.start, p.end], [at('2026-12-20T00:00:00'), at('2026-12-27T00:00:00')]);
});
test('contas por criança e por período', () => {
  const entries = [{ child_id: 'a', child: 'Ana', at: at('2026-11-01T09:00:00') }, { child_id: 'a', child: 'Ana', at: at('2026-12-06T09:00:00') }, { child_id: 'b', child: 'Beto', at: at('2026-12-06T09:00:00') }];
  const calls = [{ child_id: 'a', child: 'Ana', at: at('2026-12-06T10:00:00') }];
  assert.deepEqual(byChild(entries, calls), [{ id: 'a', visits: 2, calls: 1, name: 'Ana' }, { id: 'b', visits: 1, calls: 0, name: 'Beto' }]);
  assert.deepEqual(byPeriod('mes', entries.slice(0, 2), calls).map((r) => [r.label, r.visits, r.calls]), [['dezembro de 2026', 1, 1], ['novembro de 2026', 1, 0]]);
});
