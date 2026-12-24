import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX, PHRASES, isChanged, readTexts, setTexts, t, wordsOf } from '../textos.js';
import { THEMES, options, partOf, partsText, readOptions, setOptions } from '../opcoes.js';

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
const form = { reasons: 'Febre\n\n Chorando \nFebre', relations: 'Mãe\nPai', noon: '13:00', evening: '18:30' };
test('listas e horários', () => {
  const { data } = readOptions(form);
  assert.deepEqual(data, { reasons: ['Febre', 'Chorando'], relations: ['Mãe', 'Pai'], noon: '13:00', evening: '18:30', rg: false });
  for (const wrong of [{ reasons: ' ' }, { relations: 'x'.repeat(31) }, { reasons: 'x'.repeat(91) }, { noon: '19:00' }, { evening: '' }]) assert.ok(readOptions({ ...form, ...wrong }).problem);
  setOptions(data);
  assert.deepEqual([779, 780, 1109, 1110].map(partOf), [0, 1, 1, 2]);
  assert.equal(partsText(), 'Manhã: entradas até 12h59. Tarde: de 13h a 18h29. Noite: a partir das 18h30.');
  setOptions({ theme: 'constructor' });
  assert.equal(options().theme, 'quintal');
});
test('as cores continuam legíveis', () => {
  const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const [name, c] of Object.values(THEMES)) for (const [front, back] of [[c.navy, c.sun], [c.navy, c.blue], [c.navy, c.sky], ['#ffffff', c.navy], [c.soft, c.sky], [c.soft, '#ffffff']]) assert.ok(contrast(front, back) >= 4.5, `${name} ${front} ${back}`);
});
