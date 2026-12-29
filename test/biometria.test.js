import test from 'node:test';
import assert from 'node:assert/strict';
import * as bio from '../biometria.js';

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, x) => saved.set(k, String(x)), removeItem: (k) => saved.delete(k) };
const answer = (flags, id = [1, 2, 3]) => ({ rawId: new Uint8Array(id).buffer, response: { authenticatorData: new Uint8Array([...new Array(32).fill(0), flags]).buffer } });
let reply;
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { credentials: { create: async () => ({ rawId: new Uint8Array([1, 2, 3]).buffer }), get: async () => reply } } });
const ana = { uid: 'ana', email: 'ana@exemplo.com' };

test('a biometria vale só para a conta que ligou e guarda se está trancada', async () => {
  await bio.enable(ana);
  assert.equal(bio.of('ana').locked, false);
  assert.equal(bio.of('bia'), null);
  bio.lock();
  assert.equal(bio.of('ana').locked, true);
  bio.unlock();
  assert.equal(bio.of('ana').locked, false);
  bio.off();
  assert.equal(bio.of('ana'), null);
});
test('só aceita quando o celular diz que conferiu a pessoa, e com a chave certa', async () => {
  await bio.enable(ana);
  reply = answer(5);
  await bio.confirm('ana');
  reply = answer(1); // só tocou, sem conferir
  await assert.rejects(bio.confirm('ana'), { name: 'NotAllowedError' });
  reply = answer(5, [9]);
  await assert.rejects(bio.confirm('ana'), { name: 'NotAllowedError' });
});
