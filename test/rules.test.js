import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import * as fb from '../src-firebase.js';

fb.setLogLevel('silent');
const project = 'demo-kids';
const owner = { authorization: 'Bearer owner', 'content-type': 'application/json' };
const post = (url, body, method = 'POST') => fetch(url, { method, headers: owner, body: JSON.stringify(body) }).then(async (r) => { assert.ok(r.ok, await r.text()); });
const seed = (path, fields) => post(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/${path}`, { fields }, 'PATCH');

async function user(email, verified = true) {
  const app = fb.initializeApp({ projectId: project, apiKey: 'x' }, email);
  const auth = fb.getAuth(app);
  fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = fb.getFirestore(app);
  fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const { user: u } = await fb.createUserWithEmailAndPassword(auth, email, 'senha-segura');
  if (verified) {
    await post(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${project}/accounts:update`, { localId: u.uid, emailVerified: true });
    await u.getIdToken(true);
  }
  return { uid: u.uid, db, d: (...p) => fb.doc(db, ...p), c: (p) => fb.collection(db, p) };
}
const PHOTO = 'data:image/jpeg;base64,AAAA';
const NEW = 'data:image/jpeg;base64,BBBB';
const no = (promise) => assert.rejects(promise, { code: 'permission-denied' });
const person = (uid, more) => ({ uid, is_self: true, name: 'Ana Lima', relation: 'Mãe', whatsapp: '5511955512345', cpf_mask: '***.447.777-**', can_pickup: true, photo: PHOTO, ...more });
const child = (uid, more) => ({ uid, name: 'Davi Lima', birth: '2020-01-02', food: '', photo: PHOTO, room: null, consent_at: fb.serverTimestamp(), ...more });
const later = (ms) => fb.Timestamp.fromMillis(Date.now() + ms);
const pass = (uid, more) => ({ uid, kind: 'retirada', child_id: 'davi', person_id: uid, expires_at: later(3600e3), used_at: null, used_by: null, ...more });
const token = (n) => `token-bem-comprido-${n}`;
function confirm(u, id, uid, more = {}, { log = true, state = true, kind = 'retirada' } = {}) {
  const b = fb.writeBatch(u.db);
  b.update(u.d('passes', id), { used_at: fb.serverTimestamp(), used_by: u.uid });
  if (state) b.update(u.d('children', 'davi'), { inside_at: kind === 'entrada' ? fb.serverTimestamp() : null, last_scan: id });
  if (log) b.set(u.d('pickups', id), { uid, kind, child_id: 'davi', child: 'Davi Lima', person_name: 'Ana Lima', relation: 'Mãe', at: fb.serverTimestamp(), by: u.uid, ...more });
  return b.commit();
}
async function enter(n) {
  await fb.setDoc(ana.d('passes', token(n)), pass(ana.uid, { kind: 'entrada' }));
  await confirm(staff, token(n), ana.uid, {}, { kind: 'entrada' });
}
let ana, bia, staff, admin, fake;

before(async () => {
  [ana, bia, staff, admin, fake] = await Promise.all([user('ana@x.com'), user('bia@x.com'), user('equipe@x.com'), user('admin@x.com'), user('falso@x.com', false)]);
  await seed('staff/admin@x.com', { role: { stringValue: 'admin' } });
  await seed('staff/falso@x.com', { role: { stringValue: 'admin' } });
  await fb.setDoc(admin.d('staff', 'equipe@x.com'), { role: 'staff' });
  await fb.setDoc(admin.d('rooms', 'azul'), { name: 'Azul' });
  const b = fb.writeBatch(ana.db);
  b.set(ana.d('people', ana.uid), person(ana.uid));
  b.set(ana.d('people', ana.uid, 'private', 'dados'), { cpf: '11144477735' });
  b.set(ana.d('children', 'davi'), child(ana.uid));
  b.set(ana.d('children', 'davi', 'private', 'dados'), { cpf: '52998224725', rg: '' });
  await b.commit();
});

