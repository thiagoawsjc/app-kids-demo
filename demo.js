// Versão de demonstração: as mesmas telas do app, com os dados guardados só neste navegador.
import { html } from './html.js';
import * as v from './views.js';
import { eventList, eventOf, presences, readEvent } from './cultos.js';
import { byFamily, setupFamilies, setupAlbum, setupRooms, setupSearch } from './buscar.js';
import { showCall } from './chamada.js';
import { POLICY, VERSION } from './politica.js';
import { Invalid, listen, openSheet, photo, qrImage, render, unfold, root } from './tela.js';
import { monthData, setupCalendar } from './calendario.js';
import { TYPES, byPeriod, filterOf, period } from './periodo.js';
import { sessions } from './relatorio.js';
import { ACCESS, accessOfRole, readAccess } from './acessos.js';
import { setupReport } from './grafico.js';
import { readTexts, setTexts, t } from './textos.js';
import { readLevels, readOptions, readRequired, required, setOptions } from './opcoes.js';
import { everyone, setupPeople } from './pessoas.js';
import { openInside, openMoves, setupCall, setupTiles } from './salinhas.js';
import { readRoom, roomFor } from './salas.js';
import { cleanEmail, cleanText, properName, digits, parseWhatsapp, today, validBirth, validCpf } from './validate.js';

const KEY = 'app-kids-demo-1';
const empty = () => ({ user: null, people: [], children: [], rooms: [], passes: [], pickups: [], staff: [], photos: [], calls: [], call_log: [], settings: { church_name: 'Ministério infantil', version: 1 } });
let db = empty();
try { db = { ...db, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* sem armazenamento: vale enquanto a página estiver aberta */ }
// Quem já usava a demonstração também vê os nomes padronizados.
for (const key of ['people', 'children', 'staff']) for (const x of db[key]) if (x.name) x.name = properName(x.name);
let login = null;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* idem */ } };
const id = () => Math.random().toString(36).slice(2, 12);
const find = (list, key) => list.find((x) => x.id === key);

const self = () => db.people.find((p) => p.is_self);
// Entrada ou saída sem QR Code. Devolve o recado.
function manualMove(kind, key, f) {
  const entry = kind === 'entrada'; const kid = find(db.children, key); const p = find(db.people, f.person);
  kid.inside_at = entry ? Date.now() : null;
  db.pickups.push({ kind: entry ? kind : 'retirada', manual: true, child_id: key, ...(p ? { person_name: p.name, relation: p.relation } : v.notListed(f)), at: Date.now(), day: today() }); save();
  return `${entry ? 'Entrada' : 'Saída'} de ${kid.name} registrada.`;
}
const roomOf = (c) => { const r = c && roomFor(c.room_id, c.birth, db.rooms); return { room: r?.name, room_icon: r?.icon }; };
const withPhoto = (x) => ({ ...x, inside: v.isInside(x.inside_at), has_photo: Boolean(x.photo) });
v.setServices(() => eventList(db.settings.events));
const settings = () => ({ ...db.settings, has_logo: true, has_banner: Boolean(db.settings.banner) });

const image = (area, kind, key) => (area === 'marca' ? db.settings.logo || 'logo.png' : area === 'passe' ? qrImage(`APPKIDS-DEMO:${kind}`) : find(kind === 'historico' ? db.photos : kind === 'crianca' ? db.children : db.people, key).photo);
function show(title, body, extra = {}) {
  const me = db.user && self();
  setTexts(db.settings.texts);
  setOptions(db.settings.options);
  v.setAccess(accessOfRole('admin', '', db.settings.types));
  render({ settings: settings(), me: me && withPhoto(me), role: 'admin', alerts: db.alerts ? 'ligado' : 'desligado', title, body, banner: db.settings.banner, ...extra,
    image });
}
const note = (text) => html`<p class="msg">${text}</p>`;

const showLogin = (message, email) => {
  show('Entrar', html`${v.loginPage({ message, email })}`, { login: true });
  const main = root.querySelector('main');
  main.insertAdjacentHTML('beforeend', String(html`<form method="post" action="/exemplo"><button class="alt">Entrar com uma família de exemplo</button></form>`));
};
const showCode = (message) => {
  show('Código', v.codePage({ action: login.action, target: login.target, hidden: {}, back: '/', message }), { login: true });
  root.querySelector('form').insertAdjacentHTML('beforebegin', String(note(`Na demonstração nada é enviado. Seu código é ${login.code}.`)));
};
const ask = (action, target) => { login = { action, target, code: String(Math.floor(Math.random() * 1e6)).padStart(6, '0') }; showCode(); };

