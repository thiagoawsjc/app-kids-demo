import { html, raw } from './html.js';
import { SKILLS } from './acessos.js';
import { calendarSection, inOut } from './calendario.js';
import { eventEnd, eventOf, eventStart, eventTotals, nextEvent, opens, presences, totals } from './cultos.js';
import { TYPES, period } from './periodo.js';
import { GROUPS, agesText, roomIcon } from './salas.js';
import { MAX, PHRASES, isChanged, phrase, t, wordsOf } from './textos.js';
import { callsByEvent, sessions } from './relatorio.js';
import { LEVELS, OUTSIDE, THEMES, options, partEnd, partHours, partNow, partOf, required } from './opcoes.js';
import { ageText, formatCpf, formatWhatsapp, maskCpf, realFood, today } from './validate.js';

export const time = (d) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(d));

// Uma entrada esquecida, sem retirada, perde o efeito em 12 horas (o mesmo prazo está em firestore.rules).
export const isInside = (at) => Boolean(at) && Date.now() - at < 12 * 3600e3;
const isEntry = (p) => p.kind === 'entrada';

// Só entra quem chega de 1 hora antes até o fim de um culto cadastrado. A saída nunca depende disso.
export function noEvent(events, now = Date.now()) {
  if (eventOf(now, events)) return null;
  const next = nextEvent(now, events);
  return { title: t('erro_sem_culto'), text: t('erro_sem_culto_texto'), next: next && `Próximo culto: ${next.name}, ${eventWhen(next)}. A entrada abre às ${time(opens(next))}.`, create: true };
}
// Chamar os pais segue a mesma regra, mas vale também depois do fim enquanto a criança daquele culto não saiu.
export function noCallEvent(events, insideAt, now = Date.now()) {
  const closed = !eventOf(insideAt, events) && noEvent(events, now);
  return closed ? { ...closed, text: t('erro_sem_culto_chamar') } : null;
}
// Por que a equipe não pode confirmar esta leitura. `last` é a última retirada de hoje.
export function scanProblem(p, events, last) {
  const again = t('erro_gerar');
  const data = { crianca: p?.child };
  if (!p || !p.kind) return { title: t('erro_invalido'), text: again };
  if (p.used_at) return { title: t('erro_usado'), text: again };
  if (!p.in_time) return { title: t('erro_vencido'), text: again };
  if (isEntry(p)) return p.inside ? { title: t('erro_ja_entrou', data), text: t('erro_ja_entrou_texto') } : noEvent(events);
  if (!p.can_pickup) return { title: t('erro_sem_autorizacao'), text: t('erro_sem_autorizacao_texto') };
  if (p.inside) return null;
  return last ? { title: t('erro_ja_saiu', data), text: t('erro_ja_saiu_texto', { hora: time(last.at), pessoa: last.person_name }) }
    : { title: t('erro_nao_entrou'), text: t('erro_nao_entrou_texto', data) };
}

const roleName = (role) => t(role === 'admin' ? 'papel_admin' : role === 'staff' ? 'papel_staff' : 'papel_familia');
const badge = (role) => html`<span class="badge ${role}">${roleName(role)}</span>`;
const day = (d) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(d));

const pic = (kind, row, cls = 'pic') => row.has_photo
  ? html`<img class="${cls}" src="/foto/${kind}/${row.id}" alt="Foto de ${row.name}">`
  : html`<div class="${cls}" aria-hidden="true">${row.name[0]}</div>`;
const icon = (d) => html`<svg viewBox="0 0 24 24" aria-hidden="true">${raw(d)}</svg>`;
const ICONS = {
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM16 16h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"/>',
  now: '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>',
  manage: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
  kids: '<circle cx="8" cy="8" r="3.2"/><circle cx="17" cy="10" r="2.4"/><path d="M2.5 20c0-4 2.3-6 5.5-6s5.5 2 5.5 6M15.5 15.5c3.5-.7 6 1 6 4.5"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c0-4.5 3-7 7.5-7s7.5 2.5 7.5 7"/>',
  pencil: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13.5 6.500l4 4"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M14.5 5l-7 7 7 7"/>',
  next: '<path d="M9.5 5l7 7-7 7"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.500l3.5 2"/>',
  bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 1.500h-15z"/><path d="M10 21.300h4"/>',
  calendar: '<rect x="3.5" y="5.5" width="17" height="15" rx="3"/><path d="M3.5 10.500h17M8 3v4M16 3v4"/>',
  chart: '<path d="M4 20h16M7 16v-4M12 16V6M17 16v-7"/>',
  door: '<path d="M6 21V4h12v17M3 21h18M14.500 12v1.500"/>',
  team: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/>',
  photo: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.7"/><path d="M4 17l5-4 3 2.5 4-4 4.5 4"/>',
  chat: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9.500h8M8 12.500h5"/>',
  look: '<path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.500-2.200-.6-1.500.3-2.800 2-2.800H18c1.600 0 2.500-1.300 2.500-3 0-5-3.800-9-8.500-9z"/><path d="M8 11.500h.01M11 7.800h.01M15.500 9h.01"/>',
  family: '<circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="12" cy="14.500" r="2.200"/><path d="M2 19c0-4 2-6 5-6M22 19c0-4-2-6-5-6M8 21.500c0-2.500 1.500-3.800 4-3.800s4 1.300 4 3.800"/>',
  form: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.500 9l1.200 1.200L12 8M14.500 9.500h1.500M8.500 15l1.200 1.200L12 14M14.500 15.500h1.500"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
};
// Botões só com o símbolo. O nome fica para o leitor de tela e para quem para o dedo ou o mouse em cima.
const iconLink = (key, label, href, cls = '') => html`<a class="sym ${cls}" href="${href}" aria-label="${label}" title="${label}">${icon(ICONS[key])}</a>`;
const removeButton = (label, action, hidden) => html`<form method="post" action="${action}" data-confirm="1">${hidden}<button class="sym bad" aria-label="${label}" title="${label}">${icon(ICONS.x)}</button></form>`;
const heading = (title, back) => html`<div class="row">${iconLink('back', 'Voltar', back)}<h1 class="grow">${title}</h1></div>`;
const kidPic = (c, icon_ = c.room_icon) => html`<span class="kid">${pic('crianca', c)}${roomIcon(icon_)}</span>`;
const error = (text) => text && html`<p class="msg err" role="alert">${text}</p>`;
const logo = (s) => html`<a class="logo" href="/">${s.has_logo ? html`<img src="/marca/logo?v=${s.version}" alt="${s.church_name}">` : s.church_name}</a>`;

export function layout({ settings: s, user, title, body, login, bare, role, alerts, scripts = [] }) {
  return `<!doctype html>${html`<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | ${s.church_name}</title><link rel="stylesheet" href="/app.css"><link rel="stylesheet" href="/marca/fundo.css?v=${s.version}">
${scripts.map((src) => html`<script src="${src}" defer></script>`)}</head><body class="${login ? 'login' : ''}">
${!bare && html`<header class="banner"><div class="top">${logo(s)}<div class="side">${user?.self && html`<a class="me" href="/meus-dados">${pic('pessoa', user.self, 'pic s')}<span>Oi, ${user.self.name.split(' ')[0]}${badge(role)}</span></a>`}<div class="tools-top">${user?.self && bell(alerts)}<div class="letra" role="group" aria-label="Tamanho da letra"><button type="button" data-letra="-1" aria-label="Diminuir a letra"><span>A−</span></button><button type="button" data-letra="1" aria-label="Aumentar a letra"><span>A+</span></button></div></div></div></div></header>`}
${body}</body></html>`}`;
}

export const loginPage = ({ manual, googleClientId, baseUrl, next, message, email }) => html`<main>
<h1>${t('entrar_titulo')}</h1><p class="soft">${manual ? 'Peça um código e a equipe da igreja informa os números para você.' : 'Enviamos um código para confirmar seu e-mail.'}</p>${error(message)}
<form method="post" action="/entrar"><input type="hidden" name="next" value="${next}">
<label>Seu e-mail<input type="email" name="email" value="${email}" autocomplete="email" placeholder="nome@gmail.com" required></label>
<button>${manual ? 'Pedir código' : 'Receber código'}</button></form>
${googleClientId && html`<div id="g_id_onload" data-client_id="${googleClientId}" data-ux_mode="redirect" data-login_uri="${baseUrl}/auth/google" data-auto_prompt="false"></div>
<div class="g_id_signin" data-type="standard" data-size="large" data-text="signin_with" data-shape="pill" data-locale="pt-BR"></div>`}</main>`;

export const adminKeyPage = ({ message }) => html`<main><h1>Administração</h1><p class="soft">Entre com seu e-mail e a chave ADMIN_KEY da hospedagem.</p>${error(message)}
<form method="post" action="/entrar/chave"><label>E-mail<input type="email" name="email" required></label><label>Chave<input type="password" name="key" autocomplete="current-password" required></label><button>Entrar</button></form><a href="/entrar">Voltar</a></main>`;

export const codePage = ({ manual, action, target, hidden, message, back }) => html`<main><h1>Digite o código</h1>
<p class="soft">${manual ? `Peça os 6 números à equipe da igreja e diga o e-mail ${target}.` : `Enviamos 6 números para ${target}.`} O código vale por 10 minutos.</p>${error(message)}
<form method="post" action="${action}">${Object.entries(hidden).map(([k, v]) => html`<input type="hidden" name="${k}" value="${v}">`)}
<label>Código<input class="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required autofocus></label>
<button>Confirmar</button></form><a href="${back}">Voltar</a></main>`;

const must = (key) => required(key) && html`required`;
const free = (key) => !required(key) && html`<small>Opcional</small>`;
const photoField = (row, text, key) => html`<div class="crop" data-photo="${row?.has_photo && row.photo}"><label>${text}<small>${row?.has_photo ? row.photo_draft ? 'Foto escolhida. Envie outra só se quiser trocar.' : 'Envie outra só se quiser trocar. A foto anterior fica no histórico da igreja.' : `${t('foto_dica')}${required(key) ? '' : ' Opcional.'}`}</small><input type="file" name="photo" accept="image/jpeg,image/png,image/webp" ${!row?.has_photo && must(key)}></label>
<div class="stage" hidden><canvas width="500" height="500" tabindex="-1" role="img" aria-label="Prévia da foto. Use as setas para mover."></canvas></div>
<div class="tools" hidden><p class="soft center">Arraste a foto para centralizar o rosto no círculo.</p><label>Zoom<input type="range" min="1" max="4" step="0.01" value="1"></label></div>
<button class="alt" type="button" hidden>Ajustar foto</button><input type="hidden" name="photo_draft" value="${row?.photo_draft}"></div>`;

