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
  noon: '12:00',
  evening: '17:00',
  rg: true,
};
let chosen = DEFAULTS;
export const setOptions = (saved) => { chosen = { ...DEFAULTS, ...saved }; if (!Object.hasOwn(THEMES, chosen.theme)) chosen.theme = DEFAULTS.theme; };
export const options = () => chosen;

const clock = (s) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(s || '') ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : null);
// 0 de manhã, 1 à tarde, 2 à noite; `minutes` conta desde a meia-noite.
export const partOf = (minutes) => (minutes < clock(chosen.noon) ? 0 : minutes < clock(chosen.evening) ? 1 : 2);
const hour = (n) => `${Math.floor(n / 60)}h${n % 60 ? String(n % 60).padStart(2, '0') : ''}`;
export const partsText = () => `Manhã: entradas até ${hour(clock(chosen.noon) - 1)}. Tarde: de ${hour(clock(chosen.noon))} a ${hour(clock(chosen.evening) - 1)}. Noite: a partir das ${hour(clock(chosen.evening))}.`;

const lines = (s, max) => [...new Set(String(s ?? '').split('\n').map((x) => cleanText(x, max + 1)).filter(Boolean))];
// Lê o formulário de Ajustes. Devolve { problem } ou as opções prontas para gravar.
export function readOptions(f) {
  const [reasons, relations] = [lines(f.reasons, 90), lines(f.relations, 30)];
  if (!reasons.length || !relations.length) return { problem: 'Deixe pelo menos um item em cada lista.' };
  const long = reasons.find((x) => x.length > 90) || relations.find((x) => x.length > 30);
  if (long) return { problem: `"${long}" ficou longo demais. O motivo pode ter até 90 letras e o parentesco, até 30.` };
  if (reasons.length > 20 || relations.length > 20) return { problem: 'Use até 20 itens em cada lista.' };
  const [noon, evening] = [clock(f.noon), clock(f.evening)];
  if (!noon || !evening || noon >= evening) return { problem: 'Confira os horários: a noite precisa começar depois da tarde.' };
  return { data: { reasons, relations, noon: f.noon, evening: f.evening, rg: f.rg === '1' } };
}