const personForm = (p, key, message) => show('Responsável', v.personPage({ person: p, accept: POLICY && key === 'eu' && !self(), self: key === 'eu', id: key === 'novo' || !p?.id ? undefined : key, message, action: key === 'eu' ? '/meus-dados' : `/responsaveis/${key}` }));
const childForm = (c, key, message) => show('Criança', v.childPage({ child: c, id: key === 'novo' ? undefined : key, message, action: `/filhos/${key}` }));
const editable = (p) => p && withPhoto({ ...p, cpf: v.fields.cpf(p.cpf), whatsapp: p.whatsapp && v.fields.whatsapp(p.whatsapp) });

const passInfo = (x) => {
  const c = find(db.children, x.child_id); const p = find(db.people, x.person_id);
  if (!c || !p) return null;
  const old = (o) => (x.kind === 'retirada' ? db.photos.filter((h) => h.owner_id === o.id).slice(-3).reverse() : []);
  return { ...x, child_old: old(c), person_old: old(p), child: c.name, birth: c.birth, food: c.food, ...roomOf(c), child_photo: Boolean(c.photo), person_photo: Boolean(p.photo), person: p.name, relation: p.relation, cpf: p.cpf, inside: v.isInside(c.inside_at), can_pickup: p.can_pickup, in_time: x.day === today() };
};
const statsOf = (key) => {
  const calls = db.call_log.filter((k) => k.child_id === key);
  return { calls: calls.length, first: calls.filter((k) => k.first).length, visits: db.pickups.filter((k) => k.child_id === key && k.kind === 'entrada').length };
};
const callOf = (c) => db.calls.find((k) => k.id === c.id && k.at >= c.inside_at);
const todays = (childId) => db.pickups.filter((k) => k.day === today() && (!childId || k.child_id === childId));