test('sem e-mail confirmado não grava nem lê, mesmo que o e-mail esteja na equipe', async () => {
  await no(fb.setDoc(fake.d('people', fake.uid), person(fake.uid)));
  await no(fb.getDocs(fake.c('children')));
  await no(fb.getDoc(fake.d('staff', 'falso@x.com')));
});
test('no primeiro acesso a pessoa pergunta pela própria ficha', async () => {
  assert.equal((await fb.getDoc(bia.d('people', bia.uid))).exists(), false);
  assert.equal((await fb.getDoc(bia.d('staff', 'bia@x.com'))).exists(), false);
});
test('uma família não vê nem muda a outra', async () => {
  await no(fb.getDocs(bia.c('children')));
  await no(fb.getDoc(bia.d('children', 'davi')));
  await no(fb.getDoc(bia.d('people', ana.uid)));
  await no(fb.getDoc(bia.d('children', 'davi', 'private', 'dados')));
  await no(fb.setDoc(bia.d('children', 'davi', 'private', 'dados'), { cpf: '52998224725', rg: '' }));
  await no(fb.setDoc(bia.d('children', 'davi'), child(bia.uid)));
  await no(fb.deleteDoc(bia.d('children', 'davi')));
  await no(fb.setDoc(bia.d('people', 'x'), person(ana.uid, { is_self: false })));
  assert.equal((await fb.getDocs(fb.query(ana.c('children'), fb.where('uid', '==', ana.uid)))).size, 1);
});
test('equipe vê crianças, nunca CPF completo, e só muda a sala', async () => {
  assert.ok((await fb.getDocs(staff.c('children'))).size >= 1);
  await no(fb.getDoc(staff.d('children', 'davi', 'private', 'dados')));
  await no(fb.getDoc(staff.d('people', ana.uid, 'private', 'dados')));
  assert.ok((await fb.getDocs(staff.c('people'))).size >= 1);
  await no(fb.getDocs(bia.c('people')));
  await no(fb.updateDoc(staff.d('children', 'davi'), { name: 'Outro nome' }));
  await no(fb.updateDoc(staff.d('children', 'davi'), { room: 'nao-existe' }));
  await fb.updateDoc(staff.d('children', 'davi'), { room: 'azul' });
  await no(fb.updateDoc(ana.d('children', 'davi'), { room: null }));
  await fb.updateDoc(ana.d('children', 'davi'), { food: 'Leite' });
});
test('só administrador mexe na equipe, nas salas e nos ajustes', async () => {
  for (const u of [ana, staff]) {
    await no(fb.setDoc(u.d('staff', 'novo@x.com'), { role: 'staff' }));
    await no(fb.setDoc(u.d('rooms', 'nova'), { name: 'Nova' }));
    await no(fb.setDoc(u.d('rooms', 'azul'), { name: 'Outra' }));
    await no(fb.deleteDoc(u.d('rooms', 'azul')));
    await no(fb.setDoc(u.d('config', 'church'), { church_name: 'Invasão' }));
    await no(fb.getDocs(u.c('staff')));
  }
  await no(fb.setDoc(admin.d('staff', 'novo@x.com'), { role: 'dono' }));
  await fb.setDoc(admin.d('staff', 'novo@x.com'), { role: 'admin', name: 'Novo' });
  await fb.setDoc(admin.d('staff', 'novo@x.com'), { role: 'staff', name: 'Novo' });
  await fb.deleteDoc(admin.d('staff', 'novo@x.com'));
  await no(fb.deleteDoc(admin.d('staff', 'admin@x.com')));
  await no(fb.setDoc(admin.d('staff', 'admin@x.com'), { role: 'staff' }));
  await no(fb.setDoc(staff.d('staff', 'equipe@x.com'), { role: 'admin' }));
  await fb.setDoc(admin.d('rooms', 'verde'), { name: 'Verde' });
  await fb.setDoc(admin.d('rooms', 'verde'), { name: 'Verde claro' });
  await fb.setDoc(admin.d('rooms', 'verde'), { name: 'Verde', icon: 'leao', from: 3, to: 5 });
  await fb.setDoc(admin.d('rooms', 'verde'), { name: 'Verde', icon: null, from: null, to: null });
  for (const x of [{ from: 18 }, { to: '5' }, { icon: '<b>' }, { cor: 'azul' }]) await no(fb.setDoc(admin.d('rooms', 'verde'), { name: 'Verde', ...x }));
  await fb.deleteDoc(admin.d('rooms', 'verde'));
  await fb.setDoc(admin.d('config', 'church'), { church_name: 'Kids', version: 1 });
});
test('QR Code: só para a própria criança e pessoa autorizada, por no máximo um dia', async () => {
  await no(fb.setDoc(bia.d('passes', token('b')), pass(bia.uid, { person_id: ana.uid })));
  await no(fb.setDoc(ana.d('passes', 'curto'), pass(ana.uid)));
  await no(fb.setDoc(ana.d('passes', token('longo')), pass(ana.uid, { expires_at: later(48 * 3600e3) })));
  await fb.setDoc(ana.d('people', 'tio'), person(ana.uid, { is_self: false, can_pickup: false }));
  await no(fb.setDoc(ana.d('passes', token('tio')), pass(ana.uid, { person_id: 'tio' })));
  await fb.setDoc(ana.d('passes', token('ok')), pass(ana.uid));
  await no(fb.getDoc(bia.d('passes', token('ok'))));
  await no(fb.getDocs(staff.c('passes')));
});
test('retirada: só a equipe, uma vez, com registro verdadeiro que ninguém apaga no dia', async () => {
  const id = token('uso');
  await fb.setDoc(ana.d('passes', id), pass(ana.uid));
  await no(confirm(staff, id, ana.uid)); // ainda não entrou
  await enter('entrada1');
  await no(enter('entrada2')); // já está no Kids
  await no(confirm(staff, token('entrada2'), ana.uid)); // QR de entrada não retira
  await no(fb.deleteDoc(ana.d('children', 'davi')));
  await no(fb.updateDoc(ana.d('children', 'davi'), { inside_at: null }));
  await no(fb.updateDoc(staff.d('children', 'davi'), { inside_at: null }));
  await no(fb.updateDoc(staff.d('children', 'davi'), { inside_at: null, last_scan: token('entrada1') }));
  await no(confirm(staff, id, ana.uid, {}, { state: false }));
  // chamado: só a equipe chama, só a família responde
let n = 0;
  const call = (u, more = {}, { log = {}, skip } = {}) => {
    const key = `log-${n += 1}`;
    const data = { uid: ana.uid, child: 'Davi Lima', reason: 'Está chorando', by: u.uid, by_name: 'Prof', at: fb.serverTimestamp(), ...more };
    const b = fb.writeBatch(u.db);
    b.set(u.d('calls', 'davi'), { ...data, seen_at: null, log: key });
    if (!skip) b.set(u.d('call_log', key), { ...data, child_id: 'davi', first: true, ...log });
    return b.commit();
  };
  await no(call(ana)); await no(call(bia)); await no(call(staff, { uid: bia.uid })); await no(call(staff, { child: 'Outra' }));
  await no(call(staff, {}, { skip: true })); // todo chamado entra no histórico
  await no(call(staff, {}, { log: { first: false } }));
  await no(call(staff, {}, { log: { reason: 'Outro motivo' } }));
  await call(staff);
  await no(call(staff)); // o segundo da mesma presença não é o primeiro
  await call(staff, {}, { log: { first: false } });
  await no(fb.setDoc(staff.d('call_log', 'solto'), { uid: ana.uid, child_id: 'davi', child: 'Davi Lima', reason: 'x', by: staff.uid, by_name: 'Prof', at: fb.serverTimestamp(), first: true }));
  await no(fb.getDocs(bia.c('call_log')));
  const logs = (await fb.getDocs(staff.c('call_log'))).docs;
  assert.equal(logs.length, 2);
  await no(fb.deleteDoc(staff.d('call_log', logs[0].id)));
  await no(fb.deleteDoc(ana.d('call_log', logs[0].id)));
  await fb.deleteDoc(admin.d('call_log', logs[0].id)); // só o administrador exclui do histórico
  await no(fb.getDoc(bia.d('calls', 'davi')));
  await no(fb.updateDoc(staff.d('calls', 'davi'), { seen_at: fb.serverTimestamp() }));
  await no(fb.updateDoc(bia.d('calls', 'davi'), { seen_at: fb.serverTimestamp() }));
  await no(fb.updateDoc(ana.d('calls', 'davi'), { reason: 'Outro' }));
  assert.equal((await fb.getDocs(fb.query(ana.c('calls'), fb.where('uid', '==', ana.uid)))).size, 1);
  await fb.updateDoc(ana.d('calls', 'davi'), { seen_at: fb.serverTimestamp() });
  await no(fb.deleteDoc(ana.d('calls', 'davi')));
  await call(staff, {}, { log: { first: false } });
  await no(confirm(ana, id, ana.uid));
  await no(confirm(bia, id, ana.uid));
  await no(confirm(staff, id, ana.uid, {}, { log: false }));
  await no(confirm(staff, id, ana.uid, { person_name: 'Outra pessoa' }));
  await confirm(staff, id, ana.uid);
  assert.equal((await fb.getDoc(ana.d('children', 'davi'))).data().inside_at, null);
  await no(call(staff)); // já foi embora
  await no(confirm(staff, id, ana.uid));
  await no(fb.deleteDoc(ana.d('pickups', id)));
  await no(fb.deleteDoc(staff.d('pickups', id)));
  await no(fb.getDocs(bia.c('pickups')));
});
test('a troca de foto sempre deixa histórico, que só o administrador vê e apaga', async () => {
  await fb.setDoc(ana.d('children', 'lia'), child(ana.uid, { name: 'Lia Lima' }));
  await fb.setDoc(ana.d('people', 'tia'), person(ana.uid, { is_self: false, name: 'Eva Lima' }));
  for (const [kind, col, id, name] of [['crianca', 'children', 'lia', 'Lia Lima'], ['pessoa', 'people', 'tia', 'Eva Lima']]) {
    const swap = (log, more = {}, photo = NEW, u = ana) => {
      const b = fb.writeBatch(u.db);
      b.update(u.d(col, id), { photo, photo_log: log });
      b.set(u.d('photos', log), { uid: u.uid, kind, owner_id: id, name, photo: PHOTO, at: fb.serverTimestamp(), ...more });
      return b.commit();
    };
    await no(fb.updateDoc(ana.d(col, id), { photo: NEW }));
    await no(fb.updateDoc(ana.d(col, id), { photo: null }));
    await no(swap(`x-${id}`, { photo: NEW })); // histórico com foto falsa
    await no(swap(`x-${id}`, { name: 'Outro nome' }));
    await no(swap(`x-${id}`, {}, NEW, bia));
    await swap(`h-${id}`);
    await no(fb.updateDoc(ana.d(col, id), { photo: PHOTO })); // não vale reaproveitar o registro antigo
    await no(fb.updateDoc(ana.d(col, id), { photo_log: 'outro' }));
    await fb.updateDoc(ana.d(col, id), { name: `${name} Dias` });
    await no(fb.getDoc(ana.d('photos', `h-${id}`)));
    assert.ok((await fb.getDoc(staff.d('photos', `h-${id}`))).exists());
    await no(fb.getDocs(staff.c('photos')));
    for (const u of [ana, staff]) await no(fb.deleteDoc(u.d('photos', `h-${id}`)));
    const again = (prev) => {
      const b = fb.writeBatch(ana.db);
      b.update(ana.d(col, id), { photo: PHOTO, photo_log: `h2-${id}` });
      b.set(ana.d('photos', `h2-${id}`), { uid: ana.uid, kind, owner_id: id, name: `${name} Dias`, photo: NEW, at: fb.serverTimestamp(), ...prev });
      return b.commit();
    };
    await no(again({})); // esconder a foto anterior da equipe não é aceito
    await no(again({ prev: 'outra' }));
    await again({ prev: `h-${id}` });
    await no(fb.updateDoc(admin.d('photos', `h-${id}`), { photo: NEW }));
  }
  await no(fb.setDoc(ana.d('photos', 'solta'), { uid: ana.uid, kind: 'crianca', owner_id: 'lia', name: 'Lia Lima Dias', photo: PHOTO, at: fb.serverTimestamp() }));
  assert.equal((await fb.getDocs(admin.c('photos'))).size, 4);
  await fb.deleteDoc(admin.d('photos', 'h-lia'));
});
test('cadastro antigo sem foto não gera QR Code', async () => {
  await fb.setDoc(ana.d('children', 'antigo'), child(ana.uid));
  await post(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/children/antigo?updateMask.fieldPaths=photo`, { fields: { photo: { nullValue: null } } }, 'PATCH');
  await no(fb.setDoc(ana.d('passes', token('antigo')), pass(ana.uid, { child_id: 'antigo' })));
  await fb.updateDoc(ana.d('children', 'antigo'), { photo: NEW });
});
test('aparelho para avisos: a família cadastra o seu, a equipe lê e outra família não', async () => {
  const device = (u, more) => ({ uid: u.uid, endpoint: 'https://fcm.googleapis.com/fcm/send/abc', at: fb.serverTimestamp(), ...more });
  await fb.setDoc(ana.d('devices', 'a1'), device(ana));
  await fb.setDoc(ana.d('devices', 'a1'), device(ana));
  await no(fb.setDoc(bia.d('devices', 'a1'), device(bia)));
  await no(fb.setDoc(bia.d('devices', 'b1'), device(ana)));
  await no(fb.setDoc(ana.d('devices', 'a2'), device(ana, { endpoint: 'http://site-qualquer.com/abc' })));
  await no(fb.setDoc(fake.d('devices', 'f1'), device(fake)));
  await no(fb.getDocs(fb.query(bia.c('devices'), fb.where('uid', '==', ana.uid))));
  await no(fb.deleteDoc(bia.d('devices', 'a1')));
  assert.equal((await fb.getDocs(fb.query(staff.c('devices'), fb.where('uid', '==', ana.uid)))).size, 1);
  await fb.deleteDoc(staff.d('devices', 'a1'));
});
test('entrada esquecida há mais de 12 horas não impede a próxima', async () => {
  await fb.setDoc(ana.d('children', 'bento'), child(ana.uid, { name: 'Bento Lima' }));
  await no(fb.setDoc(ana.d('children', 'novo'), child(ana.uid, { inside_at: fb.serverTimestamp() })));
  await post(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/children/bento?updateMask.fieldPaths=inside_at`, { fields: { inside_at: { timestampValue: new Date(Date.now() - 13 * 3600e3).toISOString() } } }, 'PATCH');
  const id = token('bento');
  await fb.setDoc(ana.d('passes', id), pass(ana.uid, { kind: 'entrada', child_id: 'bento' }));
  const b = fb.writeBatch(staff.db);
  b.update(staff.d('passes', id), { used_at: fb.serverTimestamp(), used_by: staff.uid });
  b.update(staff.d('children', 'bento'), { inside_at: fb.serverTimestamp(), last_scan: id });
  b.set(staff.d('pickups', id), { uid: ana.uid, kind: 'entrada', child_id: 'bento', child: 'Bento Lima', person_name: 'Ana Lima', relation: 'Mãe', at: fb.serverTimestamp(), by: staff.uid });
  await b.commit();
});
test('pessoa que perdeu a autorização e QR Code vencido não liberam a criança', async () => {
  await enter('entrada3');
  await fb.setDoc(ana.d('people', 'avo'), person(ana.uid, { is_self: false, name: 'Rui Lima', relation: 'Avô' }));
  await fb.setDoc(ana.d('passes', token('avo')), pass(ana.uid, { person_id: 'avo' }));
  await fb.updateDoc(ana.d('people', 'avo'), { can_pickup: false });
  await no(confirm(staff, token('avo'), ana.uid, { person_name: 'Rui Lima', relation: 'Avô' }));
  await fb.setDoc(ana.d('passes', token('vence')), pass(ana.uid, { expires_at: later(1500) }));
  await new Promise((r) => { setTimeout(r, 2000); });
  await no(confirm(staff, token('vence'), ana.uid));
});

