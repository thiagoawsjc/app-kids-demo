// Opções que o administrador muda em Gerenciar: cores, listas e campos. Ficam em config/church, no campo `options`.
import { cleanEmail, cleanText, validCnpj } from './validate.js';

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
  levels: [11, 21, 31], // a partir de quantas crianças o dia fica azul, amarelo e vermelho; abaixo disso, verde
  rg: true,
  owner: '', cnpj: '', contact: '', // para a política de privacidade
  required: { relation: true, whatsapp: true, person_cpf: true, person_photo: true, child_cpf: false, rg: false, food: false, child_photo: true },
};
let chosen = DEFAULTS;
export const setOptions = (saved) => {
  chosen = { ...DEFAULTS, ...saved, required: { ...DEFAULTS.required, ...saved?.required } };
  if (!Object.hasOwn(THEMES, chosen.theme)) chosen.theme = DEFAULTS.theme;
};
export const required = (key) => Boolean(chosen.required[key]);
export const options = () => chosen;

// A cor de um dia do calendário pela quantidade de crianças, do mais tranquilo ao mais cheio.
export const LEVELS = [['green', 'Verde'], ['blue', 'Azul'], ['yellow', 'Amarelo'], ['red', 'Vermelho']];
export const levelOf = (n) => LEVELS[chosen.levels.filter((from) => n >= from).length][0];
export const levelRange = (i) => {
  const [from, next] = [i ? chosen.levels[i - 1] : 1, chosen.levels[i]];
  return !next ? `${from} ou mais` : next - 1 === from ? String(from) : i ? `${from} a ${next - 1}` : `até ${next - 1}`;
};
export function readLevels(f) {
  const levels = [f.blue, f.yellow, f.red].map(Number);
  if (!levels.every((n) => Number.isInteger(n) && n >= 2 && n <= 999) || levels[0] >= levels[1] || levels[1] >= levels[2]) return { problem: 'Use números a partir de 2, cada um maior que o anterior: azul, amarelo e vermelho.' };
  return { data: { levels } };
}
// Lê a tela Cadastro: o que é obrigatório e se o RG é pedido.
export function readRequired(f) {
  const marked = Object.fromEntries(Object.keys(DEFAULTS.required).map((key) => [key, f[key] === '1']));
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
  const cnpj = String(f.cnpj ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (cnpj && !validCnpj(cnpj)) return { problem: 'Este CNPJ não é válido. Confira os números.' };
  const contact = cleanText(f.contact, 120) && cleanEmail(f.contact);
  if (contact === null || contact === undefined) return { problem: 'Confira o e-mail para as famílias.' };
  return { data: { reasons, relations, owner: cleanText(f.owner, 120), cnpj: cnpj.replace(/^(..)(...)(...)(....)(..)$/, '$1.$2.$3/$4-$5'), contact } };
}
