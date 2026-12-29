// App com login e dados compartilhados no Firebase. Quem pode ver e mudar o quê está em firestore.rules.
import * as fb from './firebase.js';
import config from './config.js';
import { html } from './html.js';
import * as v from './views.js';
import * as n from './views-nuvem.js';
import * as bio from './biometria.js';
import { saveNotice, setupPush } from './avisos.js';
import { readTexts, setTexts, t } from './textos.js';
import { readLevels, readOptions, readRequired, required, setOptions } from './opcoes.js';
import { eventList, eventStart, eventOf, opens, presences, readEvent } from './cultos.js';
import { byFamily, setupFamilies, setupAlbum, setupRooms, setupSearch } from './buscar.js';
import { showCall } from './chamada.js';
import { scan } from './leitor.js';
import { Invalid, listen, onLeave, openSheet, photo, qrImage, render, unfold, root, setImages, tell } from './tela.js';
import { monthData, setupCalendar } from './calendario.js';
import { TYPES, byPeriod, filterOf, period } from './periodo.js';
import { sessions } from './relatorio.js';
import { ACCESS, accessOfRole, readAccess } from './acessos.js';
import { setupReport } from './grafico.js';
import { POLICY, VERSION, policyPage } from './politica.js';
import { everyone, setupPeople } from './pessoas.js';
import { openInside, openMoves, setupCall, setupComplete, setupTiles } from './salinhas.js';
import { readRoom, roomFor } from './salas.js';
import { cleanEmail, cleanText, properName, digits, maskCpf, parseWhatsapp, today, validBirth, validCpf } from './validate.js';

fb.setLogLevel('error');
const app = fb.initializeApp(config);
const auth = fb.getAuth(app);
const db = fb.getFirestore(app);
auth.languageCode = 'pt-BR';
if (config.emulator) {
  fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

const site = `${location.origin}${location.pathname}`;
const ref = (...path) => fb.doc(db, ...path);
// Todo nome de pessoa aparece padronizado, mesmo o que foi cadastrado antes. `raw` é o nome como está no banco: as regras comparam com ele.
const NAMED = ['accounts', 'people', 'children', 'staff', 'pickups', 'calls', 'call_log', 'photos'];
const tidy = (name, x) => {
  if (!NAMED.includes(name)) return x;
  const clean = { ...x, raw: x.name };
  for (const key of ['name', 'child', 'person_name', 'by_name']) if (x[key] && x[key] !== v.NOT_TOLD) clean[key] = properName(x[key]);
  return clean;
};
const get = async (...path) => { const s = await fb.getDoc(ref(...path)); return s.exists() ? tidy(path.at(-2), { id: s.id, ...s.data() }) : null; };
const savedTypes = async () => { const s = await fb.getDoc(ref('config', 'types')); return s.exists() ? s.data() : null; };
const list = async (name, ...where) => (await fb.getDocs(fb.query(fb.collection(db, name), ...where))).docs.map((d) => tidy(name, { id: d.id, ...d.data() }));
const mine = (name) => list(name, fb.where('uid', '==', auth.currentUser.uid));
const myEmail = () => auth.currentUser.email.toLowerCase();
const count = async (name, ...where) => (await fb.getCount(fb.query(fb.collection(db, name), ...where))).data().count;
const roomOf = (c, rooms) => { const r = c && roomFor(c.room, c.birth, rooms); return { room: r?.name, room_icon: r?.icon }; };
const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, '-').replace(/\//g, '_');
const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR');
const startOfDay = () => new Date(`${today()}T00:00:00-03:00`);
const endOfDay = () => new Date(`${today()}T23:59:59-03:00`);
const isImage = (s) => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s || '');
const ms = (t) => t?.toMillis() ?? null;
const presence = (c) => ({ inside_at: ms(c.inside_at), inside: v.isInside(ms(c.inside_at)) });
const withPhoto = (x) => ({ ...x, has_photo: isImage(x.photo) });

let brand = { church_name: 'Ministério infantil', version: 1 };
let me = null; // { self, role }
let photos = {};
let flash = null;
let turn = 0;

async function loadBrand() {
  const [church, logo, banner] = await Promise.all(['church', 'logo', 'banner'].map((k) => get('config', k)));
  brand = { ...brand, ...church, logo: isImage(logo?.data) && logo.data, banner: isImage(banner?.data) && banner.data };
  setTexts(brand.texts);
  setOptions(brand.options);
  saveNotice(t('push_titulo'), t('push_texto'));
}
v.setServices(() => eventList(brand.events));
const settings = () => ({ ...brand, has_logo: true, has_banner: Boolean(brand.banner) });
const image = (area, kind, key) => (area === 'marca' ? brand.logo || 'logo.png' : area === 'passe' ? qrImage(`${site}#/equipe/ler/${kind}`) : photos[key]);
function show(title, body, extra = {}) {
  const self = me?.self && withPhoto(me.self);
  if (self) photos[self.id] = self.photo;
  render({ settings: settings(), me: self, role: me?.role, alerts: me?.alerts, title, body, banner: brand.banner, image, ...extra });
}
const remember = (rows) => rows.map((x) => { photos[x.id] = x.photo; return withPhoto(x); });
const enter = (page, title, data = {}) => show(title, page({ bio: locked() && auth.currentUser.email, google: config.google, canSave: 'PasswordCredential' in window, ...data }), { login: true });
// Biometria: `ownBio` é o registro da conta que está neste aparelho; trancado, só aparece a tela de entrar.
const ownBio = () => auth.currentUser && bio.of(auth.currentUser.uid);
const locked = () => Boolean(ownBio()?.locked);
const problem = (title, text) => show(title, v.messagePage({ title, text }));

const MESSAGES = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/email-already-in-use': 'Este e-mail já tem conta. Volte e entre, ou troque a senha.',
  'auth/weak-password': 'Escolha uma senha mais forte.',
  'auth/password-does-not-meet-requirements': 'Escolha uma senha mais forte.',
  'auth/user-disabled': 'Esta conta foi bloqueada. Fale com a equipe da igreja.',
  'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Abra este site no Chrome ou no Safari.',
  'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de terminar.',
  'auth/cancelled-popup-request': 'A janela do Google foi fechada antes de terminar.',
  'auth/network-request-failed': 'Sem conexão. Confira a internet e tente de novo.',
  unavailable: 'Sem conexão. Confira a internet e tente de novo.',
  unknown: 'Sem conexão. Confira a internet e tente de novo.',
  'permission-denied': 'Você não tem permissão para fazer isso.',
  'resource-exhausted': 'O app atingiu o limite gratuito de hoje. Tente amanhã ou fale com a equipe.',
};
const explain = (e) => {
  if (e instanceof Invalid) return e.message;
  if (!MESSAGES[e.code]) console.error(e.code || e);
  return MESSAGES[e.code] || 'Algo deu errado. Tente de novo.';
};

