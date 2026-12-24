// Períodos dos relatórios no horário de São Paulo (UTC-3, sem horário de verão). A semana vai de domingo a sábado.
const ZONE = 3 * 3600e3;
export const TYPES = { dia: 'Dia', semana: 'Semana', mes: 'Mês', ano: 'Ano' };
const WEEK = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const two = (n) => String(n).padStart(2, '0');

// O período que contém `at` (em ms), ou o que está `offset` períodos antes (negativo) ou depois.
export function period(type, at, offset = 0) {
  const d = new Date(at - ZONE);
  const [y, m, day] = [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()];
  const from = (n) => (type === 'ano' ? Date.UTC(y + n, 0, 1) : type === 'dia' ? Date.UTC(y, m, day + n) : type === 'semana' ? Date.UTC(y, m, day - d.getUTCDay() + 7 * n) : Date.UTC(y, m + n, 1));
  const [start, end] = [from(offset), from(offset + 1)];
  const first = new Date(start);
  const last = new Date(end - 1);
  const label = type === 'ano' ? String(first.getUTCFullYear())
    : type === 'dia' ? `${WEEK[first.getUTCDay()]}, ${two(first.getUTCDate())}/${two(first.getUTCMonth() + 1)}/${first.getUTCFullYear()}`
    : type === 'semana' ? `${two(first.getUTCDate())}/${two(first.getUTCMonth() + 1)} a ${two(last.getUTCDate())}/${two(last.getUTCMonth() + 1)}/${last.getUTCFullYear()}`
      : new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(first);
  return { start: start + ZONE, end: end + ZONE, label };
}

// Presenças e chamados de cada criança. Cada entrada confirmada conta uma presença.
export function byChild(entries, calls) {
  const kids = new Map();
  const add = (x, key) => {
    const kid = kids.get(x.child_id) || { id: x.child_id, visits: 0, calls: 0 };
    kid.name = x.child;
    kid[key] += 1;
    kids.set(x.child_id, kid);
  };
  entries.forEach((x) => add(x, 'visits'));
  calls.forEach((x) => add(x, 'calls'));
  return [...kids.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}
// As mesmas contas de uma criança, separadas por período, do mais novo para o mais antigo.
export function byPeriod(type, entries, calls) {
  const rows = new Map();
  const add = (x, key) => {
    const p = period(type, x.at);
    const row = rows.get(p.start) || { ...p, visits: 0, calls: 0 };
    row[key] += 1;
    rows.set(p.start, row);
  };
  entries.forEach((x) => add(x, 'visits'));
  calls.forEach((x) => add(x, 'calls'));
  return [...rows.values()].sort((a, b) => b.start - a.start);
}