const parentNames = async (ids) => new Map(ids.map((key) => [key, db.people.map((p) => `${p.name} (${p.relation.toLowerCase()})`).join(', ')]));
const search = () => {
  if (!root.querySelector('#busca')) return;
  const apply = setupSearch(root, parentNames);
  root.querySelector('#busca').addEventListener('input', apply);
  setupRooms(root, apply);
};
const moves = () => db.pickups.map((k) => ({ ...k, child: find(db.children, k.child_id)?.name })).filter((k) => k.child);
function sessionsIn(start, end, coming) {
  const within = (list) => list.filter((k) => k.at >= start && k.at < end).map((k) => ({ ...k, child: find(db.children, k.child_id)?.name })).filter((k) => k.child);
  return sessions({ moves: within(db.pickups), calls: within(db.call_log), events: eventList(db.settings.events), rooms: db.rooms, room: (child) => roomOf(find(db.children, child)).room, start, end, coming });
}
const dayStart = (date) => Date.parse(`${date}T00:00:00-03:00`);
const setupDay = () => root.querySelector('#dia').addEventListener('change', (e) => { if (e.target.value) location.hash = e.target.value === today() ? '/equipe' : `/equipe/dia/${e.target.value}`; });
const noCall = (c) => v.noCallEvent(eventList(db.settings.events), c.inside_at);
const callInfo = (c) => ({ admin: true, church: db.settings.church_name, child: { ...withPhoto(c), ...roomOf(c), stats: statsOf(c.id) }, person: withPhoto(self()), call: callOf(c) });
function callParents(key, f) {
  const at = Date.now();
  const detail = cleanText(f.detail, 200);
  const reason = detail ? `${f.reason}. ${detail}` : f.reason;
  const c = find(db.children, key);
  db.call_log.push({ child_id: key, reason, by_name: self().name, at, first: !callOf(c) });
  db.calls = [...db.calls.filter((k) => k.id !== key), { id: key, child: c.name, reason, by_name: self().name, at }];
  save();
}
const pages = {
  home() {
    if (!db.user) return showLogin();
    if (!self()) return personForm(undefined, 'eu');
    show('Início', v.homePage({ user: { self: self() }, children: db.children.map((c) => ({ ...withPhoto(c), ...roomOf(c) })), people: db.people.map(withPhoto), whatsappEnabled: true, isStaff: true }));
    const call = db.children.filter((c) => v.isInside(c.inside_at)).map(callOf).find((k) => k && !k.seen_at);
    if (call) showCall({ ...call, photo: find(db.children, call.id)?.photo }, () => { call.seen_at = Date.now(); save(); });
  },
  staff(notice) {
    const data = () => ({ admin: true, events: eventList(db.settings.events), rooms: db.rooms, parent: () => `${self().name} (${self().relation.toLowerCase()})`, detail: { kid: (key) => withPhoto(find(db.children, key)), log: db.call_log.map((k) => ({ ...k, child: find(db.children, k.child_id)?.name })), room: (key) => roomOf(find(db.children, key)).room, staff: () => self().name }, pickups: todays().map((k) => ({ ...k, child: find(db.children, k.child_id)?.name })).filter((k) => k.child).reverse(),
      inside: db.children.map((c) => ({ ...withPhoto(c), ...roomOf(c), call: callOf(c), stats: statsOf(c.id) })).filter((c) => c.inside) });
    show('Gestão Kids', v.dayPage({ ...data(), notice }));
    const sheet = { image, go, explain: (x) => String(x) };
    setupTiles(root, (tile, part) => {
      const own = () => v.dayPart(data(), part);
      if (tile !== 'salinhas') return openMoves(tile, () => { const { detail, ...now } = own(); return { ...now, ...detail }; }, sheet);
      return openInside({ data: own, people: () => db.people.filter((p) => p.can_pickup), leave: (key, f) => { const done = manualMove('saida', key, f); pages.staff(); return done; }, sheet });
    });
    search();
    setupDay();
    root.querySelector('#cultos').addEventListener('toggle', (e) => {
      const { culto } = e.target.dataset;
      if (!culto || !e.target.open || e.target.matches('.is-today')) return;
      const start = dayStart(eventList(db.settings.events).find((x) => x.id === culto).day);
      const body = e.target.lastElementChild;
      body.innerHTML = String(v.sessionBody({ session: sessionsIn(start, start + 864e5, true).find((x) => x.key === culto), rooms: db.rooms, id: culto, admin: true }));
      unfold(body);
    }, true);
  },
  camera() {
    show('Ler QR Code', v.cameraPage({ admin: true }));
    const waiting = db.passes.map(passInfo).filter((p) => p && !p.used_at && p.in_time);
    root.querySelector('#abrir').outerHTML = String(html`<p class="soft">Aqui a equipe aponta a câmera para o QR Code. Na demonstração, toque em um QR Code gerado hoje para simular a leitura.</p>
      ${waiting.map((p) => html`<a class="btn" href="/equipe/ler/${p.id}">Ler QR Code de ${p.kind} de ${p.child}</a>`)}
      ${!waiting.length && html`<a class="btn" href="/">Gerar um QR Code primeiro</a>`}`);
  },
  call(key) {
    const c = find(db.children, key);
    const closed = noCall(c);
    if (closed) return show('Chamar responsável', v.noEventPage({ problem: closed, admin: true, title: 'Chamar responsável', up: '/equipe', back: `chamar~${key}` }));
    show('Chamar responsável', v.callPage(callInfo(c)));
  },
  manual(kind, key) {
    const c = find(db.children, key);
    const closed = kind === 'entrada' && v.noEvent(eventList(db.settings.events));
    if (closed) return show('Dar entrada', v.noEventPage({ problem: closed, admin: true, title: 'Dar entrada', up: '/equipe/criancas', back: `entrada~${key}` }));
    show(kind === 'entrada' ? 'Dar entrada' : 'Dar saída', v.manualPage({ kind, child: { ...withPhoto(c), ...roomOf(c) }, people: db.people.filter((p) => p.can_pickup) }));
  },
  day(date) {
    const start = dayStart(date);
    const pickups = moves().filter((k) => k.at >= start && k.at < start + 864e5);
    show('Resumo do dia', v.pastPage({ admin: true, day: date, rooms: db.rooms, pickups, list: sessionsIn(start, start + 864e5, true) }));
    setupDay();
    setupTiles(root, (tile) => openMoves(tile, () => ({ rooms: db.rooms, pickups, kid: (key) => withPhoto(find(db.children, key)), room: (key) => roomOf(find(db.children, key)).room, staff: () => self().name }), { image, go, explain: (x) => String(x) }));
  },
  report(type, back) {
    const filter = filterOf(type, back);
    show('Relatório', v.reportPage({ admin: true, filter, rooms: db.rooms, list: sessionsIn(filter.start, filter.end) }));
    setupReport(root);
  },
  event(key, edit) {
    if (key === 'novo') return show('Novo culto', v.eventForm(v.newEvent(edit)));
    const events = eventList(db.settings.events);
    const event = events.find((e) => e.id === key);
    if (edit) return show('Editar culto', v.eventForm({ event }));
    return show(event.name, v.eventPage({ admin: true, event, events, moves: moves(), rooms: db.rooms, room: (child) => roomOf(find(db.children, child)).room, calls: db.call_log.filter((k) => eventOf(k.at, events)?.id === key).length }));
  },
  calendar(back, notice, extra) {
    const offset = Math.min(v.AHEAD, Number(back) || 0);
    const p = period('mes', Date.now(), offset);
    const visited = presences(moves().filter((k) => k.at >= p.start && k.at < p.end));
    show('Calendário', v.calendarPage({ admin: true, notice, ...extra, offset, label: p.label, data: monthData(p.start, visited, eventList(db.settings.events)) }));
    setupCalendar(root);
  },
  history(key, type, notice) {
    const kind = TYPES[type] ? type : 'mes';
    const called = db.call_log.filter((k) => k.child_id === key).map((k) => ({ ...k, id: k.at })).reverse();
    show('Histórico', v.historyPage({ admin: true, type: kind, child: { ...withPhoto(find(db.children, key)), ...roomOf(find(db.children, key)), stats: statsOf(key) }, rows: byPeriod(kind, db.pickups.filter((k) => k.child_id === key && k.kind === 'entrada'), called), called, notice, moves: db.pickups.filter((k) => k.child_id === key).reverse(), staff: () => self().name }));
  },
  room(key) { show('Editar sala', v.roomPage({ room: find(db.rooms, key) })); },
  scan(key) {
    const x = find(db.passes, key); const p = x && passInfo(x);
    const last = p && todays(p.child_id).filter((k) => k.kind !== 'entrada').at(-1);
    show('Conferir', v.resultPage({ pass: p, problem: v.scanProblem(p, eventList(db.settings.events), last), admin: true }), { bare: true });
  },
  pass(key) {
    const p = passInfo(find(db.passes, key));
    show(p.kind === 'entrada' ? 'Entrada' : 'Retirada', v.passPage({ pass: { ...p, has_photo: p.child_photo, active: p.in_time && !p.used_at && p.can_pickup } }));
    const share = root.querySelector('#enviar');
    if (share) share.outerHTML = String(html`<a class="btn" href="/equipe/camera">Ver como a equipe lê</a>`);
  },
  rooms() { show('Salas', v.roomsPage({ children: db.children.map(roomOf), rooms: db.rooms })); },
  parents() { const mine = (x) => ({ ...withPhoto(x), uid: 'eu' }); show('Pais', v.parentsPage({ consents: new Map([['eu', { version: VERSION, at: Date.now() }]]), alerts: new Set(db.alerts ? ['eu'] : []), church: db.settings.church_name, link: location.href, families: byFamily(db.people.map(mine), db.children.map(mine)) })); setupFamilies(root); },
  children() { show('Crianças', v.childrenPage({ admin: true, children: db.children.map((c) => ({ ...withPhoto(c), ...roomOf(c), stats: statsOf(c.id) })), rooms: db.rooms })); search(); },
  settings(message, notice) { show('Ajustes', v.settingsPage({ settings: settings(), message, notice })); },
  member(email, notice) {
    if (email === 'nova') {
      const staff = [{ id: db.user, role: 'admin' }, ...db.staff.map((m) => ({ role: 'staff', ...m, id: m.email }))];
      show('Adicionar pessoa', v.peoplePage({ me: db.user, notice, rows: everyone({ people: [withPhoto(self())], accounts: [{ id: db.user, uid: self().id }, ...(db.accounts || [])], staff }) }));
      return setupPeople(root.querySelector('main'), async (mail, name, on) => {
        db.staff = db.staff.filter((m) => m.email !== mail);
        if (on) db.staff.push({ email: mail, name, role: 'staff' }); else db.accounts = [...(db.accounts || []).filter((x) => x.id !== mail), { id: mail, name }];
        save();
      }, String);
    }
    show('Editar pessoa', v.memberPage({ member: db.staff.find((m) => m.email === email) }));
  },
  look(message, notice) { show('Aparência', v.lookPage({ settings: settings(), message, notice })); },
  phrases(data) { show('Frases', v.phrasesPage(data)); },
  calls(type, back, notice) {
    const filter = filterOf(type, back);
    const parent = `${self().name} (${self().relation.toLowerCase()})`;
    const called = db.call_log.filter((k) => k.at >= filter.start && k.at < filter.end && find(db.children, k.child_id)).map((k) => { const c = find(db.children, k.child_id); const last = db.calls.find((x) => x.id === k.child_id && x.at === k.at); return { ...k, id: k.at, child: c.name, room: roomOf(c).room || null, parent, last: Boolean(last), seen_at: last?.seen_at }; });
    show('Chamados', v.callsPage({ filter, called, moves: moves(), events: eventList(db.settings.events), rooms: db.rooms, notice }));
  },
  manage(notice) {
    show('Gerenciamento', v.managePage({ me: db.user, notice, staff: [{ email: db.user, role: 'admin', name: self()?.name }, ...db.staff.map((m) => ({ role: 'staff', ...m }))] }));
  },
  access(notice) { show('Liberações', v.accessPage({ saved: db.settings.types, notice })); },
  album() { show('Fotos', v.albumPage({ rooms: db.rooms, children: db.children.map((c) => ({ ...withPhoto(c), ...roomOf(c) })), people: db.people.map(withPhoto) })); setupAlbum(root, parentNames); },
  photos(notice) {
    show('Fotos trocadas', v.photosPage({ notice, changes: db.photos.map((h) => { const now = find(h.kind === 'crianca' ? db.children : db.people, h.owner_id); return { ...h, now: now && withPhoto(now) }; }).reverse() }));
  },
};