test('acessos: cada um registra os próprios, e só o administrador vê', async () => {
  const at = fb.serverTimestamp();
  await fb.setDoc(staff.d('staff', 'equipe@x.com', 'accesses', 'a1'), { at });
  await no(fb.setDoc(staff.d('staff', 'equipe@x.com', 'accesses', 'a2'), { at: later(-864e5) }));
  await no(fb.setDoc(staff.d('staff', 'admin@x.com', 'accesses', 'a3'), { at }));
  await no(fb.setDoc(ana.d('staff', 'ana@x.com', 'accesses', 'a4'), { at }));
  await no(fb.deleteDoc(staff.d('staff', 'equipe@x.com', 'accesses', 'a1')));
  await no(fb.getDocs(staff.c('staff/equipe@x.com/accesses')));
  assert.equal((await fb.getCount(admin.c('staff/equipe@x.com/accesses'))).data().count, 1);
});
test('WhatsApp, fotos e CPF podem ficar em branco, mas não com valor inválido', async () => {
  const save = (kind, id, data, secret) => { const b = fb.writeBatch(ana.db); b.set(ana.d(kind, id), data); b.set(ana.d(kind, id, 'private', 'dados'), secret); return b.commit(); };
  await save('people', 'primo', person(ana.uid, { is_self: false, whatsapp: '', photo: null }), { cpf: '11144477735' });
  await save('children', 'nina', child(ana.uid, { photo: null }), { cpf: '', rg: '' });
  await save('people', 'prima', person(ana.uid, { is_self: false, cpf_mask: '' }), { cpf: '' });
  await no(save('people', 'prima', person(ana.uid, { is_self: false, cpf_mask: '111' }), { cpf: '' }));
  await no(save('people', 'prima', person(ana.uid, { is_self: false }), { cpf: '111' }));
  await no(save('people', 'prima', person(ana.uid, { is_self: false, whatsapp: '119' }), { cpf: '11144477735' }));
  await no(save('children', 'otto', child(ana.uid, { photo: 'x' }), { cpf: '', rg: '' }));
  await no(save('children', 'otto', child(ana.uid), { cpf: '123', rg: '' }));
  await fb.deleteDoc(ana.d('people', 'primo')); await fb.deleteDoc(ana.d('people', 'prima')); await fb.deleteDoc(ana.d('children', 'nina'));
});

