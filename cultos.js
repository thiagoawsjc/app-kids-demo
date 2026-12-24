// Cultos cadastrados pela igreja (nome, dia e horário) e as contas de cada um. Ficam em config/church, no campo `events`.
import { cleanText } from './validate.js';

export const NO_EVENT = 'Sem culto cadastrado'; // onde fica o que aconteceu fora de qualquer culto
const HOUR = 3600e3;
const EARLY = HOUR; // as crianças costumam entrar antes de o culto começar
const at = (day, clock) => Date.parse(`${day}T${clock}:00-03:00`);
export const eventStart = (e) => at(e.day, e.from);
export const eventEnd = (e) => at(e.day, e.to);
export const opens = (e) => eventStart(e) - EARLY;

export const eventList = (saved) => Object.entries(saved || {}).filter(([, e]) => e).map(([id, e]) => ({ ...e, id })).sort((a, b) => eventStart(a) - eventStart(b));

// Lê o formulário de um culto. Devolve { problem } ou os dados prontos para gravar.
export function readEvent(f, events, id) {
  const data = { name: cleanText(f.name, 40), day: f.day, from: f.from, to: f.to };
  if (!data.name) return { problem: 'Digite o nome do culto.' };
  if (!/^20\d\d-\d\d-\d\d$/.test(data.day || '') || Number.isNaN(at(data.day, '00:00'))) return { problem: 'Confira o dia do culto.' };
  if (![data.from, data.to].every((c) => /^([01]\d|2[0-3]):[0-5]\d$/.test(c || '')) || data.from >= data.to) return { problem: 'Confira os horários: o fim precisa ser depois do começo.' };
  if (events.some((e) => e.id !== id && e.day === data.day && e.from === data.from)) return { problem: 'Já existe um culto neste dia e horário.' };
  return { data };
}
// O culto de uma entrada: de 1 hora antes de começar até o fim. Se dois servem, vale o que começa mais perto.
export const eventOf = (entry, events) => events.filter((e) => entry >= opens(e) && entry < at(e.day, e.to))
  .sort((a, b) => Math.abs(entry - eventStart(a)) - Math.abs(entry - eventStart(b)))[0];

// O próximo culto que ainda vai abrir a entrada hoje ou depois.
export const nextEvent = (now, events) => events.find((e) => opens(e) > now);

// Junta cada entrada com a saída que veio depois. `out` fica null enquanto a criança não saiu.
export function presences(moves) {
  const open = new Map();
  const list = [];
  for (const k of [...moves].sort((a, b) => a.at - b.at)) {
    if (k.kind === 'entrada') {
      const p = { child_id: k.child_id, child: k.child, at: k.at, out: null };
      open.set(k.child_id, p);
      list.push(p);
    } else if (open.has(k.child_id)) {
      Object.assign(open.get(k.child_id), { out: k.at, person: k.person_name });
      open.delete(k.child_id);
    }
  }
  return list;
}
// Cada criança conta uma vez, mesmo se saiu e voltou: vale a última entrada.
export function totals(list) {
  const kids = new Map(list.map((p) => [p.child_id, p]));
  const out = [...kids.values()].filter((p) => p.out).length;
  return { kids: [...kids.values()].sort((a, b) => a.child.localeCompare(b.child, 'pt-BR')), entered: kids.size, out, left: kids.size - out };
}
export const eventTotals = (event, events, list) => totals(list.filter((p) => eventOf(p.at, events)?.id === event.id));
