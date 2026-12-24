export const digits = (s) => String(s ?? '').replace(/\D/g, '');

// Confere os dois dígitos verificadores. Não consulta a Receita Federal.
// Vale também para o CNPJ novo, com letras: cada letra conta pelo código dela menos 48.
export function validCnpj(c) {
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(c) || /^(.)\1+$/.test(c)) return false;
  const check = (n) => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += (c.charCodeAt(i) - 48) * (((n - 1 - i) % 8) + 2);
    return sum % 11 < 2 ? 0 : 11 - (sum % 11);
  };
  return check(12) === Number(c[12]) && check(13) === Number(c[13]);
}
export function validCpf(value) {
  const c = digits(value);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const check = (n) => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(c[i]) * (n + 1 - i);
    return ((sum * 10) % 11) % 10;
  };
  return check(9) === Number(c[9]) && check(10) === Number(c[10]);
}

export const formatCpf = (c) => c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
export const maskCpf = (c) => `***.${c.slice(3, 6)}.${c.slice(6, 9)}-**`;

// Celular brasileiro com DDD, guardado como 55DD9XXXXXXXX.
export function parseWhatsapp(value) {
  let d = digits(value);
  if (d.length === 13 && d.startsWith('55')) d = d.slice(2);
  return /^[1-9]{2}9\d{8}$/.test(d) ? `55${d}` : null;
}
export const formatWhatsapp = (w) => w.replace(/^55(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

export function ageOn(birth, on = today()) {
  const [by, bm, bd] = birth.split('-').map(Number);
  const [y, m, d] = on.split('-').map(Number);
  let months = (y - by) * 12 + (m - bm);
  if (d < bd) months--;
  return { years: Math.floor(months / 12), months };
}
export function ageText(birth, on) {
  const { years, months } = ageOn(birth, on);
  if (years >= 1) return years === 1 ? '1 ano' : `${years} anos`;
  return months === 1 ? '1 mês' : `${months} meses`;
}
export function validBirth(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
  const date = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== s) return false;
  return s <= today() && ageOn(s).years < 18;
}

export const cleanEmail = (s) => {
  const e = String(s ?? '').trim().toLowerCase();
  return e.length <= 200 && /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(e) ? e : null;
};
export const cleanText = (s, max = 120) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
// "Não tem" no campo de restrição alimentar não vira alerta.
export const realFood = (s) => (/^(n[ãa]o|n[ãa]o (tem|possui)|nada|nenhuma?|sem restri[çc][ãa]o)[.!]?$/i.test(String(s ?? '').trim()) ? '' : s);
export const isUuid = (s) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s || '');

// Nome de pessoa padronizado: "LIVIA DE ANDRADE" e "livia de andrade" viram "Livia de Andrade".
const SMALL = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
export const properName = (name) => name.toLocaleLowerCase('pt-BR').split(' ')
  .map((word, i) => (i && SMALL.has(word) ? word : word.replace(/(^|[-'’])(\p{L})/gu, (all, before, letter) => before + letter.toLocaleUpperCase('pt-BR')))).join(' ');