// A equipe entra de novo a cada dia; quem ligou a biometria, também, com um toque. O dia guardado é o do relógio deste aparelho, para um relógio errado não prender ninguém fora.
const LOGIN_DAY = 'kids-dia-do-login';
const expired = () => Boolean(me?.role || ownBio()) && localStorage.getItem(LOGIN_DAY) !== today();
// Só encerra o login: os avisos da família continuam chegando neste aparelho.
async function endDay() {
  if (ownBio()) { lockApp('Começou um novo dia. Confirme que é você.'); return; }
  flash = 'Começou um novo dia. Entre de novo para continuar.';
  await fb.signOut(auth);
}
function forgetMe() {
  me = null; v.setAccess(() => true); kidsInside = false;
  parents.clear();
  document.querySelectorAll('dialog').forEach((box) => { box.close(); box.remove(); });
}
function lockApp(notice) {
  bio.lock();
  forgetMe();
  flash = notice;
  open();
}
// Entrou com a senha ou o Google. Outra conta neste aparelho: a biometria da anterior deixa de valer.
function settleBio() { if (ownBio()) bio.unlock(); else bio.off(); }
// A mesma conta que estava trancada: o Firebase não avisa que ela entrou de novo.
const settle = (before) => { settleBio(); return before === auth.currentUser.uid; };
const BIO_NO = ['NotAllowedError', 'AbortError', 'InvalidStateError', 'NotSupportedError', 'SecurityError', 'ConstraintError', 'NotReadableError', 'UnknownError'];
async function turnOnBio() {
  try { await bio.enable(auth.currentUser); } catch (e) {
    if (BIO_NO.includes(e.name)) throw new Invalid('A biometria não foi ativada. Confira se a digital ou o rosto está cadastrado no celular e tente de novo.');
    throw e;
  }
  localStorage.setItem(LOGIN_DAY, today());
}
async function useBio(b) {
  if (b === 'entrar') {
    if (!ownBio()) { open(); return; }
    try { await bio.confirm(auth.currentUser.uid); } catch (e) {
      if (!BIO_NO.includes(e.name)) console.error(e);
      enter(n.enterPage, 'Entrar', { message: 'A biometria não foi confirmada. Tente de novo ou entre de outro jeito.' });
      return;
    }
    localStorage.setItem(LOGIN_DAY, today());
    bio.unlock();
    open();
  } else if (b === 'sair') { bio.off(); await push.stop().catch(() => {}); await fb.signOut(auth); }
  else if (b === 'ligar') { await turnOnBio(); go('/meus-dados', 'Biometria ligada neste celular.'); }
  else if (b === 'desligar') { bio.off(); bio.dontAsk(auth.currentUser.uid); go('/meus-dados', 'Biometria desligada neste celular.'); }
}
// Convite, uma única vez por conta em cada aparelho, só nas telas de início.
function inviteBio(path) {
  const { uid } = auth.currentUser || {};
  if (!['/', '/entrar', '/criar', '/senha', '/equipe'].includes(path) || !me?.self || !me.accepted || !isImage(me.self.photo) || !bio.available() || ownBio() || bio.asked(uid) || document.querySelector('dialog')) return;
  openSheet(async () => n.bioInvite(), { image, go, explain, label: t('bio_convite') }).then(({ box }) => {
    box.addEventListener('close', () => { if (auth.currentUser?.uid === uid && me) bio.dontAsk(uid); });
    box.querySelector('[data-depois]').addEventListener('click', () => { bio.dontAsk(uid); box.close(); });
    box.querySelector('[data-ativar]').addEventListener('click', async (e) => {
      const button = e.currentTarget;
      button.disabled = true;
      try { await turnOnBio(); box.close(); go(path, 'Biometria ligada neste celular.'); } catch (error) {
        button.disabled = false;
        box.querySelector('.msg')?.remove();
        button.insertAdjacentHTML('beforebegin', String(html`<p class="msg err" role="alert">${explain(error)}</p>`));
      }
    });
  });
}
// Um acesso é cada vez que alguém da equipe volta a usar o app depois de 30 minutos ou mais parado.
function noteAccess() {
  if (!me?.role || !auth.currentUser?.emailVerified) return;
  const [uid, last] = (localStorage.getItem('kids-uso') || '').split(' ');
  localStorage.setItem('kids-uso', `${auth.currentUser.uid} ${Date.now()}`);
  if (uid === auth.currentUser.uid && Date.now() - last < 18e5) return;
  fb.setDoc(ref('staff', myEmail(), 'accesses', newId()), { at: fb.serverTimestamp() }).catch(() => {});
}
async function accessOf(email) {
  const path = `staff/${email}/accesses`;
  const [total, month, last] = await Promise.all([count(path), count(path, fb.where('at', '>=', fb.Timestamp.fromMillis(period('mes', Date.now()).start))), list(path, fb.orderBy('at', 'desc'), fb.limit(1))]);
  return { total, month, last: ms(last[0]?.at) };
}
// O e-mail de cada conta, para o administrador poder liberar a pessoa. Uma vez por aparelho basta. Se foi adicionada antes só pelo e-mail, é aqui que os dois viram um.
function noteAccount() {
  const { uid } = auth.currentUser;
  if (localStorage.getItem('kids-conta') === uid) return;
  fb.setDoc(ref('accounts', myEmail()), { uid }, { merge: true }).then(() => localStorage.setItem('kids-conta', uid)).catch(() => {});
}
// Liga ou desliga o acesso de professor. A conta, os filhos e o histórico não mudam.
async function setTeacher(email, name, on) {
  if (email === myEmail() || (await get('staff', email))?.role === 'admin') throw new Invalid('O acesso de administrador só muda na edição da pessoa, na aba Equipe.');
  const batch = fb.writeBatch(db);
  if (on) batch.set(ref('staff', email), await teacher(name));
  else { batch.delete(ref('staff', email)); batch.set(ref('accounts', email), { name }, { merge: true }); }
  await batch.commit();
}
const teacher = async (name) => ({ role: 'staff', name, ...((await savedTypes())?.professor && { type: 'professor' }) });
// O próprio navegador pergunta e guarda a senha. O app não fica com ela.
function savePassword(id, password) {
  try { navigator.credentials.store(new PasswordCredential({ id, password })).catch(() => {}); } catch { /* o navegador não guarda senhas */ }
}

// ---- Telas ----
const editable = (p, secret) => p && withPhoto({ ...p, ...secret, id: p.id, cpf: v.fields.cpf(secret?.cpf || ''), ...(p.whatsapp && { whatsapp: v.fields.whatsapp(p.whatsapp) }) });
const personForm = (p, key, message, notice) => show('Responsável', v.personPage({ person: p, self: key === 'eu', id: key === 'novo' || !p?.id ? undefined : key, message, notice, bio: bio.available() && (ownBio() ? 'ligada' : 'desligada'), accept: key === 'eu' && !me.self && !me.accepted, action: key === 'eu' ? '/meus-dados' : `/responsaveis/${key}` }));
const childForm = (c, key, message) => show('Criança', v.childPage({ child: c, id: key === 'novo' ? undefined : key, message, action: `/filhos/${key}` }));

// Lê de novo os cultos: o administrador pode ter criado um depois que este celular abriu o app.
async function freshEvents() {
  brand.events = (await get('config', 'church'))?.events;
  return eventList(brand.events);
}
async function passInfo(token, history) {
  const pass = /^[\w-]{20,}$/.test(token || '') && await get('passes', token);
  if (!pass) return null;
  const [c, p, rooms] = await Promise.all([get('children', pass.child_id), get('people', pass.person_id), list('rooms')]);
  if (!c || !p) return null;
  photos[c.id] = c.photo; photos[p.id] = p.photo;
  const old = async (x) => {
    const found = [];
    for (let next = x.photo_log; pass.kind === 'retirada' && next && found.length < 3; next = found.at(-1).prev) {
      const h = await get('photos', next);
      if (!h) break;
      photos[h.id] = h.photo;
      found.push({ id: h.id, at: ms(h.at), prev: h.prev });
    }
    return found;
  };
  const [child_old, person_old] = history ? await Promise.all([old(c), old(p)]) : [];
  return { ...pass, child_old, person_old, used_at: ms(pass.used_at), ...presence(c), child: c.name, child_raw: c.raw, birth: c.birth, food: c.food, ...roomOf(c, rooms), child_photo: isImage(c.photo), has_photo: isImage(c.photo),
    person_photo: isImage(p.photo), person: p.name, person_raw: p.raw, relation: p.relation, cpf_mask: p.cpf_mask, can_pickup: p.can_pickup, in_time: pass.expires_at.toMillis() > Date.now() };
}
const pickupsToday = async () => (me.can('report') ? await list('pickups', fb.where('at', '>=', startOfDay())) : []).map((k) => ({ ...k, at: k.at.toMillis() })).sort((a, b) => b.at - a.at);