export const personPage = ({ person: p = {}, self, message, action, id }) => html`<main>
<div>${heading(self ? t('pessoa_eu') : id ? 'Editar responsável' : p.relation === 'Mãe' ? 'Cadastrar a mãe' : t('pessoa_novo'), '/')}<p class="soft">${self ? t('pessoa_eu_texto') : t('pessoa_texto')}</p></div>${error(message)}
<form method="post" action="${action}" enctype="multipart/form-data">
<label>${t('campo_nome')}<input name="name" value="${p.name}" maxlength="120" required></label>
<label>${t('pessoa_parentesco')}<select name="relation" required><option value="">Escolha</option>${[...new Set([...options().relations, p.relation].filter(Boolean))].map((r) => html`<option ${p.relation === r ? html`selected` : ''}>${r}</option>`)}</select></label>
<div class="two"><label>${t('pessoa_whatsapp')}${free('whatsapp')}<input name="whatsapp" type="tel" value="${p.whatsapp}" placeholder="(11) 91234-5678" ${must('whatsapp')}></label>
<label>CPF<input name="cpf" inputmode="numeric" value="${p.cpf}" placeholder="000.000.000-00" required></label></div>
${photoField(p, t('foto_pessoa'), 'person_photo')}
${!self && html`<label class="check"><input type="checkbox" name="can_pickup" value="1" ${p.can_pickup === false ? '' : html`checked`}><span>${t('pessoa_retira')}</span></label>`}
<button>Salvar</button></form>
${self && !id && html`<form method="post" action="/sair"><button class="link">Sair</button></form>`}
${id && !self && html`<form method="post" action="/responsaveis/${id}/excluir" data-confirm="Excluir este responsável?"><button class="link bad">Excluir responsável</button></form>`}
${self && id && html`<div class="row wrap"><form method="post" action="/sair"><button class="link">Sair</button></form><form method="post" action="/conta/excluir" data-confirm="Excluir sua conta e seus filhos? Não dá para desfazer."><button class="link bad">Excluir minha conta</button></form></div>`}</main>`;

export const childPage = ({ child: c = {}, message, action, id }) => html`<main>${heading(id ? 'Editar criança' : t('crianca_titulo'), '/')}${error(message)}
<form method="post" action="${action}" enctype="multipart/form-data">
<label>${t('campo_nome')}<input name="name" value="${c.name}" maxlength="120" required></label>
<label>${t('crianca_nascimento')}<small>A idade é calculada sozinha.</small><input type="date" name="birth" value="${c.birth}" max="${today()}" required></label>
<div class="two"><label>CPF${free('child_cpf')}<input name="cpf" inputmode="numeric" value="${c.cpf}" placeholder="000.000.000-00" ${must('child_cpf')}></label>
${options().rg ? html`<label>${required('rg') ? 'RG' : 'RG (se tiver)'}<input name="rg" value="${c.rg}" maxlength="20" ${must('rg')}></label>` : html`<input type="hidden" name="rg" value="${c.rg}">`}</div>
<label>${t('crianca_restricao')}<small>${required('food') ? 'Se não tiver, escreva: não tem.' : t('crianca_restricao_dica')}</small><input name="food" value="${c.food}" maxlength="200" ${must('food')}></label>
${photoField(c, t('foto_crianca'), 'child_photo')}
${!id && html`<label class="check"><input type="checkbox" name="consent" value="1" required><span>${t('autorizacao')}</span></label>`}
<button>Salvar</button></form>
${id && html`<form method="post" action="/filhos/${id}/excluir" data-confirm="Excluir o cadastro desta criança?"><button class="link bad">Excluir criança</button></form>`}</main>`;

const pushCard = (state) => ({
  desligado: html`<form method="post" action="/avisos" class="card"><p><strong>${t('avisos_titulo')}</strong><br><span class="soft">${t('avisos_texto')}</span></p><button>${t('avisos_botao')}</button></form>`,
  bloqueado: html`<p class="msg warn">${t('avisos_bloqueado')}</p>`,
  instalar: html`<p class="msg warn">${t('avisos_iphone')}</p>`,
})[state];
export const homePage = ({ user, children, people, whatsappEnabled, isStaff, notice, push }) => {
  const pickers = people.filter((p) => p.can_pickup && p.has_photo);
  return html`<main>${notice && html`<p class="msg" role="status">${notice}</p>`}
${isStaff && html`<a class="btn dark" href="/equipe">${t('inicio_equipe')}</a>`}
${whatsappEnabled && user.self.whatsapp && !user.self.whatsapp_verified_at && html`<form method="post" action="/whatsapp"><p class="msg warn">Falta confirmar seu WhatsApp ${formatWhatsapp(user.self.whatsapp)}.</p><button class="alt">Receber código no WhatsApp</button></form>`}
<div class="row"><h1 class="grow">${t('inicio_filhos')}</h1>${children.length > 0 && iconLink('plus', 'Cadastrar outra criança', '/filhos/novo', 'fill')}</div>
${children.map((c) => html`<section class="card"><div class="row">${kidPic(c)}<div class="grow"><h2>${c.name}</h2><p class="soft">${ageText(c.birth)}, ${c.room ? `Sala ${c.room}` : 'sala a definir'}</p>${c.inside && html`<p class="in">${t('inicio_dentro', { hora: time(c.inside_at) })}</p>`}</div>${iconLink('pencil', `Editar ${c.name}`, `/filhos/${c.id}`)}</div>
${!c.has_photo ? html`<p class="msg warn">${t('inicio_sem_foto')}</p>` : html`<form method="post" action="/filhos/${c.id}/qr"><input type="hidden" name="kind" value="${c.inside ? 'retirada' : 'entrada'}">
${c.inside ? html`<label>${t('inicio_quem')}<select name="person">${pickers.map((p) => html`<option value="${p.id}">${p.name}, ${p.relation.toLowerCase()}</option>`)}</select></label><button>${t('inicio_qr_retirada')}</button>` : html`<input type="hidden" name="person" value="${user.self.id}"><button>${t('inicio_qr_entrada')}</button>`}</form>`}</section>`)}
${!children.length && html`<a class="btn" href="/filhos/novo">${t('inicio_cadastrar')}</a>`}
${pushCard(push)}
<div class="row"><h2 class="grow">${t('inicio_responsaveis')}</h2>${iconLink('plus', 'Adicionar responsável', '/responsaveis/novo', 'fill')}</div>
${options().relations.includes('Mãe') && !people.some((p) => p.relation === 'Mãe') && html`<a class="msg warn" href="/responsaveis/novo/mae">${t('inicio_falta_mae')}</a>`}
<ul>${people.map((p) => html`<li class="row">${pic('pessoa', p)}<div class="grow"><h3>${p.name}</h3><p class="soft">${p.relation}, ${!p.can_pickup ? 'não pode retirar' : p.has_photo ? 'pode retirar' : 'falta a foto para poder retirar'}</p></div>${iconLink('pencil', `Editar ${p.name}`, p.is_self ? '/meus-dados' : `/responsaveis/${p.id}`)}</li>`)}</ul></main>`;
};

export const passPage = ({ pass: p }) => html`<main class="raised"><section class="card"><div class="row">${kidPic({ id: p.child_id, name: p.child, has_photo: p.has_photo, room_icon: p.room_icon })}<div><h1>${p.child}</h1><p class="soft">${ageText(p.birth)}, ${p.room ? `Sala ${p.room}` : 'sala a definir'}</p></div></div>
${p.active ? html`<img class="qr" src="/passe/${p.id}/qr.png" alt="QR Code de ${p.kind}"><p class="center">${isEntry(p) ? html`<strong>${t('passe_entrada')}</strong><br>${t('passe_entrada_texto')}` : html`<strong>${t('passe_retirada')}</strong><br>${t('passe_retirada_texto', { pessoa: p.person, parentesco: p.relation.toLowerCase() })}`}<br>${t('passe_validade')}</p>`
    : p.used_at ? html`<p class="msg" role="status">${isEntry(p) ? t('passe_entrou', { hora: time(p.used_at) }) : t('passe_saiu', { hora: time(p.used_at) })}</p>`
      : html`<p class="msg warn">${t('passe_vencido')}</p>`}</section>
${p.active && html`<button id="enviar" type="button" data-img="/passe/${p.id}/qr.png" data-text="${t('passe_mensagem', { tipo: p.kind, crianca: p.child })}">${isEntry(p) ? t('passe_enviar_entrada') : t('passe_enviar_retirada')}</button>`}
<a class="btn alt" href="/">Voltar</a></main>`;

const foodNote = (food) => realFood(food) && html`<p class="msg warn">Restrição alimentar: ${food}</p>`;
// O que a pessoa que entrou pode ver e fazer (acessos.js). O nuvem.js troca ao entrar; quem não pode não vê o botão.
let allowed = () => true;
export const setAccess = (can) => { allowed = can; };
const staffNav = (admin, here) => html`<nav class="menu">${[
  ...(allowed('qr') ? [['qr', '/equipe/camera', t('menu_qr')]] : []), ['now', '/equipe', t('menu_resumo')],
  admin ? ['manage', '/equipe/criancas', t('menu_gerenciar')] : ['kids', '/equipe/criancas', t('menu_criancas')], ['me', '/', t('menu_eu')],
].map(([key, href, label]) => html`<a href="${href}" class="${key}" ${(here === key || (key === 'kids' && here === 'manage')) ? html`aria-current="page"` : ''}>${icon(ICONS[key])}<span>${label}</span></a>`)}</nav>`;
// Tudo o que é de administrador fica dentro do Gerenciamento. O professor vê só as crianças e as salas.
const manageTop = (admin, here, notice, message, title = 'Crianças') => html`${staffNav(admin, 'manage')}${admin ? html`<h1>Gerenciamento</h1><nav class="menu three">${[
  ['criancas', 'Crianças', 'kids'], ['pais', 'Pais', 'family'], ['salas', 'Salas', 'door'], ['cadastro', 'Cadastro', 'form'], ['calendario', 'Calendário', 'calendar'], ['relatorio', 'Relatório', 'chart'], ['chamados', 'Chamados', 'bell'], ['gerenciar', 'Equipe', 'team'], ['fotos', 'Fotos', 'photo'], ['frases', 'Frases', 'chat'], ['aparencia', 'Aparência', 'look'], ['ajustes', 'Ajustes', 'gear'],
].map(([key, label, symbol]) => html`<a href="/equipe/${key}" ${here === key ? html`aria-current="page"` : ''}>${icon(ICONS[symbol])}<span>${label}</span></a>`)}</nav>` : html`<h1>${title}</h1>`}${error(message)}${notice && html`<p class="msg" role="status">${notice}</p>`}`;

