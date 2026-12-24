// Salas: faixa de idade, ícone e a sala de cada criança.
import { html, raw } from './html.js';
import { ageOn } from './validate.js';

const N = '#12305c';
const eyes = (x1, x2, y) => `<circle cx="${x1}" cy="${y}" r="1.7" fill="${N}"/><circle cx="${x2}" cy="${y}" r="1.7" fill="${N}"/>`;
const smile = (x, y, w = 3) => `<path d="M${x - w} ${y}q${w} ${w} ${2 * w} 0" fill="none" stroke="${N}" stroke-width="1.6" stroke-linecap="round"/>`;
// nome, cor do fundo e desenho (48 x 48), separados pela idade em que costumam combinar.
export const GROUPS = [
  ['Até 2 anos', {
    pintinho: ['Pintinho', '#bfe6ff', `<path d="M20 38v5M28 38v5" stroke="#ff8a3d" stroke-width="2.6" stroke-linecap="round"/><path d="M21 12q3-6 6 0z" fill="#ffb300"/><circle cx="24" cy="25" r="14" fill="#ffd23f"/><path d="M11 25q-4 6 4 9zM37 25q4 6-4 9z" fill="#ffb300"/><path d="M21 25h6l-3 4.500z" fill="#ff8a3d"/>${eyes(18.5, 29.5, 21.5)}`],
    ursinho: ['Ursinho', '#ffe3c2', `<circle cx="13.5" cy="14.5" r="5.5" fill="#a8683a"/><circle cx="34.5" cy="14.5" r="5.5" fill="#a8683a"/><circle cx="13.5" cy="14.5" r="2.6" fill="#f3c79c"/><circle cx="34.5" cy="14.5" r="2.6" fill="#f3c79c"/><circle cx="24" cy="25" r="14" fill="#a8683a"/><ellipse cx="24" cy="30" rx="7" ry="5.5" fill="#f3c79c"/><ellipse cx="24" cy="27.5" rx="2.4" ry="1.7" fill="${N}"/>${eyes(18, 30, 22)}${smile(24, 31, 2.5)}`],
    baloes: ['Balões', '#fff1bf', `<path d="M15 25q2 9 9 17M33 25q-2 9-9 17M24 22v20" fill="none" stroke="${N}" stroke-width="1.5"/><ellipse cx="14" cy="18" rx="7" ry="8.5" fill="#f2545b"/><ellipse cx="34" cy="18" rx="7" ry="8.5" fill="#43b05c"/><ellipse cx="24" cy="14" rx="7.5" ry="9" fill="#3d9be9"/><path d="M20.5 11q1-3 3.5-3.5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>`],
  }],
  ['3 a 5 anos', {
    joaninha: ['Joaninha', '#cdeec5', `<path d="M19 11q-1-5-5-5M29 11q1-5 5-5" fill="none" stroke="${N}" stroke-width="1.8" stroke-linecap="round"/><circle cx="24" cy="15" r="7" fill="${N}"/><circle cx="24" cy="27" r="13.5" fill="#f2545b"/><path d="M24 14v26" stroke="${N}" stroke-width="2"/><path d="M12.5 20q11.5-10 23 0-11.5-4-23 0z" fill="${N}"/><g fill="${N}"><circle cx="17.5" cy="25" r="2.5"/><circle cx="30.5" cy="25" r="2.5"/><circle cx="18.5" cy="33" r="2.2"/><circle cx="29.5" cy="33" r="2.2"/></g><circle cx="21.5" cy="12.5" r="1.4" fill="#fff"/><circle cx="26.5" cy="12.5" r="1.4" fill="#fff"/>`],
    borboleta: ['Borboleta', '#ffdbe6', `<path d="M23 14q-1-5-5-6M25 14q1-5 5-6" fill="none" stroke="${N}" stroke-width="1.7" stroke-linecap="round"/><g fill="#8e6bd9"><ellipse cx="14.5" cy="19" rx="8.5" ry="7.5"/><ellipse cx="33.5" cy="19" rx="8.5" ry="7.5"/></g><g fill="#ff8fb1"><ellipse cx="17" cy="31.5" rx="6.5" ry="6"/><ellipse cx="31" cy="31.5" rx="6.5" ry="6"/></g><g fill="#ffd23f"><circle cx="13.5" cy="19" r="3"/><circle cx="34.5" cy="19" r="3"/></g><rect x="22" y="13" width="4" height="24" rx="2" fill="${N}"/>`],
    peixe: ['Peixe', '#bfe6ff', `<path d="M34 24l9-8v16z" fill="#ff8a3d"/><path d="M19 13q8-6 12 3zM20 35q6 5 9-2z" fill="#ff8a3d"/><ellipse cx="22" cy="24" rx="15" ry="11" fill="#ffa94d"/><path d="M22 13.500q5 10 0 21M29 15.500q4 8 0 17" fill="none" stroke="#fff" stroke-width="2.6"/><circle cx="14" cy="21.5" r="3" fill="#fff"/><circle cx="13.5" cy="21.5" r="1.6" fill="${N}"/>${smile(12, 27.5, 2)}`],
  }],
  ['6 a 8 anos', {
    estrela: ['Estrela', '#12305c', `<path d="M24 6l5.4 11.3 12.4 1.6-9.1 8.6 2.3 12.300L24 33.800l-11 6 2.3-12.3-9.1-8.6 12.4-1.600z" fill="#ffd23f" stroke="#ffd23f" stroke-width="3" stroke-linejoin="round"/>${eyes(20, 28, 22.5)}${smile(24, 26.5)}`],
    leao: ['Leão', '#fff1bf', `<g fill="#e8772e"><circle cx="24" cy="25" r="16.5"/><circle cx="12" cy="13" r="4"/><circle cx="36" cy="13" r="4"/></g><circle cx="24" cy="25.5" r="11.5" fill="#ffc857"/><path d="M21.5 26.500h5L24 29.500z" fill="${N}"/>${eyes(19.5, 28.5, 22.5)}${smile(24, 31)}`],
    foguete: ['Foguete', '#22498a', `<g fill="#fff"><circle cx="9" cy="17" r="1.3"/><circle cx="39" cy="13" r="1.3"/><circle cx="38" cy="33" r="1.3"/><circle cx="11" cy="33" r="1.3"/></g><path d="M20 35h8l-4 9z" fill="#ffb300"/><path d="M17 23l-6 8v5l7-3zM31 23l6 8v5l-7-3z" fill="#f2545b"/><path d="M24 4c7 6 8 13 8 19 0 5-1.5 9-3 12H19c-1.5-3-3-7-3-12 0-6 1-13 8-19z" fill="#fff"/><path d="M24 4c3.6 3 5.6 6.5 6.7 10H17.300C18.4 10.5 20.4 7 24 4z" fill="#f2545b"/><circle cx="24" cy="21.5" r="4" fill="#3d9be9" stroke="${N}" stroke-width="1.5"/>`],
  }],
  ['9 anos ou mais', {
    coroa: ['Coroa', '#ded2fa', `<path d="M8 15l8 8 8-12 8 12 8-8-3 21H11z" fill="#ffd23f" stroke="#ffd23f" stroke-width="2" stroke-linejoin="round"/><rect x="10.5" y="32" width="27" height="5" rx="2" fill="#ffb300"/><g fill="#f2545b"><circle cx="24" cy="10" r="2.8"/><circle cx="8" cy="14" r="2.4"/><circle cx="40" cy="14" r="2.4"/></g><circle cx="24" cy="27" r="2.5" fill="#3d9be9"/>`],
    biblia: ['Bíblia', '#cdeec5', `<rect x="12" y="8" width="25" height="32" rx="3" fill="#a33b3b"/><path d="M15 34h22v4.500a1.5 1.5 0 0 1-1.5 1.500H15a3 3 0 0 1 0-6z" fill="#fff"/><path d="M16 8v26" stroke="#7f2a2a" stroke-width="2"/><path d="M26.5 13v14M21.5 18h10" stroke="#ffd23f" stroke-width="3" stroke-linecap="round"/>`],
    musica: ['Música', '#ffdbe6', `<path d="M18 34V13l18-4v21" fill="none" stroke="${N}" stroke-width="3.4" stroke-linejoin="round"/><path d="M18 13l18-4v6l-18 4z" fill="${N}"/><ellipse cx="14" cy="34.5" rx="5.5" ry="4.5" fill="#f2545b"/><ellipse cx="32" cy="30.5" rx="5.5" ry="4.5" fill="#3d9be9"/>`],
  }],
];
const ALL = Object.assign({}, ...GROUPS.map(([, icons]) => icons));
export const isIcon = (key) => Object.hasOwn(ALL, key);
export const iconName = (key) => ALL[key][0];
export const roomIcon = (key, cls = '') => (isIcon(key) ? html`<svg class="sala ${cls}" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="${ALL[key][1]}"/>${raw(ALL[key][2])}</svg>` : '');

