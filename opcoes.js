// Opções que o administrador muda em Gerenciar: cores, listas, horários e campos. Ficam em config/church, no campo `options`.
import { cleanText } from './validate.js';

// Só combinações prontas, conferidas para o texto continuar legível.
export const THEMES = {
  quintal: ['Quintal', { navy: '#12305c', soft: '#41587d', sun: '#ffd23f', sky: '#eaf4fd', blue: '#bfe6ff', line: '#b9cde6' }],
  jardim: ['Jardim', { navy: '#1c4a2c', soft: '#446350', sun: '#ffd23f', sky: '#ecf7ea', blue: '#c9ebc2', line: '#b5d4b3' }],
  uva: ['Uva', { navy: '#3d2468', soft: '#5f4d82', sun: '#ffcf5c', sky: '#f3eefc', blue: '#dccdf8', line: '#c8b8e6' }],
  mar: ['Mar', { navy: '#0b4552', soft: '#3a626c', sun: '#ffb877', sky: '#e6f6f7', blue: '#b5e6ea', line: '#a9d0d5' }],
  morango: ['Morango', { navy: '#6b1d35', soft: '#7d4a5a', sun: '#ffc9a3', sky: '#fdeff2', blue: '#ffd3de', line: '#e8bcc8' }],
};
const DEFAULTS = {
  theme: 'quintal',
  reasons: ['Está chorando e precisa de você', 'Precisa ir ao banheiro ou trocar a fralda', 'Não está se sentindo bem', 'Precisamos falar com você'],
  relations: ['Mãe', 'Pai', 'Avó', 'Avô', 'Tia', 'Tio', 'Irmã', 'Irmão', 'Responsável legal', 'Outro'],
  parts: [{ name: 'Manhã', from: '00:00' }, { name: 'Tarde', from: '12:00' }, { name: 'Noite', from: '17:00' }],
  rg: true,
  required: { whatsapp: true, person_cpf: true, person_photo: true, child_cpf: true, rg: false, food: false, child_photo: true },
};
// Campos que a regra do banco ainda exige: aparecem marcados e travados em Cadastro.
export const LOCKED = ['whatsapp', 'person_cpf', 'person_photo', 'child_cpf', 'child_photo'];
let chosen = DEFAULTS;
export const setOptions = (saved) => {
  chosen = { ...DEFAULTS, ...saved, required: { ...DEFAULTS.required, ...saved?.required } };
  // Antes os horários eram só o início da tarde e o da noite.
  if (saved?.noon && !saved.parts) chosen.parts = [DEFAULTS.parts[0], { name: 'Tarde', from: saved.noon }, { name: 'Noite', from: saved.evening }];
  if (!Object.hasOwn(THEMES, chosen.theme)) chosen.theme = DEFAULTS.theme;
};
export const required = (key) => Boolean(chosen.required[key]);
export const options = () => chosen;

const clock = (s) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(s || '') ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : null);
// O período de um horário, pela posição em `parts`. Cada um vai até o próximo começar; quem entra antes do primeiro conta nele.
export const partOf = (minutes) => Math.max(0, chosen.parts.findLastIndex((p) => clock(p.from) <= minutes));
const hour = (n) => `${Math.floor(n / 60)}h${n % 60 ? String(n % 60).padStart(2, '0') : ''}`;
export function partHours(i) {
  const [from, next] = [clock(chosen.parts[i].from), chosen.parts[i + 1]];
  return next ? `das ${hour(from)} às ${hour(clock(next.from) - 1)}` : `a partir das ${hour(from)}`;
}
// Lê o formulário de um período. Devolve { problem } ou a lista toda, em ordem, pronta para gravar.
export function readPart(f, i) {
  const part = { name: cleanText(f.name, 30), from: f.from };
  const others = chosen.parts.filter((p, n) => n !== i);
  if (!part.name || clock(part.from) === null) return { problem: 'Preencha o nome e o horário.' };
  if (others.some((p) => p.name.toLowerCase() === part.name.toLowerCase())) return { problem: `O período ${part.name} já existe.` };
  if (others.some((p) => p.from === part.from)) return { problem: 'Já existe um período que começa neste horário.' };
  if (others.length >= 8) return { problem: 'Use até 8 períodos.' };
  return { data: { parts: [...others, part].sort((a, b) => clock(a.from) - clock(b.from)) } };
}
export const withoutPart = (i) => (chosen.parts.length > 1 ? { data: { parts: chosen.parts.filter((p, n) => n !== i) } } : { problem: 'Deixe pelo menos um período.' });
// Lê a tela Cadastro: o que é obrigatório e se o RG é pedido.
export function readRequired(f) {
  const marked = Object.fromEntries(Object.keys(DEFAULTS.required).map((key) => [key, LOCKED.includes(key) || f[key] === '1']));
  return { required: marked, rg: marked.rg || f.ask_rg === '1' };
}

const lines = (s, max) => [...new Set(String(s ?? '').split('\n').map((x) => cleanText(x, max + 1)).filter(Boolean))];
// Lê o formulário de Ajustes. Devolve { problem } ou as opções prontas para gravar.
export function readOptions(f) {
  const [reasons, relations] = [lines(f.reasons, 90), lines(f.relations, 30)];
  if (!reasons.length || !relations.length) return { problem: 'Deixe pelo menos um item em cada lista.' };
  const long = reasons.find((x) => x.length > 90) || relations.find((x) => x.length > 30);
  if (long) return { problem: `"${long}" ficou longo demais. O motivo pode ter até 90 letras e o parentesco, até 30.` };
  if (reasons.length > 20 || relations.length > 20) return { problem: 'Use até 20 itens em cada lista.' };
  return { data: { reasons, relations } };
}