export const cameraPage = ({ admin }) => html`<main>${staffNav(admin, 'qr')}<h1>Ler QR Code</h1>
<button id="abrir" type="button">Abrir a câmera</button><video id="camera" playsinline muted hidden></video><p id="aviso" class="soft" role="status"></p></main>`;

const times = (n) => (n === 1 ? '1 vez' : `${n} vezes`);
const visits = (n) => (n === 1 ? '1 presença' : `${n} presenças`);
const calls = (n) => (n === 1 ? '1 chamado' : `${n} chamados`);
// Sinal na criança: quantas vezes os pais já foram chamados e em que parte das presenças.
const calledBadge = (s) => s?.calls > 0 && html`<p><span class="badge called">Pais chamados ${times(s.calls)}${s.visits > 0 && ` (${Math.round((100 * s.first) / s.visits)}% das presenças)`}</span></p>`;
const searchBox = html`<div class="search"><label>Buscar criança<input id="busca" type="search" placeholder="Nome da criança ou dos pais" autocomplete="off"></label><p id="achados" class="soft" role="status" hidden></p></div>`;
const parentsLine = html`<p class="soft parents" hidden></p>`;
// Sininho do topo: verde com os avisos ligados neste aparelho; amarelo piscando quando falta ativar.
const bell = (state) => (state === 'ligado' ? html`<span class="bell on" role="img" aria-label="${t('avisos_ligado')}" title="${t('avisos_ligado')}">${icon(ICONS.bell)}</span>`
  : state === 'desligado' ? html`<form method="post" action="/avisos"><button class="bell off" aria-label="${t('avisos_botao')}" title="${t('avisos_botao')}">${icon(ICONS.bell)}</button></form>`
    : state && html`<a class="bell off" href="/" aria-label="${t('avisos_botao')}" title="${t('avisos_botao')}">${icon(ICONS.bell)}</a>`);
// Etiqueta do chamado: amarela para chamar, vermelha sem resposta, verde quando o responsável respondeu. Só abre a tela de chamar com a criança no Kids.
function callTag(call, child, inside) {
  if (!allowed('call')) return '';
  const [kind, text] = !call ? ['call', 'Chamar'] : call.seen_at ? ['yes', 'Respondeu'] : ['wait', 'Sem resposta'];
  return inside ? html`<a class="tag ${kind}" href="/equipe/chamar/${child.id}" aria-label="Chamar o responsável de ${child.name}: ${text}">${text}</a>` : html`<span class="tag ${kind}">${text}</span>`;
}
const roomName = (name) => (name ? `Sala ${name}` : 'Sala a definir');
const roomAges = (r) => r && agesText(r) && html` <span class="ages-of">${agesText(r)}</span>`;
const roomTitle = (rooms, name) => { const r = rooms.find((x) => x.name === name); return html`${roomIcon(r?.icon)}<span>${roomName(name)}${roomAges(r)}</span>`; };
// `inside`: crianças que entraram e ainda não saíram, com o nome da sala e o chamado aberto, se houver.
// `detail` diz a sala de cada criança e o nome de quem confirmou cada leitura.
function movesByRoom(pickups, rooms, detail) {
  const kids = new Map();
  for (const k of [...pickups].sort((a, b) => a.at - b.at)) kids.set(k.child_id, [...(kids.get(k.child_id) || []), k]);
  const list = [...kids].map(([id, moves]) => [detail.room(id) || null, [moves[0].child, moves]]).sort((a, b) => a[1][0].localeCompare(b[1][0], 'pt-BR'));
  return [...rooms.map((r) => r.name), null].map((name) => [name, list.filter(([room]) => room === name).map(([, kid]) => kid)]).filter(([, found]) => found.length);
}
const eventWhen = (e) => `${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: '2-digit' }).format(eventStart(e)).replace('-feira', '')}, ${e.from} às ${e.to}`;
const eventRows = (list, events, visited, when = true) => html`<ul class="rooms events">${list.map((e) => { const s = eventTotals(e, events, visited); return html`<li><a href="/equipe/culto/${e.id}"><strong>${e.name}</strong><br><small class="soft">${when ? eventWhen(e) : `${e.from} às ${e.to}`}</small></a><span class="${s.entered ? '' : 'soft'}">${s.entered ? inOut(s.entered, s.out) : 'nenhuma criança'}</span></li>`; })}</ul>`;
const addEvent = (admin) => admin && iconLink('plus', 'Adicionar culto', '/equipe/culto/novo', 'fill');
// Hoje, separado por período do dia.
function todayByPart(pickups) {
  const visited = presences(pickups);
  const parts = options().parts.map((p, i) => ({ ...p, i, ...totals(visited.filter((x) => partAt(x.at) === i)) }));
  const now = partNow(minutes(Date.now()));
  const outside = totals(visited.filter((x) => partAt(x.at) < 0));
  return html`<h2>Hoje, por período</h2><ul class="rooms">${parts.map((p) => html`<li><span><strong>${p.name}</strong>${p.i === now && html` <span class="ages-of">agora</span>`}<br><small class="soft">${partHours(p.i)}</small></span><span class="${p.entered ? '' : 'soft'}">${p.entered ? inOut(p.entered, p.out) : 'nenhuma criança'}</span></li>`)}${outside.entered > 0 && html`<li><strong>${OUTSIDE}</strong><span>${inOut(outside.entered, outside.out)}</span></li>`}</ul>`;
}
// Uma entrada ou saída em linhas curtas: quando, de que forma e quem. `manual` só existe quando foi liberada pelo administrador.
const moveCard = (k, staff, when = time) => {
  const person = `${k.person_name}${k.relation && `, ${k.relation.toLowerCase()}`}`;
  const lines = [['Forma', k.manual ? 'Administrador, sem QR Code' : 'QR Code'], ...(isEntry(k) ? [['Recebeu', staff(k.by)], k.manual && ['Trouxe', person]] : [['Deu a baixa', staff(k.by)], ['Retirou', person]])].filter(Boolean);
  return html`<div class="move"><p><span class="${isEntry(k) ? 'came' : 'left'}">${isEntry(k) ? 'Entrou' : 'Saiu'}</span> <strong>${when(k.at)}</strong></p><dl>${lines.map(([label, value]) => html`<dt>${label}</dt><dd>${value}</dd>`)}</dl></div>`;
};
const leftToday = ({ inside, pickups }) => new Set(pickups.filter((k) => !isEntry(k) && !inside.some((c) => c.id === k.child_id)).map((k) => k.child_id)).size;
const facts = (entered, out) => html`<div class="facts three"><div>${t('resumo_entraram')}<strong>${entered}</strong></div><div>${t('resumo_sairam')}<strong>${out}</strong></div><div>${t('resumo_faltam')}<strong>${entered - out}</strong></div></div>`;
export const dayFacts = (day) => allowed('report') && facts(day.inside.length + leftToday(day), leftToday(day));
// O nome abre a ficha da criança (tela.js). Quem não vê o histórico vê só o nome.
const kidLink = (id, name) => (allowed('report') ? html`<a class="kid-name" href="/equipe/historico/${id}">${name}</a>` : html`<strong>${name}</strong>`);
// Uma criança que está na sala agora, com os botões de chamar e de dar saída.
const kidNow = (c, admin) => html`<li class="row" data-child="${c.id}" data-name="${c.name}">${pic('crianca', c)}<div class="grow">${kidLink(c.id, c.name)}<p class="soft">Desde ${time(c.inside_at)}${realFood(c.food) && `. Restrição: ${c.food}`}</p>${parentsLine}${calledBadge(c.stats)}${c.call && html`<p class="${c.call.seen_at ? 'in' : 'soft'}">${c.call.seen_at ? `Responsável respondeu às ${time(c.call.seen_at)}` : `Responsável chamado às ${time(c.call.at)}`}</p>`}${admin && html`<a class="mini out" href="/equipe/saida/${c.id}" aria-label="Dar saída de ${c.name}">Dar saída</a>`}</div>${callTag(c.call, c, true)}</li>`;
const unanswered = (list) => list.some((c) => c.call && !c.call.seen_at) && html`<span class="dot">sem resposta</span>`;
// As salas com quem está agora e, depois, quem já saiu (`gone`, só no culto de hoje).
function roomsNow({ key, inside, gone = [], rooms, admin, openRooms, empty = true }) {
  return html`<div class="room-list">${[...rooms.map((r) => r.name), null].map((name) => ({ name, here: inside.filter((c) => (c.room || null) === name), left: gone.find((r) => r.name === name)?.kids || [] }))
    .filter((r) => r.here.length || r.left.length || (empty && r.name)).map(({ name, here, left }) => {
      const id = `${key} ${name || ''}`;
      const head = html`<span class="named">${roomTitle(rooms, name)}</span><span class="end">${unanswered(here)}<span class="${here.length || left.length ? '' : 'soft'}">${count(here.length + left.length)}</span>${left.length > 0 && html`<small class="soft">${left.length} já ${left.length === 1 ? 'saiu' : 'saíram'}</small>`}</span>`;
      return here.length || left.length ? html`<details class="room-fold" data-group data-sala="${id}" ${openRooms?.has(id) && html`open`}><summary>${head}</summary><ul>${here.map((c) => kidNow(c, admin))}${left.map(reportKid)}</ul></details>` : html`<div class="room-fold empty">${head}</div>`;
    })}</div>`;
}
const todayEvent = (at, events) => { const e = eventOf(at, events); return e?.day === today() ? e : null; };
// O cartão do culto de hoje: quem está na sala vem do que já foi lido; quem saiu e os chamados chegam ao abrir (`detail`).
export function todayBody(e, { inside, rooms, pickups, detail, events, admin, openRooms }) {
  const here = inside.filter((c) => todayEvent(c.inside_at, events)?.id === e.id);
  const session = detail && sessions({ moves: pickups, calls: detail.log || [], events, rooms, room: detail.room, start: 0, end: Infinity, coming: true }).find((x) => x.key === e.id);
  const now = new Set(here.map((c) => c.id));
  const gone = (session?.rooms || []).map((x) => ({ ...x, kids: x.kids.filter((c) => !now.has(c.id)) }));
  const total = here.length + gone.reduce((n, x) => n + x.kids.length, 0);
  return html`<div class="row"><p class="grow">${count(detail ? total : here.length)}${session?.calls > 0 && html` ${callBadge(session.calls)}`}</p>${admin && html`${Date.now() < eventEnd(e) && html`<a class="mini in" href="/equipe/criancas">Dar entrada</a>`}${iconLink('pencil', `Editar ${e.name}`, `/equipe/culto/${e.id}/editar`)}`}</div>
${roomsNow({ key: e.id, inside: here, gone, rooms, admin, openRooms })}${!detail && html`<p class="soft" role="status">Carregando…</p>`}`;
}
export function daySection({ inside, rooms, pickups, detail, open, admin, openRooms, events }) {
  const left = leftToday({ inside, pickups });
  const total = inside.length + left;
  const report = allowed('report');
  const others = report ? inside.filter((c) => !todayEvent(c.inside_at, events)) : inside; // quem vê os cultos encontra as salas dentro do culto de hoje
  return html`${report && todayByPart(pickups)}
${(!report || others.length > 0) && html`<h2>${report ? 'Ainda no Kids, fora dos cultos de hoje' : t('resumo_salas')}</h2>${roomsNow({ key: 'fora', inside: others, rooms, admin, openRooms, empty: !report })}`}
${report && html`<details class="card" id="movimento" ${open ? html`open` : ''}><summary><h2>${t('resumo_movimento')}</h2><span class="soft">${total ? `${count(total)} entrou, ${left} saiu. Toque para ver por sala.`.replace(/(crianças) entrou/, '$1 entraram').replace(/(\d+) saiu/, (all, n) => (n === '1' ? all : `${n} saíram`)) : 'Nenhuma entrada ou retirada ainda.'}</span></summary>
${!detail ? total > 0 && html`<p class="soft" role="status">Carregando…</p>` : movesByRoom(pickups, rooms, detail).map(([name, kids]) => html`<section class="stack" data-group><h3 class="named">${roomTitle(rooms, name)}</h3><ul>${kids.map(([child, moves]) => html`<li data-child="${moves[0].child_id}" class="moves" data-name="${child}"><h4>${kidLink(moves[0].child_id, child)}</h4>${moves.map((k) => moveCard(k, detail.staff))}</li>`)}</ul></section>`)}</details>`}`;
}
// Os próximos cultos, os de hoje e os últimos. Ao tocar em um, o app busca as salas e as crianças dele (sessionBody).
const eventCount = (e, { events, pickups, inside }) => {
  const x = eventTotals(e, events, presences(pickups));
  const here = inside.filter((c) => todayEvent(c.inside_at, events)?.id === e.id);
  return html`${unanswered(here)}${here.length > 0 && Date.now() >= eventEnd(e) && html`<span class="dot">${here.length} ainda na sala</span>`}<span>${x.entered ? inOut(x.entered, x.out) : 'nenhuma criança'}</span>`;
};
function eventFolds(day) {
  const { events, pickups, admin } = day;
  const now = today();
  const near = [...events.filter((e) => e.day > now).slice(0, 2), ...events.filter((e) => e.day === now), ...events.filter((e) => e.day < now).slice(-4)].reverse();
  const sorted = [...near].sort((a, b) => (b.day === now) - (a.day === now) || (b.day > now) - (a.day > now) || (a.day > now ? eventStart(a) - eventStart(b) : eventStart(b) - eventStart(a)));
  return html`<div class="row"><h2 class="grow">Cultos</h2>${addEvent(admin)}</div>${sorted.length ? html`<div class="room-list report">${sorted.map((e) => html`<details class="room-fold${e.day === now ? ' is-today' : ''}" ${e.day === now && html`data-group`} data-chave="culto ${e.id}" data-culto="${e.id}"><summary><span class="grow"><strong>${e.name}</strong>${e.day >= now && html` <span class="ages-of">${e.day === now ? 'hoje' : 'próximo'}</span>`}<br><small class="soft">${eventWhen(e)}</small></span>${e.day === now && html`<span class="end soft" data-conta="${e.id}">${eventCount(e, day)}</span>`}</summary><div>${e.day === now ? todayBody(e, day) : html`<p class="soft" role="status">Carregando…</p>`}</div></details>`)}</div><p><a href="/equipe/calendario">Ver todos os cultos</a></p>` : html`<p class="soft">Nenhum culto cadastrado.</p>`}`;
}
// O que muda sozinho nos cartões dos cultos de hoje: a contagem e as salas.
export const todayCards = (day) => (allowed('report') ? day.events.filter((e) => e.day === today()).map((e) => ({ id: e.id, count: eventCount(e, day), body: todayBody(e, day) })) : []);
const dayField = (value) => html`<label class="pick-day">Ver o resumo do dia<input type="date" id="dia" value="${value}" required></label>`;
export const dayPage = ({ admin, notice, ...day }) => html`<main>${staffNav(admin, 'now')}${notice && html`<p class="msg" role="status">${notice}</p>`}<div class="row"><h1 class="grow">${t('resumo_titulo')}</h1>${allowed('report') && html`${iconLink('calendar', 'Calendário', '/equipe/calendario')}${iconLink('chart', 'Relatório de presenças', '/equipe/relatorio')}`}</div>${allowed('report') && html`${dayField(today())}<div id="totais">${dayFacts(day)}</div><div id="cultos" class="stack">${eventFolds({ ...day, admin })}</div>`}${searchBox}<div id="agora" class="stack">${daySection({ ...day, admin })}</div></main>`;
// O resumo de outro dia: os cultos dele, com as salas e as crianças.
export const pastPage = ({ admin, day: value, list, rooms }) => {
  const visits = list.flatMap((s) => s.rooms.flatMap((r) => r.kids));
  const kids = new Map(visits.map((c) => [c.id, false]));
  for (const c of visits.reverse()) if (c.visits.length) kids.set(c.id, Boolean(c.visits.at(-1).out));
  const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: '2-digit', month: '2-digit' }).format(new Date(`${value}T00:00:00Z`));
  return html`<main>${staffNav(admin, 'now')}${heading('Resumo do dia', '/equipe')}${dayField(value)}<h2>${date[0].toUpperCase()}${date.slice(1)}</h2>${facts(kids.size, [...kids.values()].filter(Boolean).length)}
${list.length ? html`<div class="room-list report">${list.map((s) => sessionFold(s, rooms))}</div>` : html`<p class="soft">Nenhum culto cadastrado e nenhuma criança neste dia.</p>`}<a class="btn alt" href="/equipe">Voltar para hoje</a></main>`;
};