// ---- Acompanhamento ao vivo ----
// O plano grátis conta cada documento lido: por isso as telas perguntam só pelo que mudou, e só quando estão visíveis.
const halfDay = () => fb.Timestamp.fromMillis(Date.now() - 12 * 3600e3);
const callTimes = (k) => ({ ...k, at: ms(k.at), seen_at: ms(k.seen_at) });
const openCalls = () => list('calls', fb.where('at', '>', halfDay()));
function repeat(seconds, job) {
  const mark = turn;
  const again = async () => {
    if (mark !== turn) return;
    let done = false;
    if (!document.hidden) try { done = await job(() => mark === turn); } catch { /* sem internet: tenta na próxima */ }
    if (!done) setTimeout(again, seconds * 1000);
  };
  setTimeout(again, seconds * 1000);
}
const parents = new Map(); // uid da família: nomes para a busca
const searchBy = (family) => async (ids) => {
  if (!me.can('people')) return new Map();
  const uids = new Map(ids.map((id) => [id, family(id)]));
  await Promise.all([...new Set(uids.values())].filter((uid) => uid && !parents.has(uid)).map(async (uid) => {
    const people = await list('people', fb.where('uid', '==', uid));
    parents.set(uid, people.sort((a, b) => b.is_self - a.is_self || byName(a, b)).map((p) => `${p.name} (${p.relation.toLowerCase()})`).join(', '));
  }));
  return new Map([...uids].map(([id, uid]) => [id, parents.get(uid) || '']));
};
// Presenças e chamados de cada criança. O banco só conta, sem baixar os registros.
async function statsOf(id) {
  if (!me.can('report')) return { calls: 0 };
  const child = fb.where('child_id', '==', id);
  const calls = await count('call_log', child);
  if (!calls) return { calls };
  const [first, visits] = await Promise.all([count('call_log', child, fb.where('first', '==', true)), count('pickups', child, fb.where('kind', '==', 'entrada'))]);
  return { calls, first, visits };
}
const allStats = async (ids) => new Map(await Promise.all(ids.map(async (id) => [id, await statsOf(id)])));
const times = (k) => ({ ...k, at: ms(k.at), ...(k.edited_at && { edited_at: ms(k.edited_at) }) });
const nameOf = async (uid) => (await get('people', uid).catch(() => null))?.name; // nem todo tipo de professor lê os cadastros
// Sala, professor de cada leitura, chamados e responsáveis: só são buscados quando alguém abre o culto do dia.
async function loadMoves(day) {
  const moves = [...day.pickups.values()];
  const missing = (key, map) => [...new Set(moves.map((k) => k[key]))].filter((id) => !map.has(id));
  await Promise.all([
    list('call_log', fb.where('at', '>=', startOfDay())).then((log) => { day.log = log.map(times); }),
    ...missing('child_id', day.kids).map(async (id) => day.kids.set(id, day.inside.get(id) || await get('children', id))),
    ...[...new Set([...missing('by', day.staff), ...missing('edited_by', day.staff)])].filter(Boolean).map(async (id) => day.staff.set(id, await nameOf(id))),
  ]);
  await loadParents(day);
  day.loaded = true;
}
const familyOf = (day) => (id) => (day.inside.get(id) || [...day.pickups.values()].find((k) => k.child_id === id))?.uid;
const loadParents = (day) => searchBy(familyOf(day))([...new Set([...day.inside.keys(), ...[...day.pickups.values()].map((k) => k.child_id)])]);
function drawDay(day) {
  const box = root.querySelector('#agora');
  if (!box) return;
  const data = dayData(day);
  const draw = (target, content) => {
    const draft = document.createElement('template');
    draft.innerHTML = String(content);
    setImages(draft.content, image);
    target.replaceChildren(draft.content);
  };
  for (const { id, count: line, body } of v.todayCards(data)) {
    const card = root.querySelector(`[data-culto="${CSS.escape(id)}"]`);
    if (!card) continue;
    draw(card.querySelector('[data-conta]'), line);
    draw(card.lastElementChild, body);
  }
  draw(box, v.daySection(data));
  day.search();
  day.popup?.refresh();
}
const openRooms = new Set(); // salas abertas na gestão: continuam abertas quando a tela se atualiza e recolhem ao sair dela
onLeave(() => openRooms.clear());
function dayData(day) {
  const { log, pickups, inside, rooms, calls, stats, loaded, kids: known, staff } = day;
  const kids = remember([...inside.values()].filter((c) => presence(c).inside)).sort(byName);
  return { openRooms, admin: me?.role === 'admin', events: eventList(brand.events), rooms, parent: (id) => (parents.get(familyOf(day)(id)) || '').split(', ')[0], detail: loaded && { log, kid: (id) => known.get(id) && remember([known.get(id)])[0], room: (id) => roomOf(known.get(id), rooms).room, staff: (id) => staff.get(id) || 'equipe' }, pickups: [...pickups.values()].map(times).sort((a, b) => b.at - a.at),
    inside: kids.map((c) => { const call = calls.find((k) => k.id === c.id && ms(k.at) >= ms(c.inside_at)); return { ...c, ...presence(c), ...roomOf(c, rooms), call: call && callTimes(call), stats: stats.get(c.id) }; }) };
}
// Os cultos entre dois horários, com as salas, as crianças e os chamados.
async function sessionsIn(start, end, coming) {
  const range = [fb.where('at', '>=', fb.Timestamp.fromMillis(start)), fb.where('at', '<', fb.Timestamp.fromMillis(end))];
  const [events, moves, calls, rooms] = await Promise.all([freshEvents(), list('pickups', ...range), list('call_log', ...range), list('rooms')]);
  const kids = new Map(await Promise.all([...new Set([...moves, ...calls].map((k) => k.child_id))].map(async (key) => [key, await get('children', key)])));
  rooms.sort(byName);
  return { rooms, kids, pickups: moves.map(times), list: sessions({ moves: moves.map(times), calls: calls.map(times), events, rooms, room: (key) => roomOf(kids.get(key), rooms).room, start, end, coming }) };
}
const GONE = ['Cadastro não encontrado', 'A família pode ter excluído o cadastro desta criança.'];
// Tudo de uma criança: presenças e chamados, do mais novo para o mais antigo. Vale para o histórico e para a ficha.
async function kidHistory(id) {
  const child = fb.where('child_id', '==', id);
  const [c, moves, calls, rooms] = await Promise.all([get('children', id), list('pickups', child), list('call_log', child), list('rooms')]);
  if (!c) return null;
  const newest = (list) => list.map(times).sort((a, b) => b.at - a.at);
  const stats = { calls: calls.length, first: calls.filter((k) => k.first).length, visits: moves.filter((k) => k.kind === 'entrada').length };
  return { uid: c.uid, child: { ...remember([c])[0], ...presence(c), ...roomOf(c, rooms), stats }, moves: newest(moves), called: newest(calls) };
}
const openKid = (id) => openSheet(async () => {
  const found = await kidHistory(id);
  if (!found) return html`<h2>${GONE[0]}</h2><p>${GONE[1]}</p>`;
  const people = me.can('people') ? await list('people', fb.where('uid', '==', found.uid)) : [];
  const parents = people.sort((a, b) => b.is_self - a.is_self || byName(a, b)).map((p) => `${p.name} (${p.relation.toLowerCase()})`).join(', ');
  return v.kidCard({ ...found, parents, events: eventList(brand.events) });
}, { image, go, explain });
const openPhotos = (kind, id) => openSheet(async () => {
  const [row, old] = await Promise.all([get(kind === 'crianca' ? 'children' : 'people', id), list('photos', fb.where('owner_id', '==', id))]);
  if (!row) return html`<h2>Foto não encontrada</h2><p>O cadastro pode ter sido removido pela família.</p>`;
  return v.photoCard({ kind, row: remember([row])[0], old: remember(old).map(times).sort((a, b) => b.at - a.at) });
}, { image, go, explain });
// Um culto da lista do Resumo só é buscado quando alguém toca nele.
async function openEvent(box) {
  const id = box.dataset.culto;
  const body = box.lastElementChild;
  const start = Date.parse(`${eventList(brand.events).find((e) => e.id === id).day}T00:00:00-03:00`);
  try {
    const { rooms, list: found } = await sessionsIn(start, start + 864e5, true);
    body.innerHTML = String(v.sessionBody({ session: found.find((s) => s.key === id), rooms, id, admin: me.role === 'admin' }));
    unfold(body);
  } catch (e) { body.replaceChildren(explain(e)); }
}
const pickersOf = async (uid) => (await list('people', fb.where('uid', '==', uid))).filter((p) => p.can_pickup).sort(byName);
const popInside = (day, part) => openInside({
  data: () => v.dayPart(dayData(day), part),
  people: (id) => pickersOf(day.inside.get(id).uid),
  async leave(id, f) {
    const { name } = day.inside.get(id);
    const log = await manualMove('retirada', id, f);
    day.inside.delete(id);
    const move = log && await get('pickups', log);
    if (move) day.pickups.set(log, move);
    if (day.loaded) await loadMoves(day);
    drawDay(day);
    return log ? `Saída de ${name} registrada.` : `A saída de ${name} já tinha sido feita.`;
  },
  sheet: { image, go, explain },
});
const setupDay = () => root.querySelector('#dia').addEventListener('change', (e) => { if (e.target.value) go(e.target.value === today() ? '/equipe' : `/equipe/dia/${e.target.value}`); });
function watchDay(day) {
  repeat(10, async (current) => {
    const last = [...day.pickups.values()].reduce((a, k) => (k.at.toMillis() > a.toMillis() ? k.at : a), fb.Timestamp.fromDate(startOfDay()));
    const [found, calls] = await Promise.all([list('pickups', fb.where('at', '>=', last)), openCalls()]);
    const news = found.filter((k) => !day.pickups.has(k.id));
    const kids = await Promise.all([...new Set(news.map((k) => k.child_id))].map(async (id) => [id, await get('children', id)]));
    if (!current()) return;
    const state = (list) => list.map((k) => `${k.id} ${ms(k.at)} ${ms(k.seen_at)}`).sort().join();
    if (!news.length && state(calls) === state(day.calls)) return;
    news.forEach((k) => day.pickups.set(k.id, k));
    kids.forEach(([id, c]) => (c && presence(c).inside ? day.inside.set(id, c) : day.inside.delete(id)));
    (await allStats([...new Set([...kids.map(([id]) => id), ...calls.map((k) => k.id)])])).forEach((s, id) => day.stats.set(id, s));
    if (!current()) return;
    day.calls = calls;
    if (day.loaded) await loadMoves(day);
    if (current()) drawDay(day);
  });
}
// Para quem não vê o movimento: as crianças de cada sala, conferidas a cada minuto para gastar poucas leituras.
function watchRooms(day) {
  repeat(60, async (current) => {
    const [inside, calls] = await Promise.all([list('children', fb.where('inside_at', '>', halfDay())), openCalls()]);
    if (!current()) return;
    day.inside = new Map(inside.map((c) => [c.id, c]));
    day.calls = calls;
    drawDay(day);
  });
}
const watchCall = (id) => repeat(5, async (current) => {
  const call = await get('calls', id);
  if (!call?.seen_at || !current()) return false;
  root.querySelector('#visto').textContent = v.callState(callTimes(call));
  return true;
});
// O que a tela e a janela de chamar mostram, ou por que não dá para chamar agora.
async function callInfo(id) {
  const [c, call, rooms, stats] = await Promise.all([get('children', id), get('calls', id), list('rooms'), statsOf(id)]);
  const p = c && await get('people', c.uid);
  if (!p || !presence(c).inside) return { gone: ['Esta criança não está no Kids', 'Só dá para chamar o responsável entre a entrada e a retirada.'] };
  const closed = v.noCallEvent(await freshEvents(), ms(c.inside_at));
  if (closed) return { closed: { problem: closed, admin: me.role === 'admin', back: `chamar~${id}` } };
  const now = call && call.at.toMillis() >= ms(c.inside_at) && callTimes(call);
  return { data: { admin: me.role === 'admin', church: brand.church_name, child: { ...remember([c])[0], stats, ...roomOf(c, rooms) }, person: remember([p])[0], call: now, sent: sent.child === id && sent.count } };
}
// Grava o chamado e avisa os celulares da família. Devolve false se a criança já saiu ou não há culto.
async function sendCall(id, f) {
  const child = await get('children', id);
  if (!child || !presence(child).inside || v.noCallEvent(await freshEvents(), ms(child.inside_at))) return false;
  const detail = cleanText(f.detail, 200);
  const before = await get('calls', id);
  const log = newId();
  const call = { uid: child.uid, child: child.raw, reason: detail ? `${f.reason}. ${detail}` : f.reason, by: auth.currentUser.uid, by_name: me.self?.name || 'Equipe', at: fb.serverTimestamp() };
  const batch = fb.writeBatch(db);
  batch.set(ref('calls', id), { ...call, seen_at: null, log });
  batch.set(ref('call_log', log), { ...call, child_id: id, first: !before || ms(before.at) < ms(child.inside_at) });
  await batch.commit();
  sent = { child: id, count: await auth.currentUser.getIdToken().then((token) => push.send(id, token)).catch(() => null) };
  return true;
}
let shownDay; // o dia que está na Gestão Kids: depois de chamar, o megafone muda de cor na hora
async function refreshCalls() {
  const day = shownDay;
  if (!day) return;
  day.calls = await openCalls();
  if (day.loaded) await loadMoves(day);
  drawDay(day);
}
// Lado da família: enquanto houver filho no Kids, pergunta se a equipe chamou.
let kidsInside = false;
async function checkCalls() {
  if (document.hidden || !kidsInside || !me?.self) return;
  try {
    const call = (await mine('calls')).find((k) => !k.seen_at && v.isInside(ms(k.at)));
    if (!call || document.querySelector('dialog.call')) return;
    const { photo: face } = await get('children', call.id).catch(() => null) || {};
    showCall({ ...callTimes(call), photo: isImage(face) && face }, async () => {
      await fb.updateDoc(ref('calls', call.id), { seen_at: fb.serverTimestamp() });
      push.quiet();
    });
  } catch { /* sem internet: tenta na próxima */ }
}
setInterval(checkCalls, 20000);
const push = setupPush(config.aviso, {
  save: (id, endpoint) => fb.setDoc(ref('devices', id), { uid: auth.currentUser.uid, endpoint, at: fb.serverTimestamp() }),
  remove: (id) => fb.deleteDoc(ref('devices', id)),
  called: () => { kidsInside = true; checkCalls(); },
});
// O sininho do topo é para quem tem filhos aqui: famílias e, da equipe, só quem cadastrou criança.
async function checkBell() { me.alerts = !me.role || me.parent ? await push.state() : null; }
let sent = {}; // último chamado feito neste aparelho: criança e quantos celulares receberam

