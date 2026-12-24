import test from 'node:test';
import assert from 'node:assert/strict';
import { eventList, eventOf, eventTotals, presences, readEvent } from '../cultos.js';
import { callsByEvent } from '../relatorio.js';
import { today } from '../validate.js';
import { NOT_TOLD, notListed, backTo, dayKids, movesPop, daySection, eventNow, noCallEvent, noEvent, scanProblem, insidePop, todayCards } from '../views.js';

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
test('sem culto no horário não há entrada, mas a saída continua', () => {
  assert.equal(noEvent(events, at('08:00')), null);
  assert.equal(noEvent(events, at('12:29')), null);
  assert.match(noEvent(events, at('07:59')).next, /Cedo.*08:00/);
  assert.match(noEvent(events, at('12:30')).next, /Noite.*18:00/);
  assert.equal(noEvent(events, at('21:00')).next, undefined);
  assert.ok(noEvent([], at('10:00')).create);
  const pass = { kind: 'entrada', in_time: true, child: 'Davi' };
  assert.ok(scanProblem(pass, []).create);
  assert.equal(scanProblem({ ...pass, inside: true }, []).create, undefined);
  assert.equal(scanProblem({ ...pass, kind: 'retirada', inside: true, can_pickup: true }, []), null);
});
test('culto criado na porta sempre passa no formulário', () => {
  assert.deepEqual([eventNow(at('10:15')), eventNow(at('22:30'))].map((e) => [e.from, e.to]), [['10:15', '12:15'], ['22:30', '23:59']]);
  assert.deepEqual(['ler~abc', 'entrada~x-1', '//mal.com', 'ler~../x', undefined].map(backTo), ['/equipe/ler/abc', '/equipe/entrada/x-1', '', '', '']);
});
test('chamar: durante o culto, ou depois dele se a criança que entrou nele ainda não saiu', () => {
  assert.equal(noCallEvent(events, at('08:50'), at('10:00')), null);
  assert.equal(noCallEvent(events, at('18:40'), at('21:30')), null);
  assert.ok(noCallEvent(events, at('15:00'), at('15:10')).create);
  assert.ok(noCallEvent([], at('09:00'), at('09:10')).create);
});
test('chamados por culto: o atrasado conta no culto da entrada e o antigo não some', () => {
  const k = (kind, id, s) => ({ kind, child_id: id, child: id, at: at(s), person_name: 'Ana' });
  const c = (id, child_id, s) => ({ id, child_id, at: at(s) });
  const groups = callsByEvent({ moves: [k('entrada', 'lia', '18:40'), k('entrada', 'davi', '09:05')], calls: [c('1', 'davi', '09:30'), c('2', 'lia', '21:20'), c('3', 'noa', '15:00'), c('4', 'davi', '10:10')], events });
  assert.deepEqual(groups.map((g) => [g.key, g.calls.map((x) => x.id)]), [['b', ['2']], ['a', ['4', '1']], ['sem', ['3']]]);
});
test('culto de hoje: as salas ficam no cartão, e quem ficou depois do fim ou é de outro horário não some', () => {
  const day = today();
  const start = Date.parse(`${day}T00:00:00-03:00`);
  const list = eventList({ h: { name: 'Cedo', day, from: '00:00', to: '00:01' } });
  const kid = (id, inside_at) => ({ id, name: id, room: 'Kids 1', inside: true, inside_at, birth: '2020-01-01' });
  const move = (kind, id, at) => ({ id: kind + id, kind, child_id: id, child: id, person_name: 'Ana', relation: 'Mãe', by: 'x', at });
  const data = { admin: true, events: list, rooms: [{ id: 'k', name: 'Kids 1', icon: 'leao' }], inside: [kid('Lia', start), kid('Davi', start - 5 * 3600e3)],
    pickups: [move('entrada', 'Lia', start), move('entrada', 'Noa', start + 1), move('retirada', 'Noa', start + 9)], detail: { kid: (id) => ({ id, birth: '2020-01-01' }), room: () => 'Kids 1', staff: () => 'x', log: [{ child_id: 'Noa', child: 'Noa', reason: 'Chorou', at: start + 5 }] } };
  const [card] = todayCards(data);
  assert.match(String(card.count), /1 ainda na sala/);
  const body = String(card.body);
  assert.match(body, /Dar saída de Lia/);
  assert.match(body, /was-called.*Noa/);
  assert.match(body, /1 já saiu/);
  assert.doesNotMatch(body, /Davi|Dar entrada/); // já terminou
  const rest = String(daySection(data));
  assert.match(rest, /fora dos cultos de hoje[^]*Dar saída de Davi/);
  assert.doesNotMatch(rest, /Dar saída de Lia/);
  assert.doesNotMatch(String(daySection({ ...data, inside: [kid('Lia', start)] })), /Ainda no Kids/);
});
test('nas salinhas: as salas com quem está agora, e a saída só para o administrador', () => {
  const data = { rooms: [{ id: 'k', name: 'Kids 1', icon: 'leao' }, { id: 'j', name: 'Kids 2', icon: 'leao' }], inside: [{ id: 'l', name: 'Lia', room: 'Kids 1', inside_at: at('09:00'), birth: '2020-01-01' }] };
  assert.match(String(insidePop({ ...data, admin: true })), /Kids 1[^]*Dar saída de Lia[^]*class="room-fold empty"[^]*Kids 2[^]*0 crianças/);
  const teacher = String(insidePop(data));
  assert.match(teacher, /Lia/);
  assert.doesNotMatch(teacher, /Dar saída|<form/);
  assert.match(String(insidePop({ ...data, inside: [] })), /Kids 1[^]*0 crianças[^]*Kids 2[^]*0 crianças/);
});
test('entrou e saiu: uma vez cada criança, com a última hora e a pessoa certa', () => {
  const k = (kind, id, s, by, person_name) => ({ kind, child_id: id, child: id, at: at(s), by, person_name, relation: 'Avô' });
  const day = { inside: [{ id: 'lia', name: 'lia', room: 'Kids 1', inside_at: at('10:30') }], pickups: [k('entrada', 'lia', '09:00', 'bia', 'Ana'), k('retirada', 'lia', '09:40', 'bia', 'Rui'), k('entrada', 'lia', '10:30', 'leo', 'Ana'), k('entrada', 'davi', '09:05', 'leo', 'Ana'), k('retirada', 'davi', '11:00', 'bia', 'Rui')], kid: (id) => ({ id, name: id }), room: () => 'Kids 2', staff: (by) => by };
  const [came, went] = ['entrou', 'saiu'].map((kind) => dayKids(kind, day));
  assert.deepEqual([came.map((c) => c.id), went.map((c) => c.id)], [['davi', 'lia'], ['davi']]);
  assert.match(String(came[1].line), /10:30[^]*Recebeu: leo/);
  assert.match(String(went[0].line), /11:00[^]*Levou: Rui \(avô\)/);
  assert.match(String(movesPop({ kind: 'saiu', kids: went, rooms: [{ name: 'Kids 2' }] })), /Saíram: 1 criança[^]*Kids 2[^]*davi/);
});
test('quem não tem cadastro: nome e parentesco com a marca, ou não informada', () => {
  assert.deepEqual(notListed({ other: ' joão  da silva ', other_relation: 'Tio' }), { person_name: 'João da Silva', relation: 'Tio, Sem cadastro' });
  assert.deepEqual(notListed({ other: 'Rosa' }), { person_name: 'Rosa', relation: 'Sem cadastro' });
  assert.deepEqual(notListed({ other: ' ', other_relation: 'Tio' }), { person_name: NOT_TOLD, relation: '' });
});