// Entrada e saída sem QR Code: só o administrador, e fica registrado com o nome de quem liberou.
export const NOT_TOLD = 'Pessoa não informada';
export const manualPage = ({ kind, child: c, people }) => { const entry = kind === 'entrada'; return html`<main>${staffNav(true, 'now')}${heading(entry ? 'Dar entrada' : 'Dar saída', entry ? '/equipe/criancas' : '/equipe')}
<div class="row">${kidPic(c)}<div><h3>${c.name}</h3><p class="soft">${roomName(c.room)}${!entry && `, desde ${time(c.inside_at)}`}</p></div></div>${foodNote(c.food)}
<p class="msg warn">Use só quando não der para ler o QR Code. Confira quem está ${entry ? 'trazendo' : 'levando'} a criança.</p>
<form method="post" action="/equipe/${entry ? 'entrada' : 'saida'}/${c.id}"><label>${entry ? 'Quem trouxe a criança' : 'Quem levou a criança'}<select name="person" required><option value="">Escolha</option>${people.map((p) => html`<option value="${p.id}">${p.name}, ${p.relation.toLowerCase()}</option>`)}<option value="outra">${NOT_TOLD}</option></select></label>
<p class="soft">Fica registrado o seu nome, o dia, a hora e que foi liberado pelo administrador.</p><button class="${entry ? 'in' : 'out'}">${entry ? 'Confirmar entrada' : 'Confirmar saída'}</button></form></main>`; };