function go(path) {
  const [, a, b, c, d] = path.split('/');
  if (!db.user || a === '' || a === 'entrar') return pages.home();
  if (a === 'meus-dados') return personForm(editable(self()), 'eu');
  if (a === 'responsaveis') return personForm(c === 'mae' ? { relation: 'Mãe' } : editable(find(db.people, b)), b);
  if (a === 'filhos') return childForm(editable(find(db.children, b)), b);
  if (a === 'equipe') return b === 'ler' ? pages.scan(c) : b === 'criancas' ? pages.children() : b === 'salas' ? pages.rooms() : b === 'pais' ? pages.parents() : b === 'cadastro' ? show('Cadastro', v.requiredPage({})) : b === 'ajustes' ? pages.settings() : b === 'aparencia' ? pages.look() : b === 'frases' ? pages.phrases({ open: c }) : b === 'chamados' ? pages.calls(c, d) : b === 'calendario' ? pages.calendar(c) : b === 'culto' ? pages.event(c, d) : b === 'relatorio' ? pages.report(c, d) : b === 'historico' ? pages.history(c, d) : b === 'camera' ? pages.camera() : b === 'dia' ? pages.day(c) : b === 'chamar' ? pages.call(c) : b === 'entrada' || b === 'saida' ? pages.manual(b === 'saida' ? 'retirada' : b, c) : b === 'liberacoes' ? pages.access() : b === 'sala' ? pages.room(c) : b === 'fotos' ? (c === 'trocadas' ? pages.photos() : pages.album()) : b === 'gerenciar' ? pages.manage() : b === 'pessoa' ? pages.member(decodeURIComponent(c)) : pages.staff();
  return pages.home();
}