const pages = {
  async home(notice) {
    const [children, people, rooms] = await Promise.all([mine('children'), mine('people'), list('rooms')]);
    if (me.parent !== children.length > 0) { me.parent = children.length > 0; await checkBell(); }
    kidsInside = children.some((c) => presence(c).inside);
    if (kidsInside) checkCalls();
    return () => show('Início', v.homePage({ user: { self: me.self }, notice, push: me.alerts, isStaff: Boolean(me.role),
      children: remember(children).sort(byName).map((c) => ({ ...c, ...presence(c), ...roomOf(c, rooms) })),
      people: remember(people).sort((a, b) => b.is_self - a.is_self || byName(a, b)) }));
  },
  async mydata(message, notice) { const secret = await get('people', me.self.id, 'private', 'dados'); return () => personForm(editable(me.self, secret), 'eu', message, notice); },
  async person(key, who) {
    if (key === 'novo') return () => personForm(who === 'mae' ? { relation: 'Mãe' } : undefined, key);
    const [p, secret] = await Promise.all([get('people', key), get('people', key, 'private', 'dados')]);
    return () => personForm(editable(p, secret), key);
  },
  async child(key) {
    if (key === 'novo') return () => childForm(undefined, key);
    const [c, secret] = await Promise.all([get('children', key), get('children', key, 'private', 'dados')]);
    return () => childForm(editable(c, secret), key);
  },
  async pass(token) {
    const p = await passInfo(token);
    if (!p) return () => problem('QR Code não encontrado', 'Volte ao início e gere outro.');
    return () => {
      const active = p.in_time && !p.used_at && p.can_pickup;
      show(p.kind === 'entrada' ? 'Entrada' : 'Retirada', v.passPage({ pass: { ...p, active } }));
      if (active) watchPass(token);
      else if (p.kind === 'entrada' && p.inside) kidsInside = true;
      root.querySelector('#enviar')?.addEventListener('click', (e) => share(root.querySelector('.qr').src, e.target.dataset.text));
    };
  },
  async staff(notice) {
    const [pickups, inside, rooms, calls] = await Promise.all([me.can('report') ? list('pickups', fb.where('at', '>=', startOfDay())) : [], list('children', fb.where('inside_at', '>', halfDay())), list('rooms'), openCalls(), freshEvents()]);
    const day = { pickups: new Map(pickups.map((k) => [k.id, k])), inside: new Map(inside.map((c) => [c.id, c])), rooms: rooms.sort(byName), calls, stats: await allStats(inside.map((c) => c.id)), kids: new Map(), staff: new Map() };
    await loadParents(day);
    return () => {
      shownDay = day;
      show('Gestão Kids', v.dayPage({ admin: me.role === 'admin', notice, ...dayData(day) }));
      const loadDay = (box) => loadMoves(day).then(() => drawDay(day)).catch((error) => { box.querySelector('[role=status]')?.replaceChildren(explain(error)); });
      root.querySelector('main').addEventListener('toggle', (e) => {
        const { sala, culto } = e.target.dataset;
        if (culto && e.target.open) { if (!e.target.matches('.is-today')) openEvent(e.target); else if (!day.loaded) loadDay(e.target); return; }
        if (sala === undefined) return;
        if (!e.target.dataset.busca) openRooms[e.target.open ? 'add' : 'delete'](sala);
        if (e.target.open && !day.loaded && me.can('report')) loadDay(e.target);
      }, true);
      setupTiles(root, async (tile, part) => {
        if (tile === 'salinhas') day.popup = await popInside(day, part);
        else await openMoves(tile, async () => { if (!day.loaded) await loadMoves(day); const { detail, ...now } = v.dayPart(dayData(day), part); return { ...now, ...detail }; }, { image, go, explain });
      });
      if (me.can('report')) setupDay();
      day.search = setupSearch(root, searchBy(familyOf(day)));
      root.querySelector('#busca').addEventListener('input', day.search);
      (me.can('report') ? watchDay : watchRooms)(day);
    };
  },
  async day(date) {
    const start = Date.parse(`${date}T00:00:00-03:00`);
    if (!/^20\d\d-\d\d-\d\d$/.test(date || '') || Number.isNaN(start)) return () => problem('Dia não encontrado', 'Confira a data escolhida.');
    const { rooms, kids, pickups, list: found } = await sessionsIn(start, start + 864e5, true);
    return () => { show('Resumo do dia', v.pastPage({ admin: me.role === 'admin', day: date, list: found, rooms, pickups }));
      setupDay();
      setupTiles(root, (tile) => openMoves(tile, async () => {
        const names = new Map(await Promise.all([...new Set(pickups.map((k) => k.by))].map(async (uid) => [uid, await nameOf(uid)])));
        return { admin: me.role === 'admin', rooms, pickups, kid: (id) => kids.get(id) && remember([kids.get(id)])[0], room: (id) => roomOf(kids.get(id), rooms).room, staff: (uid) => names.get(uid) || 'equipe' };
      }, { image, go, explain }));
    };
  },
  camera() {
    return () => {
      show('Ler QR Code', v.cameraPage({ admin: me.role === 'admin' }));
      const start = () => scan((token) => go(`/equipe/ler/${token}`));
      root.querySelector('#abrir').addEventListener('click', start);
      start();
    };
  },
  async call(id) {
    const { gone, closed, data } = await callInfo(id);
    if (gone) return () => problem(...gone);
    if (closed) return () => show('Chamar responsável', v.noEventPage({ ...closed, title: 'Chamar responsável', up: '/equipe' }));
    return () => {
      show('Chamar responsável', v.callPage(data));
      if (data.call && !data.call.seen_at) watchCall(id);
    };
  },
  async manual(kind, id) {
    const [c, rooms] = await Promise.all([get('children', id), list('rooms')]);
    const entry = kind === 'entrada';
    if (!c || presence(c).inside === entry) return () => (entry && c ? problem('Esta criança já está no Kids', 'A entrada dela já foi feita.') : problem('Esta criança não está no Kids', 'A saída dela já foi feita.'));
    const closed = entry && v.noEvent(await freshEvents());
    if (closed) return () => show('Dar entrada', v.noEventPage({ problem: closed, admin: true, title: 'Dar entrada', up: '/equipe/criancas', back: `entrada~${id}` }));
    const people = await pickersOf(c.uid);
    return () => show(entry ? 'Dar entrada' : 'Dar saída', v.manualPage({ kind, child: { ...remember([c])[0], ...presence(c), ...roomOf(c, rooms) }, people }));
  },
  async report(type, back) {
    const filter = filterOf(type, back);
    const { list: found, rooms } = await sessionsIn(filter.start, filter.end);
    return () => { show('Relatório', v.reportPage({ admin: me.role === 'admin', filter, rooms, list: found })); setupReport(root); };
  },
  // Quem chamou, quem foi chamado, quando e a resposta. A resposta fica só no último chamado de cada criança (coleção calls).
  async calls(type, back, notice) {
    const filter = filterOf(type, back);
    const range = [fb.where('at', '>=', fb.Timestamp.fromMillis(filter.start)), fb.where('at', '<', fb.Timestamp.fromMillis(filter.end))];
    const [events, log] = await Promise.all([freshEvents(), list('call_log', ...range)]);
    // Sem nenhum chamado, não gasta leituras com o resto.
    const [moves, last, rooms] = log.length ? await Promise.all([list('pickups', ...range), list('calls', ...range), list('rooms')]) : [[], [], []];
    const all = async (ids, load) => new Map(await Promise.all([...new Set(ids)].map(async (id) => [id, await load(id)])));
    const [kids, families] = await Promise.all([all(log.map((k) => k.child_id), (id) => get('children', id)), all(log.map((k) => k.uid), (uid) => get('people', uid))]);
    const answers = new Map(last.map((k) => [k.log, ms(k.seen_at)]));
    const parent = (x) => x && `${x.name} (${x.relation.toLowerCase()})`;
    const called = log.map(times).map((k) => ({ ...k, room: roomOf(kids.get(k.child_id), rooms).room || null, parent: parent(families.get(k.uid)), last: answers.has(k.id), seen_at: answers.get(k.id) }));
    return () => show('Chamados', v.callsPage({ filter, called, moves: moves.map(times), events, rooms: rooms.sort(byName), notice }));
  },
  async event(id, edit, notice) {
    if (id === 'novo') return () => show('Novo culto', v.eventForm(v.newEvent(edit)));
    const events = eventList(brand.events);
    const event = events.find((e) => e.id === id);
    if (!event) return () => problem('Culto não encontrado', 'Ele pode ter sido removido.');
    if (edit) return () => show('Editar culto', v.eventForm({ event }));
    const range = (hours) => [fb.where('at', '>=', fb.Timestamp.fromMillis(opens(event))), fb.where('at', '<', fb.Timestamp.fromMillis(eventStart(event) + hours * 3600e3))];
    const [moves, log, rooms] = await Promise.all([list('pickups', ...range(14)), list('call_log', ...range(14)), list('rooms')]);
    const kids = new Map(await Promise.all([...new Set(moves.map((k) => k.child_id))].map(async (key) => [key, await get('children', key)])));
    const called = log.filter((k) => eventOf(ms(k.at), events)?.id === id).length;
    return () => show(event.name, v.eventPage({ admin: me.role === 'admin', notice, event, events, moves: moves.map(times), rooms: rooms.sort(byName), room: (key) => roomOf(kids.get(key), rooms).room, calls: called }));
  },
  async calendar(back, notice) {
    const offset = Math.min(v.AHEAD, Math.trunc(Number(back)) || 0);
    const p = period('mes', Date.now(), offset);
    const moves = await list('pickups', fb.where('at', '>=', fb.Timestamp.fromMillis(p.start)), fb.where('at', '<', fb.Timestamp.fromMillis(p.end)));
    const data = monthData(p.start, presences(moves.map(times)), eventList(brand.events));
    return () => { show('Calendário', v.calendarPage({ admin: me.role === 'admin', notice, offset, label: p.label, data })); setupCalendar(root); };
  },
  async history(id, type, notice) {
    const kind = TYPES[type] ? type : 'mes';
    const found = await kidHistory(id);
    if (!found) return () => problem(...GONE);
    const { child, moves: all, called } = found;
    const entries = all.filter((k) => k.kind === 'entrada');
    const names = new Map(await Promise.all([...new Set(all.slice(0, 30).flatMap((k) => [k.by, k.edited_by]).filter(Boolean))].map(async (uid) => [uid, await nameOf(uid)])));
    return () => show('Histórico', v.historyPage({ admin: me.role === 'admin', type: kind, child, rows: byPeriod(kind, entries, called), called, notice, moves: all, staff: (uid) => names.get(uid) || 'equipe' }));
  },
  async room(id) {
    if (id === 'nova') return () => show('Nova sala', v.roomPage({}));
    const room = await get('rooms', id);
    return () => (room ? show('Editar sala', v.roomPage({ room })) : problem('Sala não encontrada', 'Ela pode ter sido removida.'));
  },
  async scan(token) {
    const [p, pickups, events] = await Promise.all([passInfo(token, true), pickupsToday(), freshEvents()]);
    if (p) p.stats = await statsOf(p.child_id);
    const last = p && pickups.find((k) => k.child_id === p.child_id && k.kind !== 'entrada');
    return () => show('Conferir', v.resultPage({ pass: p, problem: v.scanProblem(p, events, last), admin: me.role === 'admin' }), { bare: true });
  },
  async rooms(notice) {
    const [children, rooms] = await Promise.all([list('children'), list('rooms')]);
    return () => show('Salas', v.roomsPage({ notice, children: children.map((c) => roomOf(c, rooms)), rooms: rooms.sort(byName) }));
  },
  async parents() {
    const [people, children, devices, accepted] = await Promise.all([list('people'), list('children'), list('devices'), POLICY ? list('consents') : []]);
    const consents = new Map(accepted.sort((x, y) => x.version.localeCompare(y.version)).map((x) => [x.uid, { ...x, at: ms(x.at) }]));
    return () => { show('Pais', v.parentsPage({ consents, alerts: new Set(devices.map((x) => x.uid)), church: brand.church_name, link: site, families: byFamily(remember(people), remember(children)) })); setupFamilies(root); };
  },
  async children(notice) {
    const [children, rooms] = await Promise.all([list('children'), list('rooms')]);
    const stats = await allStats(children.map((c) => c.id));
    const family = (id) => children.find((c) => c.id === id)?.uid;
    return () => { show('Crianças', v.childrenPage({ admin: me.role === 'admin', notice, children: remember(children).sort(byName).map((c) => ({ ...c, ...presence(c), room_id: c.room, ...roomOf(c, rooms), stats: stats.get(c.id) })), rooms: rooms.sort(byName) }));
      if (!children.length) return;
      const apply = setupSearch(root, searchBy(family));
      root.querySelector('#busca').addEventListener('input', apply);
      setupRooms(root, apply); };
  },
  settings(notice) { return () => show('Ajustes', v.settingsPage({ settings: settings(), notice })); },
  look(notice) { return () => show('Aparência', v.lookPage({ settings: settings(), notice })); },
  phrases(notice, open) { return () => show('Frases', v.phrasesPage({ notice, open })); },
  async people(notice) {
    const [people, accounts, staff] = await Promise.all([list('people', fb.where('is_self', '==', true)), list('accounts'), list('staff')]);
    const listed = new Set(accounts.map((a) => a.id));
    const seen = new Set((await Promise.all(staff.filter((m) => !listed.has(m.id)).map(async (m) => (await count(`staff/${m.id}/accesses`)) && m.id))).filter(Boolean));
    return () => { show('Adicionar pessoa', v.peoplePage({ me: myEmail(), notice, rows: everyone({ people: remember(people), accounts, staff, seen }) })); setupPeople(root.querySelector('main'), setTeacher, explain); };
  },
  async member(email, notice) {
    if (email === 'nova') return pages.people(notice);
    const m = email !== myEmail() && await get('staff', email);
    if (!m) return () => problem('Pessoa não encontrada', 'Ela pode ter saído da equipe. Abra o Gerenciamento de novo.');
    return () => show('Editar pessoa', v.memberPage({ member: { ...m, email } }));
  },
  async access(notice) {
    const saved = await savedTypes();
    return () => show('Liberações', v.accessPage({ saved, notice }));
  },
  async manage(notice) {
    const [staff, accounts] = await Promise.all([list('staff'), list('accounts').catch(() => [])]);
    const mail = myEmail();
    const names = new Map(await Promise.all(accounts.filter((a) => a.uid && staff.some((m) => m.id === a.id)).map(async (a) => [a.id, await nameOf(a.uid)])));
    const accesses = new Map(await Promise.all(staff.map(async (m) => [m.id, await accessOf(m.id)])));
    return () => show('Equipe', v.managePage({ me: mail, notice,
      staff: staff.map((m) => ({ ...m, email: m.id, access: accesses.get(m.id), name: names.get(m.id) || (m.id === mail ? me.self?.name : m.name) })).sort((a, b) => (b.id === mail) - (a.id === mail) || a.role.localeCompare(b.role) || a.id.localeCompare(b.id)) }));
  },
  async album(notice) {
    const [children, rooms] = await Promise.all([list('children'), list('rooms')]);
    const families = new Map();
    const peopleOf = (uid) => families.get(uid) || families.set(uid, list('people', fb.where('uid', '==', uid))).get(uid);
    return () => {
      show('Fotos', v.albumPage({ notice, rooms: rooms.sort(byName), children: remember(children).sort(byName).map((c) => ({ ...c, ...roomOf(c, rooms) })) }));
      setupAlbum(root, searchBy((id) => children.find((c) => c.id === id)?.uid), async (box) => {
        const draft = document.createElement('template');
        try { draft.innerHTML = String(v.albumPeople(remember([...await peopleOf(box.dataset.familia)].sort((a, b) => b.is_self - a.is_self || byName(a, b))))); } catch (e) { draft.content.replaceChildren(explain(e)); }
        setImages(draft.content, image);
        box.replaceChildren(draft.content);
      });
    };
  },
  async photos(notice, size) {
    const max = Math.min(Number(size) || 20, 200);
    const found = await list('photos', fb.orderBy('at', 'desc'), fb.limit(max + 1));
    const changes = remember(found.slice(0, max));
    const owners = new Map(changes.map((h) => [h.owner_id, h.kind === 'crianca' ? 'children' : 'people']));
    const now = new Map((await Promise.all([...owners].map(([id, name]) => get(name, id)))).filter(Boolean).map((x) => [x.id, x]));
    remember([...now.values()]);
    return () => show('Fotos trocadas', v.photosPage({ notice, more: found.length > max && max < 200 && max + 20,
      changes: changes.map((h) => ({ ...h, at: ms(h.at), now: now.has(h.owner_id) && withPhoto(now.get(h.owner_id)) })) }));
  },
};

