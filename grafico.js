// Gráfico do relatório: uma barra por data, dividida pelas salas, com o número de crianças dentro de cada pedaço.
import { html } from './html.js';

const ZONE = 3 * 3600e3;
const two = (n) => String(n).padStart(2, '0');
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
// Fundo e letra. A ordem foi conferida para quem tem daltonismo; a cor é da sala, e o filtro não troca.
const COLORS = [['#2a78d6', '#fff'], ['#eda100', '#1c1c1c'], ['#008300', '#fff'], ['#e87ba4', '#1c1c1c'], ['#4a3aa7', '#fff'], ['#1baf7a', '#1c1c1c'], ['#e34948', '#fff']];
const OTHER = ['#6b7280', '#fff'];
export const roomColor = (rooms, name) => COLORS[rooms.findIndex((r) => r.name === name)] || OTHER;

// Junta os cultos (relatorio.js) em barras: por culto no dia, por mês no ano e nos períodos longos, e por data no resto.
// A mesma criança conta uma vez em cada barra.
export function bars(list, type, days) {
  const found = new Map();
  for (const s of [...list].sort((a, b) => a.at - b.at)) {
    if (!s.kids) continue;
    const d = new Date(s.at - ZONE);
    const month = type === 'ano' || days > 62;
    const [key, label] = type === 'dia' ? [s.key, `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`]
      : month ? [d.toISOString().slice(0, 7), `${MONTHS[d.getUTCMonth()]}${type === 'ano' ? '' : `/${two(d.getUTCFullYear() % 100)}`}`]
        : [d.toISOString().slice(0, 10), `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}`];
    if (!found.has(key)) found.set(key, { label, rooms: new Map() });
    const bar = found.get(key);
    for (const r of s.rooms) {
      if (!bar.rooms.has(r.name)) bar.rooms.set(r.name, new Set());
      r.kids.forEach((c) => bar.rooms.get(r.name).add(c.id));
    }
  }
  return [...found.values()].map((b) => { const rooms = [...b.rooms].map(([name, ids]) => ({ name, n: ids.size })); return { label: b.label, rooms, total: rooms.reduce((n, r) => n + r.n, 0) }; });
}
const HEIGHT = 190;
export function chart(list, rooms) {
  if (!list.length) return '';
  const max = Math.max(...list.map((b) => b.total));
  const order = [...rooms.map((r) => r.name), null];
  const named = (name) => name || 'Sala a definir';
  return html`<div class="chart" tabindex="0" role="group" aria-label="Crianças por data e sala">${list.map((b) => {
    const parts = b.rooms.filter((r) => r.n).sort((x, y) => order.indexOf(x.name) - order.indexOf(y.name));
    return html`<div class="bar" role="img" aria-label="${b.label}: ${b.total}. ${parts.map((r) => `${named(r.name)}: ${r.n}`).join(', ')}"><strong>${b.total}</strong><div>${parts.map((r) => { const [back, ink] = roomColor(rooms, r.name); return html`<i title="${named(r.name)}: ${r.n}" style="height:${Math.round((r.n / max) * HEIGHT)}px;background:${back};color:${ink}">${r.n}</i>`; })}</div><span>${b.label}</span></div>`;
  })}</div>`;
}

// O botão da sala troca o gráfico e a lista. A sala escolhida continua valendo ao mudar de data.
let chosen = '';
export function setupReport(root) {
  const buttons = [...root.querySelectorAll('button[data-visao]')];
  const choose = (key) => {
    chosen = buttons.some((b) => b.dataset.visao === key) ? key : '';
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.visao === chosen)));
    root.querySelectorAll('section[data-visao]').forEach((s) => { s.hidden = s.dataset.visao !== chosen; });
    root.querySelectorAll('.chart').forEach((c) => { c.scrollLeft = c.scrollWidth; }); // abre no mais novo
  };
  buttons.forEach((b) => b.addEventListener('click', () => choose(b.dataset.visao)));
  if (buttons.length) choose(chosen);
}
