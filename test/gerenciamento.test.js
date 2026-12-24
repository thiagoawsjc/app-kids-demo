import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX, PHRASES, isChanged, readTexts, setTexts, t, wordsOf } from '../textos.js';
import { THEMES, options, partEnd, partHours, partNow, partOf, readOptions, readPart, readRequired, required, setOptions, withoutPart } from '../opcoes.js';
import { byFamily } from '../buscar.js';
import { properName, realFood } from '../validate.js';
import { accessOfRole, typeList, withName, withSkills, withoutType } from '../acessos.js';

test('frase mudada vale no app, e vazia volta à original', () => {
  setTexts({ chamado_botao: 'Já vou', entrar_titulo: '' });
  assert.equal(t('chamado_botao'), 'Já vou');
  assert.equal(t('entrar_titulo'), 'Que bom ter sua família aqui');
  assert.deepEqual([isChanged('chamado_botao'), isChanged('entrar_titulo')], [true, false]);
  setTexts();
  assert.equal(t('chamado_por', { equipe: '{hora} $&', hora: '10:00' }), 'Chamado por {hora} $& às 10:00.');
});
test('formulário de frases confere as palavras entre chaves', () => {
  assert.equal(readTexts({ whatsapp: 'Oi {responsavel}, aqui é {equipe}' }, 'chamar').data.whatsapp, 'Oi {responsavel}, aqui é {equipe}');
  assert.match(readTexts({ whatsapp: 'Oi {pai}' }, 'chamar').problem, /\{pai\}/);
  assert.ok(readTexts({ whatsapp: 'x'.repeat(MAX + 1) }, 'chamar').problem);
  assert.equal(readTexts({ chamado_botao: ' Estou indo ' }, 'chamar').data.chamado_botao, '');
  assert.ok(readTexts({}, 'outro').problem);
});
test('as sugestões só usam palavras aceitas, e nenhuma chave se repete', () => {
  const keys = PHRASES.flatMap(([, , items]) => Object.keys(items));
  assert.equal(new Set(keys).size, keys.length);
  for (const [group, , items] of PHRASES) for (const [key, [, original, more]] of Object.entries(items)) for (const text of [original, ...(more?.ideas || [])]) assert.equal(readTexts({ [key]: text }, group).problem, undefined, `${key} ${wordsOf(key)}`);
});
const form = { reasons: 'Febre\n\n Chorando \nFebre', relations: 'Mãe\nPai' };
test('listas e horários', () => {
  const { data } = readOptions(form);
  assert.deepEqual(data, { reasons: ['Febre', 'Chorando'], relations: ['Mãe', 'Pai'] });
  for (const wrong of [{ reasons: ' ' }, { relations: 'x'.repeat(31) }, { reasons: 'x'.repeat(91) }]) assert.ok(readOptions({ ...form, ...wrong }).problem);
  setOptions({ ...data, noon: '13:00', evening: '18:30' });
  assert.deepEqual([779, 780, 1109, 1110].map(partOf), [0, 1, 1, 2]);
assert.deepEqual([0, 1, 2].map(partHours), ['das 0h às 12h59', 'das 13h às 18h29', 'a partir das 18h30']);
  setOptions({ theme: 'constructor' });
  assert.equal(options().theme, 'quintal');
});
test('as cores continuam legíveis', () => {
  const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const [name, c] of Object.values(THEMES)) for (const [front, back] of [[c.navy, c.sun], [c.navy, c.blue], [c.navy, c.sky], ['#ffffff', c.navy], [c.soft, c.sky], [c.soft, '#ffffff']]) assert.ok(contrast(front, back) >= 4.5, `${name} ${front} ${back}`);
});
test('períodos: incluir em ordem, editar e remover', () => {
  setOptions({});
  const { data } = readPart({ name: 'Culto das 10h', from: '09:30', to: '12:00' }, -1);
  assert.deepEqual(data.parts.map((p) => p.name), ['Manhã', 'Culto das 10h', 'Tarde', 'Noite']);
  setOptions(data);
  assert.deepEqual([0, 569, 570, 720, 1439].map(partOf), [0, 0, 1, 2, 3]);
  assert.equal(readPart({ name: 'Manhã', from: '08:00', to: '09:30' }, 0).data.parts[0].from, '08:00');
  for (const f of [{ name: 'tarde', from: '08:00', to: '09:00' }, { name: 'Novo', from: '12:00', to: '13:00' }, { name: '', from: '08:00', to: '09:00' }, { name: 'Novo', from: '', to: '09:00' }, { name: 'Novo', from: '08:00' }, { name: 'Novo', from: '08:00', to: '08:00' }, { name: 'Novo', from: '08:00', to: '10:00' }, { name: 'Novo', from: '10:00', to: '11:00' }]) assert.ok(readPart(f, -1).problem);
  setOptions({ parts: [{ name: 'Único', from: '09:00' }] });
  assert.equal(partOf(60), 0);
  assert.ok(withoutPart(0).problem);
  setOptions({});
});
test('períodos com horário final: o intervalo não some', () => {
  setOptions({ parts: [{ name: 'Manhã', from: '10:00', to: '12:00' }, { name: 'Noite', from: '19:00', to: '21:00' }] });
  assert.deepEqual([0, 1].map(partHours), ['das 10h às 12h', 'das 19h às 21h']);
  // 8h, 9h, 10h, 11h59, 12h, 17h59, 18h, 19h, 21h
  assert.deepEqual([480, 540, 600, 719, 720, 1079, 1080, 1140, 1260].map(partOf), [-1, 0, 0, 0, -1, -1, 1, 1, -1]);
  assert.deepEqual([540, 600, 720, 1080].map(partNow), [-1, 0, -1, -1]);
  assert.match(readPart({ name: 'Tarde', from: '11:00', to: '13:00' }, -1).problem, /Manhã/);
  assert.match(readPart({ name: 'Tarde', from: '18:00', to: '19:30' }, -1).problem, /Noite/);
  assert.equal(readPart({ name: 'Tarde', from: '12:00', to: '19:00' }, -1).data.parts.length, 3);
  setOptions({ parts: [{ name: 'Manhã', from: '10:00' }, { name: 'Noite', from: '19:00' }] });
  assert.deepEqual([0, 1].map(partEnd), ['19:00', '23:59']);
  setOptions({});
});
test('campos obrigatórios: o que não foi escolhido segue o padrão', () => {
  setOptions({ required: { food: true } });
  assert.deepEqual(['food', 'rg', 'child_cpf', 'whatsapp'].map(required), [true, false, false, true]);
  assert.deepEqual([readRequired({}).rg, readRequired({ rg: '1' }).rg, readRequired({}).required.whatsapp], [false, true, false]);
  setOptions({});
  assert.deepEqual(['Não tem', 'nenhuma.', 'Não pode leite', 'Nozes'].map((x) => Boolean(realFood(x))), [false, false, true, true]);
});
test('famílias: quem fez o cadastro primeiro, com os filhos da mesma conta', () => {
  const families = byFamily([{ uid: 'b', is_self: true, name: 'Zeca' }, { uid: 'a', is_self: false, name: 'Ana' }, { uid: 'a', is_self: true, name: 'Bia' }], [{ uid: 'a', name: 'Téo' }, { uid: 'a', name: 'Lia' }]);
  assert.deepEqual(families.map((f) => [f.people.map((p) => p.name), f.children.map((c) => c.name)]), [[['Bia', 'Ana'], ['Lia', 'Téo']], [['Zeca'], []]]);
});
test('nomes padronizados', () => {
  assert.deepEqual(['LIVIA DE ANDRADE WIELEWSKI', 'joão d\'ávila dos santos', 'ANA-MARIA E SILVA', 'Davi Lima'].map(properName), ['Livia de Andrade Wielewski', 'João D\'Ávila dos Santos', 'Ana-Maria e Silva', 'Davi Lima']);
});
test('tipos de professor', () => {
  assert.equal(accessOfRole('admin')('qr'), true);
  assert.equal(accessOfRole('staff', 'p1', null)('qr'), true); // nenhum tipo salvo ainda
  const saved = withSkills(null, 'p1', { report: '1' });
  assert.deepEqual(['report', 'qr'].map(accessOfRole('staff', 'p1', saved)), [true, false]);
  assert.equal(accessOfRole('staff', '', saved)('qr'), true);
  assert.equal(accessOfRole('staff', 'sumiu', saved)('qr'), false);
  assert.equal(accessOfRole(undefined)('qr'), false);
  assert.ok(withName(saved, undefined, 'professor 2', 'x').problem);
  assert.equal(typeList(withName(saved, undefined, 'Auxiliar', 'x').data).at(-1).name, 'Auxiliar');
  assert.equal(typeList(withoutType(saved, 'p1')).length, 3);
});
