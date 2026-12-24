// Calendário do mês: quantas crianças vieram em cada dia e em cada culto, e as médias. Horário de São Paulo (UTC-3).
import { html } from './html.js';
import { LEVELS, levelOf, levelRange, options, partHours, partName, partOf } from './opcoes.js';

const ZONE = 3 * 3600e3;
const WEEK = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const kids = (n) => (n === 1 ? '1 criança' : `${n} crianças`);
export const inOut = (entered, out) => `${entered} ${entered === 1 ? 'entrou' : 'entraram'}, ${out} ${out === 1 ? 'saiu' : 'saíram'}`;
const mean = (list) => list.reduce((n, s) => n + s.kids.length, 0) / list.length;
const round = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

// `entries`: entradas do mês com { child_id, child, at }. Um culto é um período de um dia em que houve entrada.
// A mesma criança conta uma vez por culto e uma vez no total do dia.
export function monthData(start, entries) {
  const first = new Date(start - ZONE);
  const days = new Map();
  for (const x of [...entries].sort((a, b) => a.at - b.at)) {
    const d = new Date(x.at - ZONE);
    const n = d.getUTCDate();
    const day = days.get(n) || { n, week: d.getUTCDay(), total: new Set(), services: new Map() };
    const part = partOf(d.getUTCHours() * 60 + d.getUTCMinutes());
    const service = day.services.get(part) || { part, week: day.week, names: new Map() };
    service.names.set(x.child_id, { name: x.child, out: x.out });
    day.services.set(part, service);
    day.total.add(x.child_id);
    days.set(n, day);
  }
  const list = [...days.values()].map((d) => ({ n: d.n, week: d.week, total: d.total.size,
    services: [...d.services.values()].sort((a, b) => a.part - b.part).map((s) => ({ part: s.part, week: s.week, kids: [...s.names].map(([id, x]) => ({ id, ...x })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')) })) }));
  const services = list.flatMap((d) => d.services);
  const group = (key) => [...new Set(services.map(key))].sort((a, b) => a - b).map((k) => { const found = services.filter((s) => key(s) === k); return { ...found[0], count: found.length, mean: mean(found) }; });
  return { month: first.getUTCMonth() + 1, blank: first.getUTCDay(), length: new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate(),
    days: list, parts: group((s) => s.part), services: group((s) => s.week * 100 + s.part) };
}

const averages = (rows, name) => html`<ul class="rooms">${rows.map((r) => html`<li><span>${name(r)}<br><small class="soft">${r.count === 1 ? '1 culto' : `${r.count} cultos`}</small></span><strong>${round(r.mean)}</strong></li>`)}</ul>`;
// `link` recebe o id da criança e devolve o endereço do histórico; sem ele, aparece só o nome.
export function calendarSection({ data, label, previous, next, link, tools }) {
  const byDay = new Map(data.days.map((d) => [d.n, d]));
  const open = data.days.at(-1)?.n;
  const service = (s) => `${WEEK[s.week]}, ${partName(s.part)}`;
  const turn = (name, d, href) => html`<a class="sym" href="${href}" aria-label="${name}" title="${name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></a>`;
  return html`<div class="row">${turn('Anterior', 'M14.5 5l-7 7 7 7', previous)}<h3 class="grow center">${label}</h3>${next ? turn('Próximo', 'M9.5 5l7 7-7 7', next) : html`<span class="sym"></span>`}</div>
<div class="month">${WEEK.map((w) => html`<abbr title="${w}">${w.slice(0, 3)}</abbr>`)}${Array.from({ length: data.blank }, () => html`<i></i>`)}${Array.from({ length: data.length }, (_, i) => {
    const d = byDay.get(i + 1);
    return d ? html`<button type="button" class="${levelOf(d.total)}" data-dia="${d.n}" aria-pressed="${String(d.n === open)}" aria-label="Dia ${d.n}, ${kids(d.total)}">${d.n}<strong>${d.total}</strong></button>` : html`<span>${i + 1}</span>`;
  })}</div>
<ul class="levels" aria-label="Crianças no dia">${LEVELS.map(([key, name], i) => html`<li><i class="${key}" title="${name}"></i>${levelRange(i)}</li>`)}<li class="soft">crianças</li></ul>${tools}
${open ? html`<p class="soft">Toque no dia para ver cada culto.</p>` : html`<p class="soft">Nenhuma presença neste mês.</p>`}
${data.days.map((d) => { const repeated = d.services.reduce((n, s) => n + s.kids.length, 0) - d.total; return html`<section class="card" data-detalhe="${d.n}" ${d.n === open ? '' : html`hidden`}><h2>${WEEK[d.week]}, ${d.n}/${String(data.month).padStart(2, '0')}: ${kids(d.total)}</h2>
${d.services.map((s) => html`<details><summary><h3>${service(s)}: ${kids(s.kids.length)}</h3><span class="soft">${s.kids.some((k) => k.out !== undefined) && `${inOut(s.kids.length, s.kids.filter((k) => k.out).length)}. `}Ver nomes</span></summary><ul>${s.kids.map((k) => html`<li>${link ? html`<a href="${link(k.id)}">${k.name}</a>` : k.name}</li>`)}</ul></details>`)}
${repeated > 0 && html`<p class="soft">${repeated === 1 ? '1 criança veio' : `${repeated} crianças vieram`} em mais de um culto.</p>`}</section>`; })}
${open && html`<h2>Média por período</h2>${averages(data.parts, (r) => partName(r.part))}<h2>Média de cada culto</h2>${averages(data.services, service)}
<p class="soft">${options().parts.map((p, i) => `${p.name}: ${partHours(i)}.`).join(' ')} As médias são deste mês e só contam os dias em que houve crianças.</p>`}`;
}
// Tocar em um dia mostra os cultos dele, sem buscar nada de novo.
export function setupCalendar(root) {
  root.querySelector('.month')?.addEventListener('click', (e) => {
    const day = e.target.closest('[data-dia]')?.dataset.dia;
    if (!day) return;
    root.querySelectorAll('[data-dia]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dia === day)));
    root.querySelectorAll('[data-detalhe]').forEach((s) => { s.hidden = s.dataset.detalhe !== day; });
  });
}
