import test from 'node:test';
import assert from 'node:assert/strict';
import { todayBody } from '../views.js';

test('na sala, quem já saiu fica no fim, e cada parte segue a ordem alfabética', () => {
  const day = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); // horário de Brasília
  const event = { id: 'c1', name: 'Culto', day, from: '00:00', to: '23:59' };
  const at = new Date(`${day}T12:00:00-03:00`).getTime();
  const names = { a: 'Zeca', b: 'Ágata', c: 'Davi', d: 'Bruno' };
  const kid = (id) => ({ name: names[id], room: 'Sala 1' });
  const move = (id, kind, t) => ({ child_id: id, child: names[id], kind, at: t, person_name: 'Marina' });
  const pickups = [...Object.keys(names).map((id) => move(id, 'entrada', at)), move('c', 'retirada', at + 1000), move('d', 'retirada', at + 2000)];
  const inside = ['a', 'b'].map((id) => ({ id, ...kid(id), inside_at: at }));
  const page = String(todayBody(event, { inside, rooms: [{ name: 'Sala 1' }], pickups, detail: { log: [], kid, room: () => 'Sala 1', staff: () => '' }, events: [event], admin: true }));
  const order = [...page.matchAll(/data-name="([^"]+)" class="([^"]*)"/g)].map((m) => [m[1], m[2].includes('gone')]);
  assert.deepEqual(order, [['Ágata', false], ['Zeca', false], ['Bruno', true], ['Davi', true]]);
});
