import test from 'node:test';
import assert from 'node:assert/strict';
import { byPeriod, filterOf, period } from '../periodo.js';
import { bars } from '../grafico.js';
import { sessions } from '../relatorio.js';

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
test('contas de uma criança por período', () => {
  const entries = [{ at: at('2026-11-01T09:00:00') }, { at: at('2026-12-06T09:00:00') }];
  assert.deepEqual(byPeriod('mes', entries, [{ at: at('2026-12-06T10:00:00') }]).map((r) => [r.label, r.visits, r.calls]), [['dezembro de 2026', 1, 1], ['novembro de 2026', 1, 0]]);
});
test('relatório por culto e por sala, sem perder presença nem chamado', () => {
  const move = (child_id, time, kind = 'entrada') => ({ child_id, child: { a: 'Ana', b: 'Beto', c: 'Caio' }[child_id], kind, at: at(time) });
  const call = (child_id, time) => ({ ...move(child_id, time), reason: 'Chorando' });
  const events = [{ id: 'natal', name: 'Natal', day: '2026-11-20', from: '10:00', to: '12:00' }, { id: 'vazio', name: 'Vazio', day: '2026-11-22', from: '10:00', to: '12:00' }, { id: 'futuro', name: 'Futuro', day: '2026-11-29', from: '10:00', to: '12:00' }];
  const real = Date.now;
  Date.now = () => at('2026-11-25T00:00:00');
  const list = sessions({ events, rooms: [{ name: 'Sala 1' }, { name: 'Sala 2' }], room: (id) => ({ a: 'Sala 2', b: 'Sala 1' })[id], start: at('2026-11-01T00:00:00'), end: at('2026-12-01T00:00:00'),
    moves: [move('a', '2026-11-20T09:30:00'), move('b', '2026-11-20T10:10:00'), move('a', '2026-11-20T12:20:00', 'saida'), move('c', '2026-11-20T20:00:00')],
    calls: [call('a', '2026-11-20T12:10:00'), call('a', '2026-11-20T11:00:00'), call('b', '2026-11-10T09:00:00')] });
  Date.now = real;
  assert.deepEqual(list.map((s) => [s.name, s.when, s.kids, s.calls]), [['Vazio', 'Domingo, 22/11, 10:00 às 12:00', 0, 0], ['Sem culto cadastrado', 'Sexta, 20/11', 1, 0], ['Natal', 'Sexta, 20/11, 10:00 às 12:00', 2, 2], ['Sem culto cadastrado', 'Terça, 10/11', 1, 1]]);
  assert.deepEqual(list[2].rooms.map((r) => [r.name, r.calls, r.kids.map((c) => c.name)]), [['Sala 1', 0, ['Beto']], ['Sala 2', 2, ['Ana']]]);
  assert.equal(list[1].rooms[0].name, null);
  assert.equal(list[2].rooms[1].kids[0].visits[0].out, at('2026-11-20T12:20:00'));
});
test('filtro: tipo, datas escolhidas e o padrão', () => {
  const now = at('2026-12-24T18:00:00');
  assert.deepEqual([filterOf('constructor', '-1', now).label, filterOf('ano', '3', now).label], ['novembro de 2026', '2026']);
  const f = filterOf('periodo', '2026-12-20~2026-12-01', now);
  assert.deepEqual([f.from, f.to, f.start, f.end], ['2026-12-01', '2026-12-20', at('2026-12-01T00:00:00'), at('2026-12-21T00:00:00')]);
  assert.deepEqual([filterOf('periodo', 'x', now).from, filterOf('periodo', '2026-13-40~2026-12-01', now).to], ['2026-11-25', '2026-12-24']);
});
test('gráfico: a criança conta uma vez por barra, separada por sala', () => {
  const s = (key, time, rooms) => ({ key, at: at(time), kids: Object.values(rooms).flat().length, rooms: Object.entries(rooms).map(([name, ids]) => ({ name, kids: ids.map((id) => ({ id })) })) });
  const list = [s('c', '2026-12-13T10:00:00', { K1: ['a'] }), s('b', '2026-12-06T18:00:00', { K1: ['a', 'b'], K2: ['c'] }), s('a', '2026-12-06T10:00:00', { K1: ['a'] }), s('v', '2026-12-20T10:00:00', {})];
  assert.deepEqual(bars(list, 'mes', 31).map((b) => [b.label, b.total, b.rooms.map((r) => r.n)]), [['06/12', 3, [2, 1]], ['13/12', 1, [1]]]);
  assert.deepEqual(bars(list, 'ano', 365).map((b) => [b.label, b.total]), [['dez', 3]]);
  assert.deepEqual(bars(list, 'dia', 1).map((b) => b.label), ['10:00', '18:00', '10:00']);
});