// Enquanto o QR Code está na tela, pergunta se a equipe já leu, por no máximo 5 minutos.
function watchPass(token) {
  let left = 60;
  repeat(5, async (current) => {
    if (!left--) return true;
    const used = (await get('passes', token))?.used_at;
    if (used && current()) open();
    return used;
  });
}
async function share(src, text) {
  const file = new File([Uint8Array.from(atob(src.split(',')[1]), (c) => c.charCodeAt(0))], 'qrcode.gif', { type: 'image/gif' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); } catch { /* a pessoa cancelou */ }
    return;
  }
  const a = document.createElement('a');
  a.href = src; a.download = file.name; a.click();
}

const myConsents = async () => (POLICY ? mine('consents') : []);
async function route(path, notice) {
  const [, a = '', b, c, d] = path.split('/');
  const user = auth.currentUser;
  if (user && ownBio() && expired()) bio.lock();
  if (!user || locked()) {
    const page = { criar: [n.createPage, 'Criar conta'], senha: [n.resetPage, 'Trocar a senha'] }[a] || [n.enterPage, 'Entrar'];
    return () => enter(...page, { message: notice, ok: true });
  }
  if (!user.emailVerified) return () => enter(n.verifyPage, 'Confirme seu e-mail', { email: user.email, message: notice, ok: true });
  if (!me) {
    const [self, staff, children, consents] = await Promise.all([get('people', user.uid), get('staff', myEmail()), mine('children'), myConsents()]);
    const types = staff ? await savedTypes() : null;
    me = { self, role: staff?.role, parent: children.length > 0, accepted: !POLICY || consents.some((x) => x.version === VERSION), can: accessOfRole(staff?.role, staff?.type, types) };
    v.setAccess(me.can);
    push.sync().catch(() => {});
    noteAccount();
  }
  if (expired()) { await endDay(); return () => {}; }
  noteAccess();
  if (me.self) await checkBell();
  if (me.self && !me.accepted) return () => show('Política de privacidade', policyPage({}));
  if (a === 'equipe') {
    if (!me.role) return () => problem('Só para a equipe', 'Peça para um administrador da igreja adicionar o seu e-mail.');
    const need = { ler: 'qr', camera: 'qr', chamar: 'call', relatorio: 'report', calendario: 'report', culto: c === 'novo' || d ? 'events' : 'report', historico: 'report', dia: 'report', entrada: 'manual', saida: 'manual', sala: 'salas', foto: 'fotos',
      ...Object.fromEntries(['criancas', 'pais', 'salas', 'cadastro', 'chamados', 'fotos', 'frases', 'aparencia', 'ajustes'].map((key) => [key, key])) }[b];
    if (need && !me.can(need) && (b !== 'criancas' || me.role === 'admin')) return () => problem('Sem acesso a esta tela', 'Peça para um administrador liberar em Gerenciar, na aba Equipe.');
    if (b === 'ler') return pages.scan(c);
    if (b === 'criancas' && me.role === 'admin') return pages.children(notice);
    if (b === 'salas' && me.role === 'admin') return pages.rooms(notice);
    if (b === 'pais' && me.role === 'admin') return pages.parents();
    if (b === 'cadastro' && me.role === 'admin') return () => show('Cadastro', v.requiredPage({ notice }));
    if (b === 'ajustes' && me.role === 'admin') return pages.settings(notice);
    if (b === 'aparencia' && me.role === 'admin') return pages.look(notice);
    if (b === 'frases' && me.role === 'admin') return pages.phrases(notice, c);
    if (b === 'chamados' && me.role === 'admin') return pages.calls(c, d, notice);
    if (b === 'camera') return pages.camera();
    if (b === 'dia') return pages.day(c);
    if (b === 'calendario') return pages.calendar(c, notice);
    if (b === 'culto' && (me.role === 'admin' || (c !== 'novo' && !d))) return pages.event(c, d, notice);
    if (b === 'relatorio') return pages.report(c, d);
    if (b === 'historico') return pages.history(c, d, notice);
    if (b === 'chamar') return pages.call(c);
    if ((b === 'entrada' || b === 'saida') && me.role === 'admin') return pages.manual(b === 'saida' ? 'retirada' : b, c);
    if (b === 'liberacoes' && me.role === 'admin') return pages.access(notice);
    if (b === 'gerenciar' && me.role === 'admin') return pages.manage(notice);
    if (b === 'fotos' && me.role === 'admin') return c === 'trocadas' ? pages.photos(notice, d) : pages.album(notice);
    if (b === 'sala' && me.role === 'admin') return pages.room(c);
    if (b === 'pessoa' && me.role === 'admin') return pages.member(decodeURIComponent(c), notice);
    return pages.staff(notice);
  }
  if (!me.self) return () => personForm(undefined, 'eu');
  if (!isImage(me.self.photo)) return async () => (await pages.mydata('Coloque a sua foto para continuar.'))();
  if (a === 'meus-dados') return pages.mydata(null, notice);
  if (a === 'responsaveis' && b) return pages.person(b, c);
  if (a === 'filhos' && b) return pages.child(b);
  if (a === 'passe') return pages.pass(b);
  return pages.home(notice);
}
async function open() {
  const mark = ++turn;
  const notice = flash; flash = null;
  const path = location.hash.slice(1) || '/';
  try {
    photos = {};
    const draw = await route(path, notice);
    if (mark === turn) { draw(); inviteBio(path); }
  } catch (e) {
    if (mark === turn) problem('Não deu certo', explain(e));
  }
}
function go(path, notice) {
  flash = notice || null;
  if (location.hash === `#${path}`) return open();
  location.hash = path;
  return null;
}

