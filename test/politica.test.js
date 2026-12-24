import test from 'node:test';
import assert from 'node:assert/strict';
import { validCnpj } from '../validate.js';
import { readOptions, setOptions } from '../opcoes.js';
import { policyText } from '../politica.js';

const form = { reasons: 'Chamar', relations: 'Mãe' };
test('CNPJ: confere os dígitos, no formato antigo e no novo com letras', () => {
  assert.ok(validCnpj('11222333000181'));
  assert.ok(validCnpj('12ABC34501DE35'));
  assert.ok(!validCnpj('11222333000182'));
  assert.ok(!validCnpj('00000000000000'));
});
test('a política mostra o que foi preenchido e esconde o que falta', () => {
  setOptions(readOptions(form).data);
  const empty = String(policyText());
  assert.ok(empty.includes('A igreja, no ministério infantil') && !empty.includes('CNPJ') && !empty.includes('undefined') && !empty.includes('Contato'));
  const { data } = readOptions({ ...form, owner: 'Igreja Teste', cnpj: '11222333000181', contact: 'kids@exemplo.com' });
  setOptions(data);
  const full = String(policyText());
  assert.ok(full.includes('Igreja Teste, CNPJ 11.222.333/0001-81') && full.includes('escreva para kids@exemplo.com'));
  assert.ok(readOptions({ ...form, cnpj: '123' }).problem);
  assert.ok(readOptions({ ...form, contact: 'sem-arroba' }).problem);
  setOptions();
});