const chosen = async (f, old) => f.photo_draft || (await photo(f.photo)) || old?.photo;
const draft = (x, old) => ({ photo: x.photo || old?.photo, has_photo: Boolean(x.photo || old?.photo), photo_draft: x.photo !== old?.photo && x.photo });
const keepPhoto = (kind, old, x) => { if (old?.photo && old.photo !== x.photo) db.photos.push({ id: id(), kind, owner_id: old.id, name: old.name, photo: old.photo, at: Date.now() }); };
async function savePerson(f, key) {
  const me = key === 'eu';
  const p = { name: properName(cleanText(f.name)), relation: f.relation, whatsapp: parseWhatsapp(f.whatsapp), cpf: digits(f.cpf), can_pickup: me || f.can_pickup === '1' };
  const old = me ? self() : find(db.people, key);
  try {
    p.photo = await chosen(f, old);
    if (p.name.length < 3) throw new Invalid('Digite o nome completo.');
    if (!p.whatsapp && !f.whatsapp.trim() && !required('whatsapp')) p.whatsapp = '';
    else if (!p.whatsapp) throw new Invalid('Confira o WhatsApp: use o DDD e os 9 números do celular.');
    if ((p.cpf || required('person_cpf')) && !validCpf(p.cpf)) throw new Invalid('Este CPF não é válido. Confira os números.');
    if (!p.photo && required('person_photo')) throw new Invalid('Coloque a foto do rosto. Ela é obrigatória.');
    if (!p.relation) p.relation = 'Responsável';
    keepPhoto('pessoa', old, p);
    if (old) Object.assign(old, p, old.whatsapp !== p.whatsapp && { whatsapp_verified_at: null });
    else db.people.push({ id: id(), is_self: me, ...p });
    save(); pages.home();
  } catch (e) {
    if (!(e instanceof Invalid)) throw e;
    personForm({ ...f, ...draft(p, old), id: me ? self()?.id : key, can_pickup: f.can_pickup === '1' }, key, e.message);
  }
}
async function saveChild(f, key) {
  const c = { name: properName(cleanText(f.name)), birth: f.birth, cpf: digits(f.cpf), rg: cleanText(f.rg, 20), food: cleanText(f.food, 200) };
  const old = find(db.children, key);
  try {
    c.photo = await chosen(f, old);
    if (c.name.length < 3) throw new Invalid('Digite o nome completo da criança.');
    if (!validBirth(c.birth)) throw new Invalid('Confira a data de nascimento. O cadastro é para menores de 18 anos.');
    if ((c.cpf || required('child_cpf')) && !validCpf(c.cpf)) throw new Invalid('Este CPF não é válido. Confira os números.');
    if (c.cpf && db.children.some((x) => x.cpf === c.cpf && x.id !== key)) throw new Invalid('Já existe uma criança com este CPF no seu cadastro.');
    if (required('rg') && !c.rg) throw new Invalid('Digite o RG da criança.');
    if (required('food') && !c.food) throw new Invalid('Preencha a restrição alimentar. Se não tiver, escreva: não tem.');
    if (!c.photo && required('child_photo')) throw new Invalid('Coloque a foto da criança. Ela é obrigatória.');
    keepPhoto('crianca', old, c);
    if (old) Object.assign(old, c); else db.children.push({ id: id(), ...c });
    save(); pages.home();
  } catch (e) {
    if (!(e instanceof Invalid)) throw e;
    childForm({ ...f, ...draft(c, old) }, key, e.message);
  }
}
function example() {
  const [sala, mae, avo, filha] = [id(), id(), id(), id()];
  db = { ...empty(), user: 'marina@exemplo.com', rooms: [{ id: sala, name: 'Girassol', icon: 'peixe', from: 3, to: 5 }],
    people: [
      { id: mae, is_self: true, name: 'Marina Souza', relation: 'Mãe', whatsapp: '5511955512345', whatsapp_verified_at: 1, cpf: '11144477735', can_pickup: true, photo: 'mom.jpg' },
      { id: avo, name: 'Antônio Souza', relation: 'Avô', whatsapp: '5511955554321', cpf: '52998224725', can_pickup: true, photo: 'vo.jpg' }],
    children: [{ id: filha, name: 'Helena Souza', birth: '2021-03-10', cpf: '52998224725', rg: '', food: 'Alergia a leite', photo: 'kid.jpg', room_id: sala }] };
  save(); pages.home();
}