// ---- Gravações ----
const chosen = async (f, old) => (isImage(f.photo_draft) && f.photo_draft) || (await photo(f.photo)) || old?.photo || null;
const draft = (x, old) => ({ photo: x.photo || old?.photo, has_photo: isImage(x.photo || old?.photo), photo_draft: x.photo && x.photo !== old?.photo && x.photo });
// Guarda a foto anterior no histórico, na mesma gravação que põe a nova.
function keepPhoto(batch, kind, id, old, x) {
  if (old?.photo_log) x.photo_log = old.photo_log;
  if (!old?.photo || old.photo === x.photo) return;
  x.photo_log = newId();
  batch.set(ref('photos', x.photo_log), { uid: old.uid, kind, owner_id: id, name: old.raw, photo: old.photo, at: fb.serverTimestamp(), prev: old.photo_log || null });
}
// O aceite da política: quem, quando e qual versão. Cada versão gera um registro, que não muda depois.
function consent(batch, version) {
  if (version !== VERSION) throw new Invalid('Para continuar, leia e aceite a política de privacidade.');
  const { uid } = auth.currentUser;
  batch.set(ref('consents', `${uid}_${VERSION}`), { uid, version, at: fb.serverTimestamp() });
}
async function acceptPolicyNow(f) {
  const batch = fb.writeBatch(db);
  consent(batch, f.policy);
  await batch.commit();
  me.accepted = true;
  open();
}
async function savePerson(f, key) {
  const uid = auth.currentUser.uid;
  const self = key === 'eu';
  const cpf = digits(f.cpf);
  const p = { uid, is_self: self, name: properName(cleanText(f.name)), relation: f.relation, whatsapp: parseWhatsapp(f.whatsapp), can_pickup: self || f.can_pickup === '1' };
  const old = self ? me.self : key !== 'novo' && await get('people', key);
  try {
    p.photo = await chosen(f, old);
    if (p.name.length < 3) throw new Invalid('Digite o nome completo.');
    if (!p.whatsapp && !f.whatsapp.trim() && !required('whatsapp')) p.whatsapp = '';
    else if (!p.whatsapp) throw new Invalid('Confira o WhatsApp: use o DDD e os 9 números do celular.');
    if ((cpf || required('person_cpf')) && !validCpf(cpf)) throw new Invalid('Este CPF não é válido. Confira os números.');
    if (!p.photo && required('person_photo')) throw new Invalid('Coloque a foto do rosto. Ela é obrigatória.');
    p.cpf_mask = cpf && maskCpf(cpf);
    if (!p.relation) p.relation = 'Responsável';
    const id = self ? uid : old ? key : newId();
    const batch = fb.writeBatch(db);
    keepPhoto(batch, 'pessoa', id, old, p);
    batch.set(ref('people', id), p);
    batch.set(ref('people', id, 'private', 'dados'), { cpf });
    if (self && !me.accepted) consent(batch, f.policy);
    await batch.commit();
    if (self) { me.self = { id, ...p }; me.accepted = true; }
    go('/', 'Dados salvos.');
  } catch (e) {
    personForm({ ...f, id: old?.id, ...draft(p, old), can_pickup: p.can_pickup }, key, explain(e));
  }
}
async function saveChild(f, key) {
  const secret = { cpf: digits(f.cpf), rg: cleanText(f.rg, 20) };
  const c = { name: properName(cleanText(f.name)), birth: f.birth, food: cleanText(f.food, 200) };
  const old = key !== 'novo' && await get('children', key);
  try {
    c.photo = await chosen(f, old);
    if (c.name.length < 3) throw new Invalid('Digite o nome completo da criança.');
    if (!validBirth(c.birth)) throw new Invalid('Confira a data de nascimento. O cadastro é para menores de 18 anos.');
    if ((secret.cpf || required('child_cpf')) && !validCpf(secret.cpf)) throw new Invalid('Este CPF não é válido. Confira os números.');
    if (required('rg') && !secret.rg) throw new Invalid('Digite o RG da criança.');
    if (required('food') && !c.food) throw new Invalid('Preencha a restrição alimentar. Se não tiver, escreva: não tem.');
    if (!c.photo && required('child_photo')) throw new Invalid('Coloque a foto da criança. Ela é obrigatória.');
    const others = (await mine('children')).filter((x) => x.id !== key);
    const used = await Promise.all(others.map((x) => get('children', x.id, 'private', 'dados')));
    if (secret.cpf && used.some((x) => x?.cpf === secret.cpf)) throw new Invalid('Já existe uma criança com este CPF no seu cadastro.');
    const id = old ? key : newId();
    const batch = fb.writeBatch(db);
    keepPhoto(batch, 'crianca', id, old, c);
    if (old) batch.update(ref('children', id), c);
    else batch.set(ref('children', id), { uid: auth.currentUser.uid, ...c, room: null, consent_at: fb.serverTimestamp() });
    batch.set(ref('children', id, 'private', 'dados'), secret);
    await batch.commit();
    go('/', 'Dados salvos.');
  } catch (e) { childForm({ ...f, ...draft(c, old) }, key, explain(e)); }
}
async function makePass(child_id, person_id, kind) {
  const old = (await mine('passes')).filter((x) => !x.used_at && x.child_id === child_id && x.person_id === person_id && x.kind === kind);
  await Promise.all(old.map((x) => fb.deleteDoc(ref('passes', x.id))));
  const token = newId();
  await fb.setDoc(ref('passes', token), { uid: auth.currentUser.uid, kind, child_id, person_id, expires_at: fb.Timestamp.fromDate(endOfDay()), used_at: null, used_by: null });
  go(`/passe/${token}`);
}
async function confirmScan(token) {
  const [p, events] = await Promise.all([passInfo(token), freshEvents()]);
  if (v.scanProblem(p, events)) return open();
  const by = auth.currentUser.uid;
  const batch = fb.writeBatch(db);
  batch.update(ref('passes', token), { used_at: fb.serverTimestamp(), used_by: by });
  batch.update(ref('children', p.child_id), { inside_at: p.kind === 'entrada' ? fb.serverTimestamp() : null, last_scan: token });
  batch.set(ref('pickups', token), { uid: p.uid, kind: p.kind, child_id: p.child_id, child: p.child_raw, person_name: p.person_raw, relation: p.relation, at: fb.serverTimestamp(), by });
  try { await batch.commit(); } catch (e) {
    if (e.code === 'permission-denied') return open(); // outra pessoa da equipe confirmou antes: a tela mostra o motivo
    throw e;
  }
  return go('/equipe', p.kind === 'entrada' ? t('ler_ok_entrada', { crianca: p.child }) : t('ler_ok_retirada', { crianca: p.child, pessoa: p.person }));
}
// Entrada ou saída sem QR Code, só do administrador. O registro diz que foi manual e quem liberou.
async function manualMove(kind, id, f) {
  const { person } = f;
  const entry = kind === 'entrada';
  const [c, p] = await Promise.all([get('children', id), person !== 'outra' && get('people', person)]);
  if (!c || presence(c).inside === entry || (entry && v.noEvent(await freshEvents()))) return null;
  if (person !== 'outra' && p?.uid !== c.uid) throw new Invalid('Escolha a pessoa que está com a criança.');
  const log = newId();
  const batch = fb.writeBatch(db);
  batch.update(ref('children', id), { inside_at: entry ? fb.serverTimestamp() : null, last_scan: log });
  batch.set(ref('pickups', log), { uid: c.uid, kind, child_id: id, child: c.raw, ...(p ? { person_name: p.name, relation: p.relation } : v.notListed(f)), at: fb.serverTimestamp(), by: auth.currentUser.uid, manual: true });
  await batch.commit();
  return log;
}
async function confirmManual(kind, id, f) {
  const log = await manualMove(kind, id, f);
  if (!log) return open();
  return go('/equipe', `${kind === 'entrada' ? 'Entrada' : 'Saída'} de ${(await get('pickups', log)).child} registrada.`);
}
// Apaga os dados reservados antes da ficha, porque a permissão deles depende dela.
async function erase(name, id) {
  await fb.deleteDoc(ref(name, id, 'private', 'dados'));
  await fb.deleteDoc(ref(name, id));
}
async function eraseHistory(match = () => true) {
  const [passes, pickups, calls, logs] = await Promise.all([mine('passes'), mine('pickups'), mine('calls'), mine('call_log')]);
  const gone = pickups.filter(match);
  if (gone.some((k) => Date.now() - k.at.toMillis() < 864e5 + 6e4)) throw new Invalid('Houve uma entrada ou retirada nas últimas 24 horas. Por segurança, só dá para excluir depois desse prazo.');
  await Promise.all([...passes.filter(match).map((x) => fb.deleteDoc(ref('passes', x.id))), ...gone.map((x) => fb.deleteDoc(ref('pickups', x.id))), ...logs.filter(match).map((x) => fb.deleteDoc(ref('call_log', x.id))), ...calls.filter((x) => match({ child_id: x.id })).map((x) => fb.deleteDoc(ref('calls', x.id)))]);
}
async function deleteAccount() {
  const user = auth.currentUser;
  if (Date.now() - Date.parse(user.metadata.lastSignInTime) > 240000) throw new Invalid('Por segurança, saia, entre de novo com a senha ou o Google e exclua a conta em seguida.');
  await eraseHistory();
  await push.stop().catch(() => {});
  const [children, people, devices, consents] = await Promise.all([mine('children'), mine('people'), mine('devices'), myConsents()]);
  await Promise.all([...devices.map((x) => fb.deleteDoc(ref('devices', x.id))), ...consents.map((x) => fb.deleteDoc(ref('consents', x.id))), ...children.map((x) => erase('children', x.id)), ...people.map((x) => erase('people', x.id))]);
  await fb.deleteDoc(ref('accounts', myEmail())).catch(() => {});
  localStorage.removeItem('kids-conta');
  bio.off();
  await fb.deleteUser(user);
  go('/entrar', 'Sua conta e os dados foram excluídos.');
}
// Junta com o que já está gravado, para uma tela não apagar o que foi mudado em outra.
const saveChurch = (data) => fb.setDoc(ref('config', 'church'), { church_name: brand.church_name, version: brand.version + 1, ...data }, { merge: true });
async function saveSettings(f) {
  const { problem: wrong, data } = readOptions(f);
  if (wrong) throw new Invalid(wrong);
  await saveChurch({ church_name: cleanText(f.church_name, 60) || brand.church_name, options: data });
  await loadBrand();
  go('/equipe/ajustes', 'Ajustes salvos.');
}
async function saveLook(f) {
  const [logo, banner] = [await photo(f.logo, { width: 300, crop: false, max: 300000 }), await photo(f.banner, { width: 1200, height: 700, crop: false, max: 700000 })];
  const jobs = [saveChurch({ options: { theme: f.theme } })];
  if (logo) jobs.push(fb.setDoc(ref('config', 'logo'), { data: logo }));
  if (banner) jobs.push(fb.setDoc(ref('config', 'banner'), { data: banner }));
  else if (f.remove_banner) jobs.push(fb.deleteDoc(ref('config', 'banner')));
  await Promise.all(jobs);
  await loadBrand();
  go('/equipe/aparencia', 'Aparência salva.');
}
async function savePhrases(f, group) {
  const { problem: wrong, data } = readTexts(f, group);
  if (wrong) return show('Frases', v.phrasesPage({ open: group, draft: f, message: wrong }));
  await saveChurch({ texts: data });
  await loadBrand();
  return go(`/equipe/frases/${group}`, 'Frases salvas.');
}

