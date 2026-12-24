import test from 'node:test';
import assert from 'node:assert/strict';
import { everyone } from '../pessoas.js';

test('uma linha por pessoa, e o cadastro que ela fez vale mais que o nome digitado antes', () => {
  const people = [{ id: 'u1', uid: 'u1', name: 'Rui Lima', relation: 'Pai' }, { id: 'u2', uid: 'u2', name: 'Ana Reis', relation: 'Mãe' }];
  const accounts = [{ id: 'rui@x.com', uid: 'u1', name: 'Rui Digitado' }, { id: 'novo@x.com', name: 'Novo' }, { id: 'vazio@x.com', uid: 'u3' }];
  const staff = [{ id: 'rui@x.com', role: 'staff', name: 'Rui Antigo' }, { id: 'leo@x.com', role: 'admin', name: 'Leo' }];
  const rows = everyone({ people, accounts, staff, seen: new Set(['leo@x.com']) });
  assert.deepEqual(rows.map((r) => [r.name, r.email, r.role, r.waiting]), [['Ana Reis', '', undefined, false], ['Leo', 'leo@x.com', 'admin', false], ['Novo', 'novo@x.com', undefined, true], ['Rui Lima', 'rui@x.com', 'staff', false], ['', 'vazio@x.com', undefined, false]]);
});
