// Relatório: as presenças juntas por culto, e dentro de cada culto por sala.
import { eventOf, eventStart, opens, presences } from './cultos.js';
import { partHours, partName, partOf } from './opcoes.js';

const ZONE = 3 * 3600e3;
const WEEK = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const two = (n) => String(n).padStart(2, '0');

// Chamados juntos por culto, do mais novo para o mais antigo. Vale o culto em que a criança entrou, mesmo se o chamado foi depois do fim.
// Os que não são de nenhum culto ficam no último grupo, com a chave `sem`.
export function callsByEvent({ moves, calls, events }) {
  const visits = presences(moves);
  const groups = new Map();
  for (const k of [...calls].sort((a, b) => b.at - a.at)) {
    const visit = visits.findLast((p) => p.child_id === k.child_id && p.at <= k.at && k.at - p.at < 12 * 3600e3);
    const event = (visit && eventOf(visit.at, events)) || eventOf(k.at, events);
    const key = event?.id || 'sem';
    if (!groups.has(key)) groups.set(key, { key, event, calls: [] });
    groups.get(key).calls.push(k);
  }
  return [...groups.values()].sort((a, b) => (b.event ? eventStart(b.event) : 0) - (a.event ? eventStart(a.event) : 0));
}

// Cada entrada vai para o culto cadastrado; sem culto, para o período daquele dia, para nenhuma presença sumir.
// O chamado acompanha a última entrada da criança antes dele. `room` devolve a sala da criança.
// Com `coming`, entram também os cultos que ainda não começaram.
// Devolve os cultos, do mais novo para o mais antigo: { key, name, when, kids, calls, rooms: [{ name, calls, kids: [{ id, name, visits, calls }] }] }.
export function sessions({ moves, calls, events, rooms, room, start, end, coming }) {
  const list = new Map();
  const dayOf = (at) => { const d = new Date(at - ZONE); return { text: `${WEEK[d.getUTCDay()]}, ${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}`, key: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() }; };
  const ofEvent = (e) => ({ key: e.id, name: e.name, when: `${dayOf(eventStart(e)).text}, ${e.from} às ${e.to}`, at: eventStart(e), kids: new Map() });
  const add = (key, make) => { if (!list.has(key)) list.set(key, make()); return list.get(key); };
  for (const e of events) if (eventStart(e) >= start && eventStart(e) < end && (coming || opens(e) <= Date.now())) add(e.id, () => ofEvent(e));
  const session = (at) => {
    const e = eventOf(at, events);
    if (e) return add(e.id, () => ofEvent(e));
    const d = dayOf(at);
    const part = partOf(d.minutes);
    return add(`${d.key} ${part}`, () => ({ key: `${d.key} ${part}`, name: partName(part), when: `${d.text}${part >= 0 ? `, ${partHours(part)}` : ''}`, at, kids: new Map() }));
  };
  const kid = (s, x) => { if (!s.kids.has(x.child_id)) s.kids.set(x.child_id, { id: x.child_id, name: x.child, visits: [], calls: [] }); return s.kids.get(x.child_id); };
  const visits = presences(moves).map((p) => { const s = session(p.at); kid(s, p).visits.push(p); return { ...p, s }; });
  for (const k of [...calls].sort((a, b) => a.at - b.at)) {
    const visit = visits.findLast((p) => p.child_id === k.child_id && p.at <= k.at && k.at - p.at < 12 * 3600e3);
    kid(visit?.s || session(k.at), k).calls.push(k);
  }
  const called = (kids) => kids.reduce((n, c) => n + c.calls.length, 0);
  return [...list.values()].sort((a, b) => b.at - a.at).map(({ kids, ...s }) => {
    const all = [...kids.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    return { ...s, kids: all.length, calls: called(all), rooms: [...rooms.map((r) => r.name), null].map((name) => { const here = all.filter((c) => (room(c.id) || null) === name); return { name, kids: here, calls: called(here) }; }).filter((r) => r.kids.length) };
  });
}