test('só o administrador dá saída sem QR Code, e a saída fica registrada', async () => {
  const leave = (u, more = {}, { log = true, state = true, id = `manual-${Math.random()}` } = {}) => {
    const b = fb.writeBatch(u.db);
    if (state) b.update(u.d('children', 'noa'), { inside_at: null, last_scan: id });
    if (log) b.set(u.d('pickups', id), { uid: ana.uid, kind: 'retirada', child_id: 'noa', child: 'Noa Lima', person_name: 'Ana Lima', relation: 'Mãe', at: fb.serverTimestamp(), by: u.uid, manual: true, ...more });
    return b.commit();
  };
  await fb.setDoc(ana.d('children', 'noa'), child(ana.uid, { name: 'Noa Lima' }));
  await no(leave(admin)); // ainda não entrou
  await post(`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents/children/noa?updateMask.fieldPaths=inside_at`, { fields: { inside_at: { timestampValue: new Date().toISOString() } } }, 'PATCH');
  await no(leave(staff));
  await no(leave(ana));
  await no(leave(admin, {}, { log: false }));
  await no(leave(admin, {}, { state: false }));
  await no(leave(admin, { by: staff.uid }));
  await no(leave(admin, { manual: false }));
  await no(leave(admin, { kind: 'entrada' }));
  await no(leave(admin, { child: 'Outra' }));
  const open = 'manual-aberta';
  await leave(admin, { person_name: 'Pessoa não informada', relation: '' }, { id: open });
  const fill = (u, more = {}) => fb.updateDoc(u.d('pickups', open), { person_name: 'Carla Dias', relation: 'Tia, Sem cadastro', edited_by: u.uid, edited_at: fb.serverTimestamp(), ...more });
  for (const u of [staff, ana, bia]) await no(fill(u));
  for (const more of [{ edited_by: staff.uid }, { edited_at: later(0) }, { person_name: 'Pessoa não informada' }, { person_name: '' }, { child: 'Outra' }, { by: staff.uid }, { at: fb.serverTimestamp() }]) await no(fill(admin, more));
  await fill(admin);
  await no(fill(admin, { person_name: 'Outro Nome' })); // só uma vez
  assert.equal((await fb.getDoc(ana.d('children', 'noa'))).data().inside_at, null);
  await no(leave(admin)); // já saiu
});