async function submit(path, f) {
  const [, a, b, c, d] = path.split('/');
  if (a === 'exemplo') return example();
  if (path === '/entrar') { const email = cleanEmail(f.email); return email ? ask('/entrar/codigo', email) : showLogin('Confira o e-mail digitado.', f.email); }
  if (path === '/avisos') { db.alerts = !f.desligar; save(); return pages.home(); }
  if (path === '/whatsapp') return ask('/whatsapp/codigo', v.fields.whatsapp(self().whatsapp));
  if (b === 'codigo') {
    if (!login || digits(f.code) !== login.code) return showCode('Código errado ou vencido.');
    if (a === 'entrar') db.user = login.target; else self().whatsapp_verified_at = Date.now();
  } else if (a === 'meus-dados') return savePerson(f, 'eu');
  else if (a === 'sair') db.user = null;
  else if (a === 'conta') db = empty();
  else if (a === 'responsaveis') { if (c !== 'excluir') return savePerson(f, b); db.people = db.people.filter((p) => p.id !== b); }
  else if (a === 'filhos' && c === 'qr') {
    db.passes = db.passes.filter((x) => x.used_at || x.child_id !== b || x.person_id !== f.person || x.kind !== f.kind);
    const pass = { id: id(), kind: f.kind, child_id: b, person_id: f.person, day: today() };
    db.passes.push(pass); save();
    return pages.pass(pass.id);
  } else if (a === 'filhos') { if (c !== 'excluir') return saveChild(f, b); db.children = db.children.filter((x) => x.id !== b); }
  else if (b === 'confirmar') {
    const x = find(db.passes, c); const p = x && passInfo(x);
    if (v.scanProblem(p, eventList(db.settings.events))) return pages.scan(c);
    x.used_at = Date.now();
    find(db.children, x.child_id).inside_at = p.kind === 'entrada' ? x.used_at : null;
    db.pickups.push({ kind: p.kind, child_id: x.child_id, person_name: p.person, relation: p.relation, at: Date.now(), day: today() }); save();
    return pages.staff(p.kind === 'entrada' ? t('ler_ok_entrada', { crianca: p.child }) : t('ler_ok_retirada', { crianca: p.child, pessoa: p.person }));
  } else if (b === 'entrada' || b === 'saida' || b === 'retirada') {
    return pages.staff(manualMove(b, c, f));
  } else if (b === 'salas') {
    const name = cleanText(f.name, 40).replace(/^sala\s+/i, '');
    if (d === 'excluir') db.rooms = db.rooms.filter((r) => r.id !== c);
    else {
      const { problem, data } = readRoom(f, name);
      if (problem) return show('Sala', v.roomPage({ room: c && { ...f, id: c }, message: problem }));
      if (c) Object.assign(find(db.rooms, c), data);
      else if (!db.rooms.some((r) => r.name === name)) db.rooms.push({ id: id(), ...data });
    }
    save(); return pages.rooms();
  } else if (b === 'chamar') {
    callParents(c, f); return pages.call(c);
  } else if (b === 'criancas') { find(db.children, c).room_id = f.room; save(); return pages.children(); }
  else if (b === 'membros') {
    const email = cleanEmail(f.email);
    db.staff = db.staff.filter((m) => m.email !== email && m.email !== f.old);
    const name = properName(cleanText(f.name));
    if (c === 'apagar' || (email && !c)) {
      db.accounts = (db.accounts || []).filter((x) => x.id !== email);
      if (!c) { db.accounts.push({ id: email, name }); if (f.teacher) db.staff.push({ email, name, role: 'staff' }); }
      save(); return pages.member('nova', c ? 'Pessoa removida.' : 'Pessoa adicionada.');
    }
    if (email && c !== 'excluir') db.staff.push({ email, name, role: f.role });
    save(); return pages.manage('Equipe atualizada.');
  } else if (b === 'liberacoes') {
    db.settings.types = { ...db.settings.types, ...readAccess(c, f) };
    save(); return pages.access(`Liberações do ${ACCESS[c][0].toLowerCase()} salvas.`);
  } else if (b === 'chamados') {
    db.call_log = db.call_log.filter((k) => String(k.at) !== c); save();
    const [, , page, key, extra] = location.hash.slice(1).split('/');
    return page === 'historico' ? pages.history(key, extra, 'Chamado excluído.') : pages.calls(key, extra, 'Chamado excluído.');
  } else if (b === 'fotos') {
    db.photos = db.photos.filter((h) => h.id !== c); save(); return pages.photos('Foto antiga apagada.');
  } else if (b === 'frases') {
    const { problem, data } = readTexts(f, c);
    if (problem) return pages.phrases({ open: c, draft: f, message: problem });
    db.settings.texts = { ...db.settings.texts, ...data };
    save(); setTexts(db.settings.texts); return pages.phrases({ open: c, notice: 'Frases salvas.' });
  } else if (b === 'cultos') {
    const key = c || id();
    const { problem, data } = d === 'excluir' ? { data: null } : readEvent(f, eventList(db.settings.events), key);
    if (problem) return show('Culto', v.eventForm({ event: { ...f, id: c }, message: problem, back: f.back }));
    db.settings.events = { ...db.settings.events, [key]: data };
    save(); if (v.backTo(f.back)) { const [page, x] = f.back.split('~'); return page === 'ler' ? pages.scan(x) : page === 'chamar' ? pages.call(x) : pages.manual('entrada', x); }
    return data ? pages.event(key) : pages.calendar();
  } else if (b === 'cadastro') {
    db.settings.options = { ...db.settings.options, ...readRequired(f) };
    save(); setOptions(db.settings.options); return show('Cadastro', v.requiredPage({ notice: 'Cadastro salvo.' }));
  } else if (b === 'cores') {
    const { problem, data } = readLevels(f);
    if (problem) return pages.calendar(0, null, { message: problem, draft: f });
    db.settings.options = { ...db.settings.options, ...data };
    save(); setOptions(db.settings.options); return pages.calendar(0, 'Cores salvas.');
  } else if (b === 'ajustes') {
    const { problem, data } = readOptions(f);
    if (problem) return pages.settings(problem);
    Object.assign(db.settings, { church_name: cleanText(f.church_name, 60) || db.settings.church_name, options: { ...db.settings.options, ...data } });
    save(); setOptions(db.settings.options); return pages.settings(null, 'Ajustes salvos.');
  } else if (b === 'aparencia') {
    try {
      const s = db.settings;
      const [logo, banner] = [await photo(f.logo, { width: 300, crop: false }), await photo(f.banner, { width: 1200, height: 700, crop: false, max: 700000 })];
      Object.assign(s, { options: { ...s.options, theme: f.theme }, logo: logo || s.logo, banner: banner || (f.remove_banner ? null : s.banner) });
    } catch (e) { if (!(e instanceof Invalid)) throw e; return pages.look(e.message); }
    save(); setOptions(db.settings.options); return pages.look(null, 'Aparência salva.');
  }
  save(); pages.home();
}