const known = (n) => Number.isInteger(n);
export function agesText({ from, to }) {
  if (!known(from) || !known(to)) return '';
  const years = (n) => (n === 1 ? '1 ano' : `${n} anos`);
  return from === to ? (from ? years(from) : 'menos de 1 ano') : from ? `${from} a ${years(to)}` : `até ${years(to)}`;
}
// A sala escolhida pela equipe. Sem escolha, vale a sala da idade da criança; se duas servem, a de faixa mais estreita.
export function roomFor(room, birth, rooms) {
  const chosen = room && rooms.find((r) => r.id === room);
  if (chosen) return chosen;
  const { years } = ageOn(birth);
  return rooms.filter((r) => known(r.from) && known(r.to) && years >= r.from && years <= r.to).sort((a, b) => (a.to - a.from) - (b.to - b.from) || a.from - b.from || a.name.localeCompare(b.name, 'pt-BR'))[0];
}
// Lê o formulário da sala. Devolve { problem } ou os dados prontos para gravar.
export function readRoom(f, name) {
  const age = (s) => (String(s ?? '').trim() === '' ? null : Number(s));
  const [from, to] = [age(f.from), age(f.to)];
  if (!name) return { problem: 'Digite o nome da sala.' };
  if ((from === null) !== (to === null)) return { problem: 'Preencha as duas idades ou deixe as duas em branco.' };
  if (from !== null && !(known(from) && known(to) && from >= 0 && to <= 17 && from <= to)) return { problem: 'Confira as idades: a primeira precisa ser menor ou igual à segunda, de 0 a 17 anos.' };
  return { data: { name, icon: isIcon(f.icon) ? f.icon : null, from, to } };
}