test('só o administrador dá entrada sem QR Code', async () => {
  const arrive = (u, more = {}) => {
    const id = `manual-${Math.random()}`;
    const b = fb.writeBatch(u.db);
    b.update(u.d('children', 'noa'), { inside_at: fb.serverTimestamp(), last_scan: id });
    b.set(u.d('pickups', id), { uid: ana.uid, kind: 'entrada', child_id: 'noa', child: 'Noa Lima', person_name: 'Ana Lima', relation: 'Mãe', at: fb.serverTimestamp(), by: u.uid, manual: true, ...more });
    return b.commit();
  };
  await no(arrive(staff));
  await no(arrive(ana));
  await no(arrive(admin, { kind: 'retirada' }));
  await arrive(admin);
  await no(arrive(admin)); // já está no Kids
});

test('tipos de professor: a chavinha desligada vale no banco', async () => {
  const all = { name: 'Professor 1', order: 0, report: true, people: true, qr: true, call: true, room: true };
  const type = (more) => fb.setDoc(admin.d('config', 'types'), { p1: { ...all, ...more } });
  const code = token('tipos');
  const call = () => {
    const b = fb.writeBatch(staff.db);
    const data = { uid: ana.uid, child: 'Noa Lima', reason: 'Está chorando', by: staff.uid, by_name: 'Prof', at: fb.serverTimestamp() };
    const log = `log-${Math.random()}`;
    b.set(staff.d('calls', 'noa'), { ...data, seen_at: null, log });
    b.set(staff.d('call_log', log), { ...data, child_id: 'noa', first: false });
    return b.commit();
  };
  await no(fb.setDoc(staff.d('config', 'types'), {}));
  await fb.setDoc(admin.d('staff', 'equipe@x.com'), { role: 'staff', name: 'Prof', type: 'p1' });
  await no(fb.setDoc(staff.d('staff', 'equipe@x.com'), { role: 'staff', name: 'Prof' })); // não troca o próprio tipo
  await fb.getDocs(staff.c('people')); // nenhum tipo salvo ainda: acesso completo
  await type({});
  await no(fb.getDoc(ana.d('config', 'types')));
  await fb.getDoc(staff.d('config', 'types'));
  for (const path of ['people', 'pickups', 'call_log']) await fb.getDocs(staff.c(path));
  await fb.updateDoc(staff.d('children', 'noa'), { room: null });
  await fb.setDoc(ana.d('passes', code), pass(ana.uid, { child_id: 'noa' }));
  await fb.getDoc(staff.d('passes', code));

  await type({ people: false });
  await no(fb.getDocs(staff.c('people')));
  await fb.getDoc(staff.d('people', ana.uid)); // quem chama ou lê o QR Code ainda vê o responsável
  await type({ people: false, qr: false, call: false });
  await no(fb.getDoc(staff.d('people', ana.uid)));
  await no(fb.getDoc(staff.d('passes', code)));
  await no(call());
  await type({ report: false });
  await no(fb.getDocs(staff.c('pickups')));
  await no(fb.getDocs(staff.c('call_log')));
  await fb.getDocs(staff.c('children'));
  await type({ room: false });
  await no(fb.updateDoc(staff.d('children', 'noa'), { room: 'azul' }));
  await fb.setDoc(admin.d('config', 'types'), { outro: all }); // tipo que não existe mais: sem acesso
  await no(fb.getDocs(staff.c('people')));
  await type({ report: false });
  await no(fb.getDoc(staff.d('staff', 'admin@x.com')));
  assert.equal((await fb.getDocs(admin.c('pickups'))).size > 0, true); // o administrador não depende de tipo
  await fb.setDoc(admin.d('staff', 'equipe@x.com'), { role: 'staff' });
});
test('contas: cada um registra só a própria, e só o administrador vê e adiciona pelo e-mail', async () => {
  const mail = 'ana@x.com';
  await fb.setDoc(admin.d('accounts', mail), { name: 'Ana Pré' }, { merge: true }); // adicionada antes de entrar
  await no(fb.setDoc(ana.d('accounts', mail), { uid: ana.uid, name: 'Outro' }));
  await no(fb.setDoc(ana.d('accounts', mail), { uid: bia.uid }, { merge: true }));
  await fb.setDoc(ana.d('accounts', mail), { uid: ana.uid }, { merge: true });
  assert.deepEqual((await fb.getDoc(admin.d('accounts', mail))).data(), { name: 'Ana Pré', uid: ana.uid });
  await no(fb.setDoc(bia.d('accounts', mail), { uid: bia.uid }, { merge: true }));
  await no(fb.setDoc(fake.d('accounts', 'falso@x.com'), { uid: fake.uid }));
  for (const u of [ana, bia, staff]) await no(fb.getDocs(u.c('accounts')));
  await no(fb.setDoc(staff.d('accounts', 'novo@x.com'), { name: 'Novo' }));
  await no(fb.setDoc(admin.d('accounts', mail), { uid: bia.uid }, { merge: true }));
  await no(fb.setDoc(admin.d('accounts', 'novo@x.com'), { name: 'Novo', role: 'admin' }));
  await fb.setDoc(admin.d('accounts', mail), { name: 'Ana' }, { merge: true });
  await fb.setDoc(bia.d('accounts', 'bia@x.com'), { uid: bia.uid }, { merge: true });
  assert.equal((await fb.getDocs(admin.c('accounts'))).size, 2);
  await no(fb.deleteDoc(bia.d('accounts', mail)));
  await fb.deleteDoc(bia.d('accounts', 'bia@x.com'));
  await no(fb.getDoc(ana.d('staff', 'equipe@x.com'))); // ter conta não dá acesso de equipe
  await no(fb.getDocs(ana.c('children')));
});

