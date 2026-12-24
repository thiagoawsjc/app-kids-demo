// Tipos de professor: o que cada um pode ver e fazer. Ficam em config/types, e o firestore.rules confere as mesmas chaves.
// Quem está na equipe sem um tipo escolhido tem o acesso completo de professor.
import { cleanText } from './validate.js';

export const SKILLS = [
  ['Pode ver', [
    ['report', 'Movimento, relatório, calendário e histórico', 'Quem entrou, saiu e quando os pais foram chamados.'],
    ['people', 'Dados dos pais', 'Nome e telefone, e a busca por eles. Quem lê QR Code ou chama os pais ainda vê o responsável daquela criança.'],
  ]],
  ['Pode fazer', [
    ['qr', 'Ler QR Code', 'Dá entrada e saída com o código da família.'],
    ['call', 'Chamar os pais', 'Pelo aviso do app e pelo WhatsApp.'],
    ['room', 'Mudar a criança de sala', ''],
  ]],
];
const KEYS = SKILLS.flatMap(([, list]) => list.map(([key]) => key));
const full = (name, order) => ({ name, order, ...Object.fromEntries(KEYS.map((key) => [key, true])) });
const FIRST = { tio: full('Tio ou tia', 0), p1: full('Professor 1', 1), p2: full('Professor 2', 2), p3: full('Professor 3', 3) };

// `saved` é o documento config/types; enquanto ele não existe, valem os tipos sugeridos, todos com acesso completo.
export const allTypes = (saved) => saved || FIRST;
export const typeList = (saved) => Object.entries(allTypes(saved)).map(([id, x]) => ({ ...x, id })).sort((a, b) => a.order - b.order);
export function accessOfRole(role, type, saved) {
  if (role === 'admin' || (role && (!type || !saved))) return () => true;
  return (key) => Boolean(role && saved?.[type]?.[key]);
}
export const withSkills = (saved, id, f) => ({ ...allTypes(saved), [id]: { ...allTypes(saved)[id], ...Object.fromEntries(KEYS.map((key) => [key, f[key] === '1'])) } });
// Tipo novo (sem `id`) ou nome trocado. Devolve { problem } ou a lista toda, pronta para gravar.
export function withName(saved, id, name, newId) {
  const list = typeList(saved);
  const clean = cleanText(name, 30);
  if (!clean) return { problem: 'Digite o nome do tipo.' };
  if (list.some((x) => x.id !== id && x.name.toLowerCase() === clean.toLowerCase())) return { problem: `O tipo ${clean} já existe.` };
  if (!id && list.length >= 10) return { problem: 'Use até 10 tipos.' };
  return { data: { ...allTypes(saved), [id || newId]: id ? { ...allTypes(saved)[id], name: clean } : full(clean, Math.max(-1, ...list.map((x) => x.order)) + 1) } };
}
export const withoutType = (saved, id) => Object.fromEntries(Object.entries(allTypes(saved)).filter(([key]) => key !== id));
