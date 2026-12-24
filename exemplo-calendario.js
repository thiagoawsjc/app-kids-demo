// Exemplo do calendário com nomes e números inventados. Não lê nem grava nada no banco.
import { calendarSection, monthData, setupCalendar } from './calendario.js';

const FIRST = ['Alice', 'Arthur', 'Bento', 'Cecília', 'Davi', 'Elisa', 'Enzo', 'Gael', 'Helena', 'Isaac', 'Júlia', 'Laura', 'Levi', 'Lívia', 'Lucas', 'Manuela', 'Miguel', 'Noah', 'Pedro', 'Rebeca', 'Samuel', 'Sofia', 'Theo', 'Valentina'];
const LAST = ['Alves', 'Barros'];
const names = LAST.flatMap((l) => FIRST.map((f) => `${f} ${l}`));
const month = (offset) => new Date(Date.UTC(2026, 11 + offset, 1));

// Domingo de manhã e à noite, e quarta à noite.
function entries(offset) {
  const first = month(offset);
  const list = [];
  for (let d = new Date(first); d.getUTCMonth() === first.getUTCMonth(); d.setUTCDate(d.getUTCDate() + 1)) {
    const n = d.getUTCDate() + 3 * first.getUTCMonth();
    const add = (hour, count, from) => { for (let i = 0; i < count; i += 1) { const id = (from + i) % names.length; list.push({ child_id: String(id), child: names[id], at: d.getTime() + (hour + 3) * 3600e3 + i * 6e4 }); } };
    if (d.getUTCDay() === 0) { add(9, 20 + ((n * 5) % 9), n); add(18, 13 + ((n * 7) % 8), n + 22); }
    if (d.getUTCDay() === 3) add(19, 6 + ((n * 3) % 6), n + 9);
  }
  return list;
}
const two = (n) => String(n).padStart(2, '0');
const services = (offset) => Array.from({ length: 31 }, (_, i) => new Date(month(offset).getTime() + i * 864e5)).flatMap((d) => {
  const day = `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}`;
  const at = (name, from, to) => ({ id: `${day} ${from}`, name, day, from, to });
  return { 0: [at('Culto da manhã', '09:00', '11:00'), at('Culto da noite', '18:00', '20:00')], 3: [at('Culto de quarta', '19:00', '21:00')] }[d.getUTCDay()] || [];
});
function draw() {
  const offset = Math.max(-11, Math.min(0, Math.trunc(Number(location.hash.slice(1))) || 0));
  const box = document.getElementById('app');
  const label = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(month(offset));
  box.innerHTML = String(calendarSection({ data: monthData(month(offset).getTime() + 3 * 3600e3, entries(offset), services(offset)), label, previous: `#${Math.max(-11, offset - 1)}`, next: offset < 0 && `#${offset + 1}` }));
  setupCalendar(box);
}
addEventListener('hashchange', draw);
draw();