test('política de privacidade: cada um registra só o próprio aceite, com a hora do servidor, e ninguém muda', async () => {
  const id = (u, version = '2026-12-24') => `${u.uid}_${version}`;
  const accept = (u, more) => ({ uid: u.uid, version: '2026-12-24', at: fb.serverTimestamp(), ...more });
  await no(fb.setDoc(ana.d('consents', id(ana)), accept(ana, { at: later(-864e5) })));
  await no(fb.setDoc(ana.d('consents', id(ana, '2020-01-01')), accept(ana)));
  await no(fb.setDoc(ana.d('consents', id(ana)), accept(ana, { nome: 'x' })));
  await no(fb.setDoc(bia.d('consents', id(ana)), accept(ana)));
  await no(fb.setDoc(fake.d('consents', id(fake)), accept(fake)));
  await fb.setDoc(ana.d('consents', id(ana)), accept(ana));
  await no(fb.setDoc(ana.d('consents', id(ana)), accept(ana)));
  await no(fb.setDoc(admin.d('consents', id(ana)), accept(ana)));
  await no(fb.getDoc(bia.d('consents', id(ana))));
  await no(fb.getDocs(staff.c('consents')));
  assert.equal((await fb.getDocs(admin.c('consents'))).size, 1);
  assert.equal((await fb.getDocs(fb.query(ana.c('consents'), fb.where('uid', '==', ana.uid)))).size, 1);
  assert.equal((await fb.getDocs(fb.query(bia.c('consents'), fb.where('uid', '==', bia.uid)))).size, 0);
  await no(fb.deleteDoc(admin.d('consents', id(ana))));
  await fb.deleteDoc(ana.d('consents', id(ana)));
});