export const callState = (call) => (call.seen_at ? `O responsável respondeu às ${time(call.seen_at)}: está a caminho.` : `Aviso enviado no app às ${time(call.at)}. Ainda sem resposta.`);
// No computador abre direto o WhatsApp Web; no celular, o aplicativo. Quem envia é a pessoa da equipe, pelo WhatsApp dela.
function whatsappButton(phone, text, label) {
  const mobile = /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
  const href = mobile ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : `https://web.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;
  return html`<a class="btn" target="_blank" rel="noopener" href="${href}">${label || (mobile ? 'Abrir WhatsApp com a mensagem pronta' : 'Abrir WhatsApp Web com a mensagem pronta')}</a>`;
}

export const callPage = ({ admin, child: c, person: p, call, church, message, sent }) => html`<main>${staffNav(admin, 'now')}${heading('Chamar responsável', '/equipe')}${error(message)}
<div class="row">${kidPic(c)}<div><h3>${c.name}</h3><p class="soft">${roomName(c.room)}</p>${calledBadge(c.stats)}</div></div>
<div class="row">${pic('pessoa', p)}<div><h3>${p.name}</h3><p class="soft">${p.relation}, ${p.whatsapp ? formatWhatsapp(p.whatsapp) : 'sem WhatsApp no cadastro'}</p></div></div>
${call && html`<section class="card"><p>${call.reason}<br><span class="soft">Quem chamou: ${call.by_name}</span></p><p id="visto" class="msg" role="status">${callState(call)}</p>
<p class="soft">${sent > 0 ? 'A notificação foi enviada ao celular da família. Se ninguém responder, mande também pelo WhatsApp:' : 'O aviso só aparece com o app aberto no celular da família. Mande também pelo WhatsApp:'}</p>
${p.whatsapp && whatsappButton(p.whatsapp, t('whatsapp', { responsavel: p.name.split(' ')[0], igreja: church, crianca: c.name, sala: c.room ? `sala ${c.room}` : 'sala do Kids', motivo: call.reason, equipe: call.by_name }))}</section>`}
<form method="post" action="/equipe/chamar/${c.id}"><label>Motivo<select name="reason">${options().reasons.map((r) => html`<option>${r}</option>`)}</select></label><label>Detalhe (se quiser)<input name="detail" maxlength="200"></label>
<button class="${call ? 'alt' : ''}">${call ? 'Chamar de novo' : 'Chamar'}</button></form></main>`;

// A foto de hoje e as 3 anteriores, para a equipe comparar com quem está na frente.
const recent = (kind, id, name, has_photo, old) => old?.length > 0 && html`<div class="stack"><strong>Últimas fotos de ${name.split(' ')[0]}</strong><div class="photos"><figure>${pic(kind, { id, name, has_photo })}<figcaption>Atual</figcaption></figure>${old.map((h) => html`<figure>${pic('historico', { ...h, name, has_photo: true })}<figcaption>Até ${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date(h.at))}</figcaption></figure>`)}</div></div>`;

// `back` é para onde o administrador volta depois de criar o culto: ler~código, entrada~criança ou chamar~criança.
const problemText = (problem, admin, back) => html`<h1>${problem.title}</h1><p>${problem.text}</p>${problem.next && html`<p class="msg">${problem.next}</p>`}${problem.create && (admin
  ? html`<a class="btn" href="/equipe/culto/novo/${back}">Criar culto agora</a>` : html`<p>Peça ao administrador para criar o culto.</p>`)}`;
export const noEventPage = ({ problem, admin, title, up, back }) => html`<main>${staffNav(admin, 'now')}${heading(title, up)}${problemText(problem, admin, back)}</main>`;
export const resultPage = ({ pass: p, problem, admin }) => problem
  ? html`<div class="status no" role="alert">${t('ler_nao')}</div><main>${problemText(problem, admin, `ler~${p?.id}`)}<a class="btn${problem.create && admin ? ' alt' : ''}" href="/equipe/camera">Ler outro QR Code</a></main>`
  : html`<div class="status ${isEntry(p) ? 'entry' : ''}">${isEntry(p) ? t('ler_entrada') : t('ler_retirada')}</div>${pic('crianca', { id: p.child_id, name: p.child, has_photo: p.child_photo }, 'hero')}<main><h1>${p.child}</h1>
<div class="facts"><div>Sala<strong class="named">${roomIcon(p.room_icon)}${p.room || 'A definir'}</strong></div><div>Idade<strong>${ageText(p.birth)}</strong></div></div>${calledBadge(p.stats)}${foodNote(p.food)}
${recent('crianca', p.child_id, p.child, p.child_photo, p.child_old)}
<div class="row">${pic('pessoa', { id: p.person_id, name: p.person, has_photo: p.person_photo })}<div>${isEntry(p) ? 'Responsável pelo cadastro' : 'Quem vai retirar'}<h3>${p.person}, ${p.relation.toLowerCase()}</h3><span class="soft">CPF ${p.cpf_mask || maskCpf(p.cpf)}</span></div></div>
${recent('pessoa', p.person_id, p.person, p.person_photo, p.person_old)}
<form method="post" action="/equipe/confirmar/${p.id}"><button class="dark">${isEntry(p) ? t('ler_botao_entrada') : t('ler_botao_retirada')}</button></form><a href="/equipe">Cancelar</a></main>`;

const count = (n) => (n === 1 ? '1 criança' : `${n || 'Nenhuma'} ${n ? 'crianças' : 'criança'}`);
export const roomsPage = ({ children, rooms, notice }) => html`<main>${manageTop(true, 'salas', notice)}
<div class="row"><h2 class="grow">Salas</h2>${iconLink('plus', 'Adicionar sala', '/equipe/sala/nova', 'fill')}</div>
${rooms.length ? html`<ul>${rooms.map((r) => html`<li class="row room">${roomIcon(r.icon, 'big') || html`<span class="sala big none" aria-hidden="true">${r.name[0]}</span>`}<div class="grow"><strong>${r.name}</strong>${roomAges(r) || html` <a class="ages-of none" href="/equipe/sala/${r.id}">Colocar idade</a>`}<p class="soft">${count(children.filter((c) => c.room === r.name).length).toLowerCase()}</p></div>${iconLink('pencil', `Editar sala ${r.name}`, `/equipe/sala/${r.id}`)}${removeButton(`Remover sala ${r.name}`, `/equipe/salas/${r.id}/excluir`)}</li>`)}</ul>` : html`<p class="soft">Nenhuma sala ainda.</p>`}
<div class="row"><h2 class="grow">Períodos</h2>${iconLink('plus', 'Adicionar período', '/equipe/periodo/novo', 'fill')}</div>
<ul>${options().parts.map((p, i) => html`<li class="row part"><div class="grow"><strong>${p.name}</strong><p class="soft">${partHours(i)}</p></div>${iconLink('pencil', `Editar período ${p.name}`, `/equipe/periodo/${i}`)}${options().parts.length > 1 && removeButton(`Remover período ${p.name}`, `/equipe/periodos/${i}/excluir`)}</li>`)}</ul></main>`;

export const childrenPage = ({ admin, children, rooms, notice }) => html`<main>${manageTop(admin, 'criancas', notice)}
${admin && html`<h2>Crianças</h2>`}${children.length > 0 && html`<div class="per-room" role="group" aria-label="Mostrar só uma sala"><button type="button" data-filtro="" aria-pressed="true">Todas <strong>${children.length}</strong></button>${[...rooms, null].map((r) => [r, children.filter((c) => (c.room || null) === (r?.name || null)).length]).filter(([r, n]) => r || n).map(([r, n]) => html`<button type="button" data-filtro="${r ? r.name : '-'}" aria-pressed="false">${roomIcon(r?.icon)}${r ? r.name : 'Sem sala'} <strong>${n}</strong></button>`)}</div>${searchBox}`}
${children.map((c) => html`<section class="card kid-card" data-na-sala="${c.room || '-'}" data-child="${c.id}" data-name="${c.name}"><div class="row">${kidPic(c)}<div class="grow"><h3>${c.name}</h3><p class="soft">${ageText(c.birth)}</p>${parentsLine}${calledBadge(c.stats)}</div>${allowed('report') && iconLink('clock', `Histórico de ${c.name}`, `/equipe/historico/${c.id}`)}</div>${foodNote(c.food)}
${allowed('room') ? html`<div class="row"><form class="grow" method="post" action="/equipe/criancas/${c.id}/sala"><label><span>Sala</span><select name="room" data-auto><option value="">${!c.room_id && c.room ? `${c.room} (idade)` : 'Pela idade'}</option>${rooms.map((r) => html`<option value="${r.id}" ${r.id === c.room_id ? html`selected` : ''}>${r.name}</option>`)}</select></label></form>${admin && (c.inside ? html`<a class="mini out" href="/equipe/saida/${c.id}">Dar saída</a>` : html`<a class="mini in" href="/equipe/entrada/${c.id}">Dar entrada</a>`)}</div>` : html`<p class="soft">${roomName(c.room)}</p>`}</section>`)}
${!children.length && html`<p class="soft">Nenhuma criança cadastrada ainda.</p>`}</main>`;

// Uma família por cartão: quem fez o cadastro, os outros responsáveis e, abaixo, os filhos.
// O aviso é do aparelho de quem fez o cadastro. Sem ele ativo, a equipe pode cobrar pelo WhatsApp.
const alertTag = (on) => html`<span class="tag ${on ? 'yes' : 'call'}">${on ? 'Aviso ativo' : 'Sem aviso'}</span>`;
export const parentsPage = ({ families, alerts, church, link }) => html`<main>${manageTop(true, 'pais')}
<h2>Pais cadastrados: ${families.length}</h2>${families.length > 0 && html`<p class="soft">Com aviso ativo: ${families.filter((f) => alerts.has(f.uid)).length} de ${families.length}</p>`}${families.length > 0 && html`<label>Buscar<input type="search" id="busca-pais" placeholder="Nome dos pais ou da criança" autocomplete="off"></label><label class="check"><input type="checkbox" id="sem-aviso"><span>Mostrar só quem está sem aviso</span></label><p class="soft" id="achados-pais" role="status" hidden></p>`}
${families.map(({ uid, people, children }) => html`<section class="card" data-aviso="${alerts.has(uid) ? 'sim' : 'nao'}" data-familia="${[...people, ...children].map((x) => x.name).join(' ')}">
${people.map((p) => html`<div class="row">${pic('pessoa', p, p.is_self ? 'pic' : 'pic s')}<div class="grow">${p.is_self ? html`<h3>${p.name}</h3>` : html`<strong>${p.name}</strong>`}<p class="soft">${p.relation}${p.whatsapp && html`<br><span class="phone">${formatWhatsapp(p.whatsapp)}</span>`}</p></div>${p.is_self && alertTag(alerts.has(uid))}</div>${p.is_self && p.whatsapp && !alerts.has(uid) && whatsappButton(p.whatsapp, t('cobrar_aviso', { responsavel: p.name.split(' ')[0], igreja: church, link }), 'Pedir para ativar pelo WhatsApp')}`)}
<div class="kids"><strong>${children.length ? children.length === 1 ? '1 filho cadastrado' : `${children.length} filhos cadastrados` : 'Nenhum filho cadastrado'}</strong>${children.map((c) => html`<a class="row" href="/equipe/historico/${c.id}">${pic('crianca', c)}<span class="grow"><strong>${c.name}</strong><br><span class="soft">${ageText(c.birth)}</span></span></a>`)}</div></section>`)}
${!families.length && html`<p class="soft">Nenhum responsável cadastrado ainda.</p>`}</main>`;

const area = (name, value, rows, extra = '') => html`<textarea name="${name}" rows="${rows}" ${extra}>${value}</textarea>`;
export const settingsPage = ({ settings: s, message, notice }) => {
  const o = options();
  return html`<main>${manageTop(true, 'ajustes', notice, message)}
<form method="post" action="/equipe/ajustes"><label>Nome que aparece no app<input name="church_name" value="${s.church_name}" maxlength="60" required></label>
<label>Motivos para chamar os pais<small>Um em cada linha.</small>${area('reasons', o.reasons.join('\n'), Math.max(4, o.reasons.length + 1), html`required`)}</label>
<label>Parentescos<small>Um em cada linha.</small>${area('relations', o.relations.join('\n'), Math.max(4, o.relations.length + 1), html`required`)}</label>
<button>Salvar</button></form>
<h2>Também dá para editar</h2><ul class="rooms">${[['salas', 'Salas, idades, períodos e horários'], ['cadastro', 'Campos obrigatórios do cadastro'], ['gerenciar', 'Equipe e acessos'], ['frases', 'Frases e mensagens'], ['aparencia', 'Logotipo, fundo e cores']].map(([key, text]) => html`<li><a href="/equipe/${key}">${text}</a></li>`)}</ul></main>`;
};

const FIELDS = [
  ['Responsáveis', 'Nome, parentesco e CPF são sempre obrigatórios.', [['whatsapp', 'WhatsApp', 'Sem ele, não dá para chamar pelo WhatsApp.'], ['person_photo', 'Foto do rosto', 'É ela que a equipe confere na retirada.']]],
  ['Crianças', 'Nome e nascimento são sempre obrigatórios.', [['child_cpf', 'CPF'], ['rg', 'RG'], ['food', 'Restrição alimentar'], ['child_photo', 'Foto da criança']]],
];
export const requiredPage = ({ notice }) => html`<main>${manageTop(true, 'cadastro', notice)}
<h2>Campos obrigatórios</h2><p class="soft">Marcado é obrigatório. Desmarcado, a família pode deixar em branco.</p>
<form method="post" action="/equipe/cadastro">${FIELDS.map(([title, always, fields]) => html`<fieldset><legend>${title}</legend><p class="soft">${always}</p>${fields.map(([key, label, tip]) => html`<label class="check"><input type="checkbox" name="${key}" value="1" ${required(key) && html`checked`}><span>${label}${tip && html`<small>${tip}</small>`}</span></label>`)}</fieldset>`)}
<label class="check"><input type="checkbox" name="ask_rg" value="1" ${options().rg && html`checked`}><span>Mostrar o campo RG<small>Se estiver obrigatório, ele sempre aparece.</small></span></label><button>Salvar</button></form></main>`;
export const partPage = ({ index, message, draft }) => {
  const p = draft || options().parts[index];
  return html`<main>${staffNav(true, 'manage')}${heading(index >= 0 ? 'Editar período' : 'Novo período', '/equipe/salas')}${error(message)}
<form method="post" action="/equipe/periodos${index >= 0 && `/${index}`}"><label>Nome do período<input name="name" value="${p?.name}" maxlength="30" placeholder="Culto da manhã" required></label>
<div class="two"><label>Começa às<input type="time" name="from" value="${p?.from}" required></label><label>Termina às<input type="time" name="to" value="${draft ? draft.to : p && partEnd(index)}" required></label></div>
<p class="soft">Vale a hora da entrada da criança. Quem chega até 1 hora antes também conta neste período.</p><button>Salvar</button></form></main>`;
};

export const lookPage = ({ settings: s, message, notice }) => html`<main>${manageTop(true, 'aparencia', notice, message)}
<form method="post" action="/equipe/aparencia" enctype="multipart/form-data">
<fieldset><legend>Cores do app</legend><div class="pick">${Object.entries(THEMES).map(([key, [name, c]]) => html`<label><input type="radio" name="theme" value="${key}" ${options().theme === key ? html`checked` : ''}><span class="swatch" aria-hidden="true">${[c.navy, c.sun, c.blue].map((x) => html`<i style="background:${x}"></i>`)}</span><span>${name}</span></label>`)}</div></fieldset>
<label>Logotipo<small>PNG ou JPG, até 8 MB.</small><input type="file" name="logo" accept="image/jpeg,image/png,image/webp"></label>
<label>Banner de fundo<small>Imagem deitada. Sem banner, aparece o desenho da igrejinha.</small><input type="file" name="banner" accept="image/jpeg,image/png,image/webp"></label>
${s.has_banner && html`<label class="check"><input type="checkbox" name="remove_banner" value="1"><span>Voltar para o desenho da igrejinha</span></label>`}<button>Salvar</button></form></main>`;

// Cada grupo abre e salva sozinho. `draft` devolve o que a pessoa digitou quando algo não passou na conferência.
const phraseField = ([key, [label, original, more]], draft) => {
  const value = draft?.[key] ?? phrase(key);
  const accepts = wordsOf(key);
  return html`<div class="phrase"><label>${label}${isChanged(key) && html` <span class="badge">Mudada</span>`}${accepts.length > 0 && html`<small>O app preenche: ${accepts.map((w) => `{${w}}`).join(' ')}</small>`}
<textarea name="${key}" rows="${Math.min(8, Math.ceil(value.length / 34) || 1)}" maxlength="${MAX}" placeholder="${original}">${value}</textarea></label>
${more?.ideas && html`<details><summary>Outras ideias</summary><div class="stack">${[original, ...more.ideas].map((text) => html`<button type="button" class="idea" data-ideia="${key}">${text}</button>`)}</div></details>`}</div>`;
};
export const phrasesPage = ({ open, draft, message, notice }) => html`<main>${manageTop(true, 'frases', notice, message)}
<p class="soft">Toque em um grupo para mudar as frases. Se apagar uma frase inteira, volta a original.</p>
${PHRASES.map(([id, name, items]) => html`<details class="card" ${id === open ? html`open` : ''}><summary><h2>${name}</h2><span class="soft">${Object.keys(items).length} frases${((n) => n > 0 && `, ${n} ${n === 1 ? 'mudada' : 'mudadas'}`)(Object.keys(items).filter(isChanged).length)}</span></summary>
<form method="post" action="/equipe/frases/${id}">${Object.entries(items).map((item) => phraseField(item, id === open && draft))}<button>Salvar</button></form></details>`)}</main>`;

// Todos os chamados do mês, do mais novo para o mais antigo. `who` mostra só os de uma pessoa da equipe.
const dayName = (at) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: '2-digit' }).format(new Date(at));
const minutes = (at) => { const [h, m] = time(at).split(':').map(Number); return h * 60 + m; };
const partAt = (at) => partOf(minutes(at));
// Resposta rápida: já houve chamado hoje, e em qual culto?
function todayCalls(called, groups, events) {
  const total = called.filter((k) => k.at >= period('dia', Date.now()).start).length;
  const held = events.filter((e) => e.day === today()).map((e) => ({ e, n: groups.find((g) => g.key === e.id)?.calls.length || 0 }));
  const others = total - held.reduce((sum, x) => sum + x.n, 0);
  return html`<section class="card today" id="hoje"><div class="row"><h2 class="grow">Chamados hoje</h2><strong class="when">${total}</strong></div>
<ul class="rooms">${held.map(({ e, n }) => html`<li><span><strong>${e.name}</strong>${eventOf(Date.now(), events)?.id === e.id && html` <span class="ages-of">agora</span>`}<br><small class="soft">${e.from} às ${e.to}</small></span><span class="${n ? '' : 'soft'}">${n ? calls(n) : 'nenhum chamado'}</span></li>`)}${others > 0 && html`<li><strong>${NO_EVENT}</strong><span>${calls(others)}</span></li>`}</ul>
${!held.length && html`<p class="soft">Nenhum culto hoje.</p>`}</section>`;
}
const NO_EVENT = 'Sem culto cadastrado';
// Só o administrador vê; a regra do banco também só aceita dele.
const removeCall = (k) => removeButton(`Excluir chamado de ${k.child || ''} às ${time(k.at)}`, `/equipe/chamados/${k.id}/excluir`);

export function callsPage({ offset, label, called, moves, events, who, notice }) {
  const people = new Map();
  for (const k of called) people.set(k.by, { name: people.get(k.by)?.name || k.by_name, n: (people.get(k.by)?.n || 0) + 1 });
  const shown = called.filter((k) => !who || k.by === who);
  const groups = callsByEvent({ moves, calls: shown, events });
  const link = (id) => `/equipe/chamados/${offset}${id ? `/${id}` : ''}`;
  return html`<main>${manageTop(true, 'chamados', notice)}
${offset === 0 && todayCalls(called, callsByEvent({ moves, calls: called, events }), events)}
<div class="row">${iconLink('back', 'Anterior', `/equipe/chamados/${offset - 1}`)}<h2 class="grow center">${label}</h2>${offset < 0 ? iconLink('next', 'Próximo', `/equipe/chamados/${offset + 1}`) : html`<span class="sym"></span>`}</div>
${called.length > 0 && html`<details class="card"><summary><h2>Quem chamou</h2><span class="soft">${who ? `${people.get(who)?.name || 'Ninguém'}: ${shown.length}` : `Todos: ${called.length}`}</span></summary><nav class="tabs"><a href="${link()}" ${who ? '' : html`aria-current="page"`}>Todos: ${called.length}</a>${[...people].sort((a, b) => b[1].n - a[1].n).map(([id, p]) => html`<a href="${link(id)}" ${who === id ? html`aria-current="page"` : ''}>${p.name}: ${p.n}</a>`)}</nav></details>`}
<div class="calls">${groups.map(({ key, event, calls: list }) => fold(`chamados ${key}`, html`<span class="grow"><strong>${event ? event.name : NO_EVENT}</strong>${event && html`<br><small class="soft">${eventWhen(event)}</small>`}</span><span class="end">${callBadge(list.length)}</span>`, html`<ul>${list.map((k) => html`<li class="call-item"><div class="row"><strong class="when">${time(k.at)}</strong>${!event && html`<span class="soft">${dayName(k.at)}</span>`}<span class="grow"></span>${k.last && callTag(k, { id: k.child_id, name: k.child }, k.inside)}${removeCall(k)}</div><h3><a href="/equipe/historico/${k.child_id}">${k.child}</a></h3>
<p>${k.reason}</p><p class="soft">Quem chamou: <strong>${k.by_name}</strong>${k.parent && html`<br>Quem foi chamado: <strong>${k.parent}</strong>`}</p>
${k.seen_at ? html`<p class="in">Respondeu às ${time(k.seen_at)}</p>` : !k.last && html`<p class="soft">Chamado de novo depois</p>`}</li>`)}</ul>`))}</div>
${!shown.length && html`<p class="soft">Nenhum chamado neste mês.</p>`}</main>`;
}

const memberFields = (m = {}, types = []) => html`<label>Nome<input name="name" value="${m.name}" maxlength="120" required></label><label>E-mail que a pessoa usa para entrar<input type="email" name="email" value="${m.email}" required></label>
<fieldset><legend>Acesso</legend>${[['staff', 'Lê QR Code, vê as crianças e chama os pais.'], ['admin', 'Faz tudo, inclusive equipe, salas e ajustes.']].map(([r, text]) => html`<label class="check"><input type="radio" name="role" value="${r}" ${r === (m.role || 'staff') ? html`checked` : ''}><span><strong>${roleName(r)}</strong><br>${text}</span></label>`)}</fieldset>
<label>Tipo de professor<small>Só vale para professor. As chavinhas de cada tipo ficam em Equipe.</small><select name="type"><option value="">Sem tipo, acesso completo</option>${types.map((x) => html`<option value="${x.id}" ${x.id === m.type ? html`selected` : ''}>${x.name}</option>`)}</select></label>`;

export const memberPage = ({ member: m, types }) => html`<main>${staffNav(true, 'manage')}${heading(m ? 'Editar pessoa' : 'Adicionar pessoa', '/equipe/gerenciar')}
<form method="post" action="/equipe/membros${m ? '/editar' : ''}">${m && html`<input type="hidden" name="old" value="${m.email}">`}${memberFields(m, types)}<button>${m ? 'Salvar' : 'Adicionar'}</button></form></main>`;

export const roomPage = ({ room: r, message }) => html`<main>${staffNav(true, 'manage')}${heading(r ? 'Editar sala' : 'Nova sala', '/equipe/salas')}${error(message)}
<form method="post" action="/equipe/salas${r && `/${r.id}`}"><label>Nome da sala<input name="name" value="${r?.name}" maxlength="40" required></label>
<fieldset><legend>Idade das crianças</legend><div class="ages"><label>De<input type="number" name="from" value="${r?.from}" min="0" max="17" inputmode="numeric" required></label><label>Até<input type="number" name="to" value="${r?.to}" min="0" max="17" inputmode="numeric" required></label><span>anos</span></div><p class="soft">Quem tem esta idade já entra nesta sala. Use 0 para bebês.</p></fieldset>
<fieldset><legend>Ícone da sala</legend>${GROUPS.map(([ages, icons]) => html`<p class="soft">${ages}</p><div class="pick">${Object.entries(icons).map(([key, [name]]) => html`<label><input type="radio" name="icon" value="${key}" ${r?.icon === key ? html`checked` : ''}>${roomIcon(key)}<span>${name}</span></label>`)}</div>`)}</fieldset>
<button>Salvar</button></form></main>`;

// Uma chavinha salva sozinha ao ser tocada.
const typeCard = (x, used) => html`<details class="room-fold" data-chave="tipo ${x.id}"><summary><strong class="grow">${x.name}</strong><span class="end soft">${used === 1 ? '1 pessoa' : `${used} pessoas`}</span></summary>
<form method="post" action="/equipe/tipos/${x.id}">${SKILLS.map(([title, list]) => html`<fieldset><legend>${title}</legend>${list.map(([key, label, tip]) => html`<label class="switch"><span>${label}${tip && html`<small>${tip}</small>`}</span><input type="checkbox" role="switch" name="${key}" value="1" data-auto ${x[key] && html`checked`}></label>`)}</fieldset>`)}</form>
<div class="row type-tools">${iconLink('pencil', `Mudar o nome de ${x.name}`, `/equipe/tipo/${x.id}`)}${removeButton(`Remover o tipo ${x.name}`, `/equipe/tipos/${x.id}/excluir`)}</div></details>`;
export const typePage = ({ type: x }) => html`<main>${staffNav(true, 'manage')}${heading(x ? 'Mudar o nome' : 'Novo tipo de professor', '/equipe/gerenciar')}
<form method="post" action="/equipe/tipos${x ? `/${x.id}/nome` : ''}"><label>Nome do tipo<input name="name" value="${x?.name}" maxlength="30" placeholder="Professor 4" required></label><button>Salvar</button></form></main>`;
export const managePage = ({ me, staff, types, notice }) => html`<main>${manageTop(true, 'gerenciar', notice)}
<div class="row"><h2 class="grow">Equipe</h2>${iconLink('plus', 'Adicionar pessoa', '/equipe/pessoa/nova', 'fill')}</div>
<ul>${staff.map((m) => html`<li class="card"><div class="row"><div class="grow"><h3>${m.name || m.email}</h3>${m.name && html`<p class="soft mail">${m.email}</p>`}<p>${badge(m.role)}${m.role !== 'admin' && html` <span class="soft">${types.find((x) => x.id === m.type)?.name || 'Sem tipo, acesso completo'}</span>`}${m.email === me && html` <span class="soft">Você</span>`}</p></div>${iconLink('pencil', `Editar ${m.name || m.email}`, m.email === me ? '/meus-dados' : `/equipe/pessoa/${encodeURIComponent(m.email)}`)}${m.email !== me && removeButton(`Remover ${m.name || m.email} da equipe`, '/equipe/membros/excluir', html`<input type="hidden" name="email" value="${m.email}">`)}</div>
${m.access && html`<p>${m.access.total ? html`<strong>${m.access.month}</strong> ${m.access.month === 1 ? 'acesso' : 'acessos'} neste mês, <strong>${m.access.total}</strong> no total.<br><span class="soft">Último: ${day(m.access.last)}</span>` : 'Nenhum acesso ainda.'}</p>`}</li>`)}</ul>
<div class="row"><h2 class="grow">Tipos de professor</h2>${iconLink('plus', 'Adicionar tipo de professor', '/equipe/tipo/novo', 'fill')}</div>
<p class="soft">Toque em um tipo para ligar ou desligar o que ele pode ver e fazer. Todos veem as crianças, a sala e a restrição alimentar. O tipo de cada pessoa é escolhido no lápis dela.</p>
<div class="room-list">${types.map((x) => typeCard(x, staff.filter((m) => m.role !== 'admin' && m.type === x.id).length))}</div></main>`;

const typeTabs = (type, href) => html`<nav class="tabs">${Object.entries(TYPES).map(([key, label]) => html`<a href="${href(key)}" ${key === type ? html`aria-current="page"` : ''}>${label}</a>`)}</nav>`;
const callList = (list, admin) => html`<ul>${list.map((k) => html`<li class="row"><div class="grow"><strong>${day(k.at)}</strong><br><span class="soft">${k.reason}. Quem chamou: ${k.by_name}.</span></div>${admin && removeCall(k)}</li>`)}</ul>`;
// Um culto abre as salas, e uma sala abre as crianças. O amarelo marca onde os pais foram chamados.
const callBadge = (n) => n > 0 && html`<span class="badge admin">${calls(n)}</span>`;
const fold = (key, head, body) => html`<details class="room-fold" data-chave="${key}"><summary>${head}</summary>${body}</details>`;
const foldEnd = (s) => html`<span class="end"><span>${count(typeof s.kids === 'number' ? s.kids : s.kids.length)}</span>${callBadge(s.calls)}</span>`;
const reportKid = (c) => html`<li class="${c.calls.length ? 'was-called' : ''}"><div class="row"><a class="grow" href="/equipe/historico/${c.id}">${c.name}</a>${c.calls.length > 0 && html`<span class="badge admin">Pais chamados</span>`}</div>
${c.visits.map((p) => html`<p class="soft">Entrou às ${time(p.at)}${p.out ? `, saiu às ${time(p.out)}` : ', sem saída registrada'}</p>`)}${c.calls.map((k) => html`<p>${time(k.at)}: ${k.reason}</p>`)}</li>`;
// As salas de um culto. As vazias aparecem também, para mostrar o resumo zerado.
const sessionRooms = (s, rooms) => html`<div class="room-list">${[...rooms.map((r) => r.name), null].map((name) => s.rooms.find((r) => r.name === name) || (name && { name, kids: [], calls: 0 })).filter(Boolean).map((r) => (r.kids.length
    ? fold(`${s.key} ${r.name || ''}`, html`<span class="named">${roomTitle(rooms, r.name)}</span>${foldEnd(r)}`, html`<ul>${r.kids.map(reportKid)}</ul>`)
    : html`<div class="room-fold empty"><span class="named">${roomTitle(rooms, r.name)}</span><span class="end soft">Nenhuma criança</span></div>`))}</div>`;
const sessionFold = (s, rooms) => fold(s.key, html`<span class="grow"><strong>${s.name}</strong><br><small class="soft">${s.when}</small></span>${s.kids ? foldEnd(s) : html`<span class="end soft">Nenhuma criança</span>`}`, sessionRooms(s, rooms));
export const sessionBody = ({ session: s, rooms, admin, id }) => html`<div class="row"><p class="grow">${count(s.kids)}${s.calls > 0 && html` ${callBadge(s.calls)}`}</p>${admin && iconLink('pencil', `Editar ${s.name}`, `/equipe/culto/${id}/editar`)}</div>${sessionRooms(s, rooms)}`;
export const reportPage = ({ admin, type, offset, label, list, rooms }) => html`<main>${manageTop(admin, 'relatorio', null, null, 'Relatório')}
<h2>Crianças presentes</h2>${typeTabs(type, (key) => `/equipe/relatorio/${key}`)}
<div class="row">${iconLink('back', 'Anterior', `/equipe/relatorio/${type}/${offset - 1}`)}<h3 class="grow center">${label}</h3>${offset < 0 ? iconLink('next', 'Próximo', `/equipe/relatorio/${type}/${offset + 1}`) : html`<span class="sym"></span>`}</div>
${list.length ? html`<div class="room-list report">${list.map((s) => sessionFold(s, rooms))}</div>` : html`<p class="soft">Nenhuma presença neste período.</p>`}</main>`;

// Cultos do mês, do mais novo para o mais antigo, e os próximos já marcados.
function eventMonth({ admin, events, visited, month, coming }) {
  const now = today();
  const past = events.filter((e) => e.day.startsWith(month) && (!coming || e.day <= now)).reverse();
  const next = coming ? events.filter((e) => e.day > now) : [];
  return html`<div class="row"><h2 class="grow">Cultos do mês</h2>${addEvent(admin)}</div>${past.length ? eventRows(past, events, visited) : html`<p class="soft">Nenhum culto cadastrado neste mês.</p>`}
${next.length > 0 && html`<h2>Próximos cultos</h2><ul class="rooms">${next.map((e) => html`<li><a href="/equipe/culto/${e.id}"><strong>${e.name}</strong><br><small class="soft">${eventWhen(e)}</small></a></li>`)}</ul>`}`;
}
export const eventPage = ({ admin, event: e, events, moves, rooms, room, calls: called, notice }) => {
  const s = eventTotals(e, events, presences(moves));
  const over = Date.now() > Date.parse(`${e.day}T${e.to}:00-03:00`);
  const groups = [...rooms.map((r) => r.name), null].map((name) => [name, s.kids.filter((k) => (room(k.child_id) || null) === name)]).filter(([, list]) => list.length);
  return html`<main>${staffNav(admin, 'now')}${heading(e.name, '/equipe/calendario')}${notice && html`<p class="msg" role="status">${notice}</p>`}
<div class="row"><p class="grow">${eventWhen(e)}</p>${admin && html`${iconLink('pencil', `Editar ${e.name}`, `/equipe/culto/${e.id}/editar`)}${removeButton(`Remover ${e.name}`, `/equipe/cultos/${e.id}/excluir`)}`}</div>
<div class="facts three"><div>${t('resumo_entraram')}<strong>${s.entered}</strong></div><div>${t('resumo_sairam')}<strong>${s.out}</strong></div><div>${t('resumo_faltam')}<strong>${s.left}</strong></div></div>
<p>${called ? `Pais chamados: ${times(called)}.` : 'Nenhum chamado neste culto.'}</p>${over && s.left > 0 && html`<p class="msg warn">${s.left === 1 ? '1 criança ficou' : `${s.left} crianças ficaram`} sem a baixa de saída.</p>`}
${groups.map(([name, list]) => html`<section class="stack"><h2 class="named">${roomTitle(rooms, name)}</h2><p class="soft">${count(list.length)}</p><ul class="rooms">${list.map((k) => html`<li><a href="/equipe/historico/${k.child_id}">${k.child}</a><span>${time(k.at)}${k.out ? ` às ${time(k.out)}` : html` <span class="soft">sem saída</span>`}</span></li>`)}</ul></section>`)}
${!s.entered && html`<p class="soft">Nenhuma criança ainda. Contam as entradas de 1 hora antes até o fim do culto.</p>`}</main>`;
};
// Culto criado na porta: já vem com hoje, a hora de agora e 2 horas de duração.
export const eventNow = (now = Date.now()) => ({ day: today(), from: time(now), to: time(now + 2 * 3600e3) > time(now) ? time(now + 2 * 3600e3) : '23:59' });
export const backTo = (back) => (/^(ler|entrada|chamar)~[\w-]+$/.test(back || '') ? `/equipe/${back.replace('~', '/')}` : '');
export const eventForm = ({ event: e, message, back }) => html`<main>${staffNav(true, 'now')}${heading(e?.id ? 'Editar culto' : 'Novo culto', e?.id ? `/equipe/culto/${e.id}` : '/equipe')}${error(message)}
<form method="post" action="/equipe/cultos${e?.id && `/${e.id}`}">${back && html`<input type="hidden" name="back" value="${back}">`}<label>Nome do culto<input name="name" value="${e?.name}" maxlength="40" placeholder="Culto da manhã" required></label>
<label>Dia<input type="date" name="day" value="${e?.day || today()}" required></label>
<div class="two"><label>Começa às<input type="time" name="from" value="${e?.from}" required></label><label>Termina às<input type="time" name="to" value="${e?.to}" required></label></div>
<p class="soft">A entrada das crianças abre 1 hora antes e fecha no fim do culto.</p><button>Salvar</button></form></main>`;

// Os números das cores ficam junto do calendário, para o administrador ver o efeito na hora.
const levelsForm = (draft, message) => html`<details class="card" data-chave="cores" ${message && html`open`}><summary><h2>Mudar as cores</h2></summary>${error(message)}
<form method="post" action="/equipe/cores"><p class="soft">A partir de quantas crianças no dia. Menos que o azul fica verde.</p><div class="ages levels-in">${LEVELS.slice(1).map(([key, name], i) => html`<label>${name}<input type="number" name="${key}" value="${draft?.[key] ?? options().levels[i]}" min="2" max="999" inputmode="numeric" required></label>`)}</div><button>Salvar</button></form></details>`;
export const calendarPage = ({ admin, notice, message, draft, offset, label, data, events = [], visited = [], month }) => html`<main>${manageTop(admin, 'calendario', notice, null, 'Calendário')}
${calendarSection({ data, label, previous: `/equipe/calendario/${offset - 1}`, next: offset < 0 && `/equipe/calendario/${offset + 1}`, link: (id) => `/equipe/historico/${id}`, tools: admin && levelsForm(draft, message) })}${eventMonth({ admin, events, visited, month, coming: offset === 0 })}</main>`;

export const historyPage = ({ admin, type, child: c, rows, called, notice, moves = [], staff }) => html`<main>${staffNav(admin, 'manage')}${heading('Histórico', '/equipe/criancas')}${notice && html`<p class="msg" role="status">${notice}</p>`}
<div class="row">${kidPic(c)}<div><h3>${c.name}</h3><p class="soft">${ageText(c.birth)}, ${visits(c.stats.visits)} no total</p>${calledBadge(c.stats)}</div></div>
${typeTabs(type, (key) => `/equipe/historico/${c.id}/${key}`)}
${rows.length ? html`<ul class="rooms">${rows.map((r) => html`<li><strong>${r.label}</strong><span>${visits(r.visits)}${r.calls > 0 && `, ${calls(r.calls)}`}</span></li>`)}</ul>` : html`<p class="soft">Nenhuma presença ainda.</p>`}
${moves.length > 0 && html`<h2>Entradas e saídas</h2><ul>${moves.slice(0, 30).map((k) => html`<li class="moves">${moveCard(k, staff, day)}</li>`)}</ul>`}
<h2>Pais chamados</h2>${called.length ? callList(called, admin) : html`<p class="soft">Os pais ainda não foram chamados.</p>`}</main>`;

// Ficha da criança, em uma janela por cima da tela. `parents`: nomes dos responsáveis, quando a pessoa pode ver.
const SHOWN = 6;
const dateOf = (at) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(new Date(at));
export function kidCard({ child: c, moves, called, events, parents }) {
  const seen = presences(moves).reverse();
  const share = seen.length > 0 && Math.round((100 * c.stats.first) / seen.length);
  const more = (n) => n > SHOWN && html`<p class="soft">E mais ${n - SHOWN} no histórico completo.</p>`;
  return html`<div class="row">${kidPic(c)}<div class="grow"><h2>${c.name}</h2><p class="soft">${ageText(c.birth)}, ${roomName(c.room)}</p></div></div>${foodNote(c.food)}
<div class="facts three"><div>Presenças<strong>${seen.length}</strong></div><div>Chamados<strong>${called.length}</strong></div><div>Com chamado<strong>${share || 0}%</strong></div></div>
${called.length > 0 && html`<p class="soft">Os pais foram chamados em ${c.stats.first} de ${visits(seen.length)}.</p>`}
${seen.length > 0 && html`<dl class="kid-info"><dt>Primeira vez</dt><dd>${dateOf(seen.at(-1).at)}</dd><dt>Última vez</dt><dd>${dateOf(seen[0].at)}</dd></dl>`}
${parents && html`<h3>Responsáveis</h3><p>${parents}</p>`}
<h3>Presenças</h3>${seen.length ? html`<ul>${seen.slice(0, SHOWN).map((p) => html`<li><strong>${dateOf(p.at)}</strong>${((e) => e && html` <span class="soft">${e.name}</span>`)(eventOf(p.at, events))}<br>Entrou às ${time(p.at)}${p.out ? `, saiu às ${time(p.out)}` : c.inside && p === seen[0] ? ', está no Kids agora' : ', sem saída registrada'}</li>`)}</ul>${more(seen.length)}` : html`<p class="soft">Nenhuma presença ainda.</p>`}
<h3>Chamados aos pais</h3>${called.length ? html`<ul>${called.slice(0, SHOWN).map((k) => html`<li class="was-called"><strong>${day(k.at)}</strong><br>${k.reason}<br><span class="soft">Quem chamou: ${k.by_name}</span></li>`)}</ul>${more(called.length)}` : html`<p class="soft">Os pais ainda não foram chamados.</p>`}
<a class="btn alt" href="/equipe/historico/${c.id}/mes">Ver histórico completo</a>`;
}

export const photosPage = ({ changes, more, notice }) => html`<main>${manageTop(true, 'fotos', notice)}
<p class="soft">Fotos trocadas ficam guardadas aqui.</p>
<ul>${changes.map((h) => html`<li class="card"><div class="row"><div class="grow"><h3>${h.name}</h3><p class="soft">${h.kind === 'crianca' ? 'Criança' : 'Responsável'}, trocada em ${day(h.at)}</p></div>${removeButton('Apagar foto antiga', `/equipe/fotos/${h.id}/excluir`)}</div>
<div class="row"><figure>${pic('historico', { ...h, has_photo: true })}<figcaption>Antes</figcaption></figure>${h.now ? html`<figure>${pic(h.kind, h.now)}<figcaption>Atual</figcaption></figure>` : html`<p class="soft">O cadastro foi excluído pela família.</p>`}</div>
</li>`)}</ul>
${!changes.length && html`<p class="soft">Nenhuma foto foi trocada ainda.</p>`}${more && html`<a class="btn alt" href="/equipe/fotos/${more}">Ver mais antigas</a>`}</main>`;

export const messagePage = ({ title, text }) => html`<main><h1>${title}</h1><p>${text}</p><a class="btn" href="/">Voltar ao início</a></main>`;
export const fields = { cpf: formatCpf, whatsapp: formatWhatsapp };
