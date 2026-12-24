import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX, PHRASES, isChanged, readTexts, setTexts, t, wordsOf } from '../textos.js';
import { THEMES, options, readOptions, readRequired, required, setOptions } from '../opcoes.js';
import { byFamily } from '../buscar.js';
import { properName, realFood } from '../validate.js';
import { accessOfRole, readAccess } from '../acessos.js';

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
test('listas', () => {
  const { data } = readOptions(form);
  assert.deepEqual(data, { reasons: ['Febre', 'Chorando'], relations: ['Mãe', 'Pai'], owner: '', cnpj: '', contact: '' });
  for (const wrong of [{ reasons: ' ' }, { relations: 'x'.repeat(31) }, { reasons: 'x'.repeat(91) }]) assert.ok(readOptions({ ...form, ...wrong }).problem);
  setOptions({ theme: 'constructor' });
  assert.equal(options().theme, 'quintal');
});
test('as cores continuam legíveis', () => {
  const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const [name, c] of Object.values(THEMES)) for (const [front, back] of [[c.navy, c.sun], [c.navy, c.blue], [c.navy, c.sky], ['#ffffff', c.navy], [c.soft, c.sky], [c.soft, '#ffffff']]) assert.ok(contrast(front, back) >= 4.5, `${name} ${front} ${back}`);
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
test('liberações do professor e do administrador', () => {
  assert.equal(accessOfRole('admin')('fotos'), true);
  assert.equal(accessOfRole('staff', '', null)('qr'), true); // ninguém mexeu ainda
  const old = { p1: { name: 'Professor 1', report: true, qr: false } };
  assert.deepEqual(['report', 'qr'].map(accessOfRole('staff', 'p1', old)), [true, false]); // tipo antigo, até salvar as novas
  assert.equal(accessOfRole('staff', 'sumiu', old)('qr'), false);
  const saved = { ...old, ...readAccess('professor', { qr: '1' }), ...readAccess('admin', { fotos: '1' }) };
  assert.deepEqual(['report', 'qr'].map(accessOfRole('staff', 'p1', saved)), [false, true]);
  assert.deepEqual(['fotos', 'frases', 'people'].map(accessOfRole('admin', '', saved)), [true, false, true]);
  assert.equal(accessOfRole(undefined, '', saved)('qr'), false);
});
