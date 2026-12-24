import test from 'node:test';
import assert from 'node:assert/strict';
import { eventList, eventOf, eventTotals, presences, readEvent } from '../cultos.js';

const at = (s) => Date.parse(`2026-12-27T${s}:00-03:00`);
const events = eventList({ b: { name: 'Noite', day: '2026-12-27', from: '19:00', to: '21:00' }, a: { name: 'Cedo', day: '2026-12-27', from: '09:00', to: '11:00' }, c: { name: 'Tarde', day: '2026-12-27', from: '11:00', to: '12:30' }, x: null });
test('cada entrada vai para um culto só, de 1 hora antes até o fim', () => {
  assert.deepEqual(events.map((e) => e.id), ['a', 'c', 'b']);
  assert.deepEqual(['07:59', '08:00', '09:50', '10:40', '12:30', '18:30', '21:00'].map((s) => eventOf(at(s), events)?.id), [undefined, 'a', 'a', 'c', undefined, 'b', undefined]);
});
test('entraram, saíram e faltam: quem volta conta uma vez, e a saída depois do fim vale', () => {
  const k = (kind, id, s) => ({ kind, child_id: id, child: id, at: at(s), person_name: 'Ana' });
  const list = presences([k('retirada', 'z', '08:10'), k('entrada', 'lia', '08:50'), k('entrada', 'davi', '09:05'), k('retirada', 'lia', '09:30'), k('entrada', 'lia', '09:40'), k('retirada', 'davi', '11:20'), k('entrada', 'davi', '18:40')]);
  const s = eventTotals(events[0], events, list);
  assert.deepEqual([s.entered, s.out, s.left, s.kids.map((p) => p.child)], [2, 1, 1, ['davi', 'lia']]);
  assert.equal(eventTotals(events[2], events, list).entered, 1);
});
test('formulário do culto', () => {
  const f = { name: ' Natal ', day: '2026-12-25', from: '19:00', to: '21:00' };
  assert.deepEqual(readEvent(f, events).data, { ...f, name: 'Natal' });
  for (const wrong of [{ name: '' }, { day: '2026-13-40' }, { day: '' }, { to: '18:00' }, { from: '' }, { day: '2026-12-27' }]) assert.ok(readEvent({ ...f, ...wrong }, events).problem);
  assert.equal(readEvent({ ...f, day: '2026-12-27' }, events, 'b').problem, undefined);
});
