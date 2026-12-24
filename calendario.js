// Calendário do mês: quantas crianças vieram em cada dia e em cada culto, e as médias. Horário de São Paulo (UTC-3).
import { html } from './html.js';
import { NO_EVENT, eventOf } from './cultos.js';
import { LEVELS, levelOf, levelRange } from './opcoes.js';

const ZONE = 3 * 3600e3;
const WEEK = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const kids = (n) => (n === 1 ? '1 criança' : `${n} crianças`);
export const inOut = (entered, out) => `${entered} ${entered === 1 ? 'entrou' : 'entraram'}, ${out} ${out === 1 ? 'saiu' : 'saíram'}`;
const mean = (list) => list.reduce((n, s) => n + s.kids.length, 0) / list.length;
// Na ordem do horário; o que ficou sem culto vai para o fim.
const byStart = (a, b) => (a.from || '99').localeCompare(b.from || '99');
const two = (n) => String(n).padStart(2, '0');
const round = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

// `entries`: entradas do mês com { child_id, child, at }. Cada uma vai para o culto cadastrado em `events`; sem culto, fica em "Sem culto cadastrado".
// A mesma criança conta uma vez por culto e uma vez no total do dia.
export function monthData(start, entries, events) {
  const first = new Date(start - ZONE);
  const days = new Map();
  for (const x of [...entries].sort((a, b) => a.at - b.at)) {
    const d = new Date(x.at - ZONE);
    const n = d.getUTCDate();
    const day = days.get(n) || { n, week: d.getUTCDay(), total: new Set(), services: new Map() };
    const event = eventOf(x.at, events);
    const key = event?.id || 'sem';
    const service = day.services.get(key) || { id: event?.id, name: event?.name || NO_EVENT, from: event?.from, week: day.week, names: new Map() };
    service.names.set(x.child_id, { name: x.child, out: x.out });
    day.services.set(key, service);
    day.total.add(x.child_id);
    days.set(n, day);
  }
  // O culto marcado aparece no dia dele mesmo sem nenhuma criança.
  const month = first.toISOString().slice(0, 7);
  for (const e of events.filter((x) => x.day.startsWith(month))) {
    const n = Number(e.day.slice(8));
    const day = days.get(n) || { n, week: new Date(`${e.day}T00:00:00Z`).getUTCDay(), total: new Set(), services: new Map() };
    if (!day.services.has(e.id)) day.services.set(e.id, { id: e.id, name: e.name, from: e.from, week: day.week, names: new Map() });
    days.set(n, day);
  }
  const list = [...days.values()].sort((a, b) => a.n - b.n).map((d) => ({ n: d.n, week: d.week, total: d.total.size,
    services: [...d.services.values()].sort(byStart).map((s) => ({ id: s.id, name: s.name, from: s.from, week: s.week, kids: [...s.names].map(([id, x]) => ({ id, ...x })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')) })) }));
  // A média junta os cultos de mesmo nome no mesmo dia da semana.
  const groups = new Map();
  for (const s of list.flatMap((d) => d.services).filter((x) => x.id && x.kids.length)) {
    const key = `${s.week} ${s.name.toLowerCase()}`;
    groups.set(key, [...(groups.get(key) || []), s]);
  }
  const services = [...groups.values()].map((found) => ({ name: found[0].name, from: found[0].from, week: found[0].week, count: found.length, mean: mean(found) })).sort((a, b) => a.week - b.week || byStart(a, b));
  return { year: first.getUTCFullYear(), month: first.getUTCMonth() + 1, blank: first.getUTCDay(), length: new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate(),
    days: list, services };
}

// Só o mês. Os cultos e as crianças de um dia aparecem ao tocar na data.
// `link` e `service` recebem um id e devolvem o endereço da criança e do culto; sem eles, aparece só o nome. `add` recebe o dia e devolve o botão de incluir culto.
// `tools` são os botões e painéis extras, que ficam fechados.
export function calendarSection({ data, label, previous, next, link, service, add, tools }) {
  const byDay = new Map(data.days.map((d) => [d.n, d]));
  const all = Array.from({ length: data.length }, (_, i) => byDay.get(i + 1) || { n: i + 1, week: (data.blank + i) % 7, total: 0, services: [] });
  const turn = (name, d, href) => html`<a class="sym" href="${href}" aria-label="${name}" title="${name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></a>`;
  const title = (s) => `${s.name}${s.from ? `, ${s.from}` : ''}`;
  return html`<div class="row">${turn('Anterior', 'M14.5 5l-7 7 7 7', previous)}<h3 class="grow center">${label}</h3>${next ? turn('Próximo', 'M9.5 5l7 7-7 7', next) : html`<span class="sym"></span>`}</div>
<div class="month">${WEEK.map((w) => html`<abbr title="${w}">${w.slice(0, 3)}</abbr>`)}${Array.from({ length: data.blank }, () => html`<i></i>`)}${all.map((d) => html`<button type="button" class="${d.total ? levelOf(d.total) : d.services.length ? 'planned' : 'free'}" data-dia="${d.n}" aria-pressed="false" aria-label="Dia ${d.n}, ${d.total ? kids(d.total) : d.services.length ? 'com culto marcado' : 'sem culto'}">${d.n}${d.total > 0 && html`<strong>${d.total}</strong>`}</button>`)}</div>
<ul class="levels" aria-label="Crianças no dia">${LEVELS.map(([key, name], i) => html`<li><i class="${key}" title="${name}"></i>${levelRange(i)}</li>`)}</ul>${tools}
${all.map((d) => { const repeated = d.services.reduce((n, s) => n + s.kids.length, 0) - d.total; return html`<section class="card" data-detalhe="${d.n}" hidden><div class="row"><h2 class="grow">${WEEK[d.week]}, ${two(d.n)}/${two(data.month)}</h2>${add && add(`${data.year}-${two(data.month)}-${two(d.n)}`)}</div>
${d.services.map((s) => (s.kids.length ? html`<details><summary><h3>${title(s)}</h3><span class="soft">${inOut(s.kids.length, s.kids.filter((k) => k.out).length)}</span></summary><ul>${s.kids.map((k) => html`<li>${link ? html`<a href="${link(k.id)}">${k.name}</a>` : k.name}</li>`)}</ul>${service && s.id && html`<p><a href="${service(s.id)}">Abrir o culto</a></p>`}</details>`
    : html`<p>${service ? html`<a href="${service(s.id)}"><strong>${title(s)}</strong></a>` : html`<strong>${title(s)}</strong>`}<br><span class="soft">Nenhuma criança</span></p>`))}
${!d.services.length && html`<p class="soft">Nenhum culto neste dia.</p>`}${repeated > 0 && html`<p class="soft">${repeated === 1 ? '1 criança veio' : `${repeated} crianças vieram`} em mais de um culto.</p>`}</section>`; })}`;
}
export const averages = (data) => (data.services.length ? html`<ul class="rooms">${data.services.map((s) => html`<li><span>${WEEK[s.week]}, ${s.name}<br><small class="soft">${s.count === 1 ? '1 culto' : `${s.count} cultos`}</small></span><strong>${round(s.mean)}</strong></li>`)}</ul>` : html`<p class="soft">Ainda não há culto com crianças neste mês.</p>`);

// Tocar em um dia mostra os cultos dele, sem buscar nada de novo. Tocar de novo fecha. Só uma coisa fica aberta de cada vez: um dia ou um painel.
export function setupCalendar(root) {
  root.querySelector('main')?.addEventListener('click', (e) => {
    const button = e.target.closest('[data-dia], [data-painel]');
    if (!button) return;
    const open = button.getAttribute('aria-pressed') !== 'true';
    root.querySelectorAll('[data-dia], [data-painel]').forEach((b) => b.setAttribute('aria-pressed', String(b === button && open)));
    root.querySelectorAll('[data-detalhe]').forEach((s) => { s.hidden = !open || s.dataset.detalhe !== (button.dataset.dia || button.dataset.painel); });
    root.querySelector('[data-detalhe]:not([hidden])')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}