// O e-mail com a cara do app sai pelo Gmail do Kids (email/enviar.js). Se ele falhar ou demorar, vai o do Firebase, só com texto.
async function sendLink(user) {
  if (config.email) {
    try {
      const r = await fetch(config.email, { method: 'POST', body: JSON.stringify({ idToken: await user.getIdToken() }), signal: AbortSignal.timeout(20000) });
      const { ok, recent } = await r.json();
      if (ok) return recent ? 'Acabamos de enviar o link. Espere um minuto antes de pedir outro.' : 'Link enviado de novo.';
    } catch { /* segue com o do Firebase */ }
  }
  await fb.sendEmailVerification(user, { url: site });
  return 'Link enviado de novo.';
}
async function checkVerified() {
  await auth.currentUser.reload();
  if (!auth.currentUser.emailVerified) return false;
  await auth.currentUser.getIdToken(true);
  open();
  return true;
}
async function access(path, f) {
  const email = cleanEmail(f.email);
  const page = { '/criar': [n.createPage, 'Criar conta'], '/senha': [n.resetPage, 'Trocar a senha'] }[path] || [n.enterPage, 'Entrar'];
  localStorage.setItem(LOGIN_DAY, today());
  try {
    if (path === '/google') {
      const before = auth.currentUser?.uid;
      await fb.signInWithPopup(auth, new fb.GoogleAuthProvider());
      settleBio();
      if (before === auth.currentUser.uid) await checkVerified(); // esperava o link do e-mail e entrou com o Google: a conta é a mesma, então o Firebase não avisa
      return null;
    }
    if (!email) throw new Invalid('Confira o e-mail digitado.');
    if (path === '/senha') {
      try { await fb.sendPasswordResetEmail(auth, email, { url: site }); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; }
      return go('/entrar', 'Se este e-mail tiver conta, o link para trocar a senha chega em alguns minutos. Olhe também no spam ou no Lixo Eletrônico.');
    }
    if (path === '/entrar') {
      const before = auth.currentUser?.uid;
      await fb.signInWithEmailAndPassword(auth, email, f.password);
      if (f.save) savePassword(email, f.password);
      if (settle(before)) open();
      return null;
    }
    if (f.password.length < 8) throw new Invalid('A senha precisa ter 8 letras ou números, ou mais.');
    let user;
    try { ({ user } = await fb.createUserWithEmailAndPassword(auth, email, f.password)); settleBio(); if (f.save) savePassword(email, f.password); } catch (e) {
      if (e.code !== 'auth/email-already-in-use') throw e;
      // Quem criou a conta e não confirmou o e-mail costuma tentar criar de novo: com a mesma senha, entra e continua de onde parou.
      try {
        const before = auth.currentUser?.uid;
        await fb.signInWithEmailAndPassword(auth, email, f.password);
        if (f.save) savePassword(email, f.password);
        if (settle(before)) open();
        return null;
      } catch (again) {
        if (!['auth/invalid-credential', 'auth/wrong-password'].includes(again.code)) throw again;
        return enter(n.enterPage, 'Entrar', { email, message: 'Este e-mail já tem conta, mas a senha é outra. Digite a senha que você criou antes ou toque em "Esqueci minha senha".' });
      }
    }
    try { await sendLink(user); } catch (e) { enter(n.verifyPage, 'Confirme seu e-mail', { email, message: `Não conseguimos enviar o link agora. ${explain(e)}` }); }
  } catch (e) { enter(...page, { message: explain(e), email: f.email }); }
  return null;
}