listen(go, submit, (key) => openSheet(() => {
  const c = find(db.children, key);
  const mine = (list) => list.filter((k) => k.child_id === key).map((k) => ({ ...k, child: c.name })).sort((a, b) => b.at - a.at);
  return v.kidCard({ child: { ...withPhoto(c), ...roomOf(c), stats: statsOf(key), inside: v.isInside(c.inside_at) }, moves: mine(db.pickups), called: mine(db.call_log), events: eventList(db.settings.events), parents: db.people.map((p) => `${p.name} (${p.relation.toLowerCase()})`).join(', ') });
}, { image, go, explain: (e) => String(e) }), (kind, key) => openSheet(() => v.photoCard({ kind, row: withPhoto(find(kind === 'crianca' ? db.children : db.people, key)), old: db.photos.filter((h) => h.owner_id === key).sort((a, b) => b.at - a.at) }), { image, go, explain: (e) => String(e) }));
setupCall({
  load: (key) => { const c = find(db.children, key); const problem = noCall(c); return problem ? v.noEventPop({ problem, admin: true, back: `chamar~${key}` }) : v.callPop(callInfo(c)); },
  send: (key, f) => { callParents(key, f); pages.staff(); },
  state: async () => null,
  sheet: { image, go, explain: (e) => String(e) },
});
document.getElementById('limpar').addEventListener('click', () => { db = empty(); save(); pages.home(); });
pages.home();