async function submit(path, f) {
  const [, a, b, c, d] = path.split('/');
  try {
    if (['/google', '/entrar', '/criar', '/senha'].includes(path)) await access(path, f);
    else if (a === 'biometria') await useBio(b);
    else if (path === '/sair') { await push.stop().catch(() => {}); if (ownBio()) lockApp(); else await fb.signOut(auth); }
    else if (path === '/avisos' && f.desligar) { await push.disable(); go('/', 'Avisos desligados neste celular.'); } else if (path === '/avisos') go('/', await push.enable() ? 'Avisos ativados neste celular.' : 'Os avisos não foram ativados. Você pode tentar de novo quando quiser.');
    else if (path === '/confirmado') {
      if (!await checkVerified()) enter(n.verifyPage, 'Confirme seu e-mail', { email: auth.currentUser.email, message: 'Ainda não recebemos a confirmação. Toque no link que está no e-mail.' });
    } else if (path === '/reenviar') {
      let message; let ok = true;
      try { message = await sendLink(auth.currentUser); } catch (e) { message = explain(e); ok = false; }
      enter(n.verifyPage, 'Confirme seu e-mail', { email: auth.currentUser.email, message, ok });
    } else if (path === '/aceite') await acceptPolicyNow(f);
    else if (path === '/conta/excluir') await deleteAccount();
    else if (a === 'meus-dados') await savePerson(f, 'eu');
    else if (a === 'responsaveis' && c === 'excluir') {
      const passes = (await mine('passes')).filter((x) => x.person_id === b && !x.used_at);
      await Promise.all(passes.map((x) => fb.deleteDoc(ref('passes', x.id))));
      await erase('people', b); go('/', 'Responsável excluído.');
    } else if (a === 'responsaveis') await savePerson(f, b);
    else if (a === 'filhos' && c === 'qr') await makePass(b, f.person, f.kind);
    else if (a === 'filhos' && c === 'excluir') { await eraseHistory((x) => x.child_id === b); await erase('children', b); go('/', 'Cadastro da criança excluído.'); }
    else if (a === 'filhos') await saveChild(f, b);
    else if (b === 'confirmar') await confirmScan(c);
    else if (b === 'entrada' || b === 'saida') await confirmManual(b === 'saida' ? 'retirada' : b, c, f);
    else if (b === 'salas') {
      if (d === 'excluir') {
        if ((await list('children', fb.where('room', '==', c))).length) throw new Invalid('Ainda há crianças nesta sala. Mude a sala delas primeiro.');
        await fb.deleteDoc(ref('rooms', c));
        go('/equipe/salas', 'Sala removida.');
        return;
      }
      const name = cleanText(f.name, 40).replace(/^sala\s+/i, '');
      const { problem: wrong, data } = readRoom(f, name);
      if (wrong) throw new Invalid(wrong);
      if ((await list('rooms')).some((r) => r.id !== c && r.name.toLowerCase() === name.toLowerCase())) throw new Invalid(`A sala ${name} já existe.`);
      await fb.setDoc(ref('rooms', c || newId()), data);
      go('/equipe/salas', c ? 'Sala salva.' : `Sala ${name} adicionada.`);
    } else if (b === 'chamar') {
      if (await sendCall(c, f)) go(`/equipe/chamar/${c}`); else await open();
    } else if (b === 'criancas') { await fb.updateDoc(ref('children', c), { room: f.room || null }); await open(); }
    else if (b === 'membros') {
      const email = cleanEmail(f.email);
      if (!email) throw new Invalid('Confira o e-mail digitado.');
      if (email === myEmail()) throw new Invalid('Você não pode mudar o seu próprio acesso.');
      if (c === 'excluir') await fb.deleteDoc(ref('staff', email));
      else if (c === 'apagar') {
        // Só quem ainda não entrou: some da lista e perde o acesso que teria.
        if ((await get('accounts', email))?.uid) throw new Invalid('Esta pessoa já entrou no app. Desligue a chavinha de professor.');
        await Promise.all([fb.deleteDoc(ref('staff', email)), fb.deleteDoc(ref('accounts', email))]);
        go('/equipe/pessoa/nova', 'Pessoa removida.');
        return;
      }
      else {
        const name = properName(cleanText(f.name));
        if (!name) throw new Invalid('Digite o nome.');
        if (email !== f.old && await get('staff', email)) throw new Invalid('Este e-mail já está na equipe.');
        const batch = fb.writeBatch(db);
        batch.set(ref('accounts', email), { name }, { merge: true });
        if (f.old || f.teacher) batch.set(ref('staff', email), f.role === 'admin' ? { role: 'admin', name } : await teacher(name));
        if (f.old && f.old !== email) {
          batch.delete(ref('staff', f.old));
          if (!(await get('accounts', f.old))?.uid) batch.delete(ref('accounts', f.old));
        }
        await batch.commit();
        if (!f.old) { go('/equipe/pessoa/nova', 'Pessoa adicionada.'); return; }
      }
      go('/equipe/gerenciar', c === 'excluir' ? 'Pessoa removida da equipe.' : 'Dados salvos.');
    } else if (b === 'liberacoes') {
      const data = readAccess(c, f);
      const batch = fb.writeBatch(db);
      batch.set(ref('config', 'types'), data, { merge: true });
      // As regras do banco leem a liberação pelo tipo de cada pessoa: todo professor passa a usar o mesmo.
      if (c === 'professor') (await list('staff')).filter((m) => m.role === 'staff' && m.type !== 'professor').forEach((m) => batch.update(ref('staff', m.id), { type: 'professor' }));
      await batch.commit();
      if (c === 'admin') { me.can = accessOfRole('admin', '', data); v.setAccess(me.can); }
      go('/equipe/liberacoes', `Liberações do ${ACCESS[c][0].toLowerCase()} salvas.`);
    } else if (b === 'chamados') {
      await fb.deleteDoc(ref('call_log', c));
      go(location.hash.slice(1), 'Chamado excluído.'); // continua na mesma tela
    } else if (b === 'fotos') {
      await fb.deleteDoc(ref('photos', c));
      go('/equipe/fotos/trocadas', 'Foto antiga apagada.');
    } else if (b === 'cultos') {
      const id = c || newId();
      if (d === 'excluir') await saveChurch({ events: { [id]: null } });
      else {
        const { problem: wrong, data } = readEvent(f, eventList(brand.events), id);
        if (wrong) throw new Invalid(wrong);
        await saveChurch({ events: { [id]: data } });
      }
      await loadBrand();
      if (v.backTo(f.back)) return go(v.backTo(f.back));
      go(...(d === 'excluir' ? ['/equipe/calendario'] : [`/equipe/culto/${id}`, 'Culto salvo.']));
    } else if (b === 'cadastro') { await saveChurch({ options: readRequired(f) }); await loadBrand(); go('/equipe/cadastro', 'Cadastro salvo.'); }
    else if (b === 'cores') {
      const { problem: wrong, data } = readLevels(f);
      if (wrong) throw new Invalid(wrong);
      await saveChurch({ options: data });
      await loadBrand();
      go('/equipe/calendario', 'Cores salvas.');
    } else if (b === 'ajustes') await saveSettings(f);
    else if (b === 'aparencia') await saveLook(f);
    else if (b === 'frases') await savePhrases(f, c);
  } catch (e) {
    const main = root.querySelector('main');
    main.querySelector('.msg.err')?.remove();
    main.querySelector('h1').insertAdjacentHTML('afterend', String(html`<p class="msg err" role="alert">${explain(e)}</p>`));
    tell(main.querySelector('.msg.err'));
  }
}

listen(go, submit, openKid, openPhotos);
setupCall({
  load: async (id) => {
    const { gone, closed, data } = await callInfo(id);
    return gone ? html`<h2>${gone[0]}</h2><p>${gone[1]}</p>` : closed ? v.noEventPop(closed) : v.callPop(data);
  },
  send: async (id, f) => { await sendCall(id, f); refreshCalls().catch(() => {}); },
  state: async (id) => {
    const call = await get('calls', id);
    if (!call?.seen_at) return null;
    refreshCalls().catch(() => {});
    return v.callState(callTimes(call));
  },
  sheet: { image, go, explain },
});
setupComplete(async (id) => {
  const k = await get('pickups', id);
  return { child: k.child, people: await pickersOf(k.uid) };
}, async (id, f) => {
  const [k, p] = await Promise.all([get('pickups', id), f.person !== 'outra' && get('people', f.person)]);
  if (k.person_name !== v.NOT_TOLD) throw new Invalid('Esta saída já foi completada.');
  if (f.person !== 'outra' && p?.uid !== k.uid) throw new Invalid('Escolha quem levou a criança.');
  const who = p ? { person_name: p.name, relation: p.relation } : v.notListed(f);
  if (who.person_name === v.NOT_TOLD) throw new Invalid('Digite o nome de quem levou a criança.');
  await fb.updateDoc(ref('pickups', id), { ...who, edited_by: auth.currentUser.uid, edited_at: fb.serverTimestamp() });
  await go(location.hash.slice(1), 'Saída completada.');
}, { image, go, explain });
addEventListener('hashchange', open);
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !auth.currentUser || locked()) return;
  if (expired()) { endDay(); return; }
  noteAccess();
  checkCalls();
  if (!auth.currentUser.emailVerified) checkVerified().catch(() => {});
  else if (/^#?\/?$|^#\/passe\//.test(location.hash)) open(); // a equipe pode ter lido o QR Code enquanto o app estava fechado
});
// Trancado em outra aba: tranca aqui também.
addEventListener('storage', (e) => { if (e.key === bio.KEY_NAME && me && locked()) lockApp(); });
await bio.check();
try { await loadBrand(); } catch (e) { explain(e); }
fb.onAuthStateChanged(auth, () => { forgetMe(); open(); });
