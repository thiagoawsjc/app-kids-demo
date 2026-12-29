import { html, raw } from './html.js';
import { ACCESS, accessOfRole } from './acessos.js';
import { bars, chart, roomColor } from './grafico.js';
import { averages, calendarSection, inOut } from './calendario.js';
import { NO_EVENT, eventEnd, eventOf, eventStart, eventTotals, isOn, movesOf, nextEvent, opens, presences } from './cultos.js';
import { TYPES, period } from './periodo.js';
import { GROUPS, agesText, roomIcon } from './salas.js';
import { MAX, PHRASES, isChanged, phrase, t, wordsOf } from './textos.js';
import { callsByEvent, sessions } from './relatorio.js';
import { LEVELS, THEMES, options, required } from './opcoes.js';
import { POLICY, VERSION, acceptPolicy, readPolicy } from './politica.js';
import { ageText, cleanText, formatCpf, formatWhatsapp, maskCpf, properName, realFood, today } from './validate.js';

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
  now: '<rect x="4" y="4.500" width="16" height="17" rx="3"/><path d="M9 6.500V2.500h6v4z"/><circle cx="12" cy="11.500" r="2.300"/><path d="M8 18.500c0-2.400 1.600-3.700 4-3.700s4 1.300 4 3.700"/>',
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
  horn: '<path d="M4 9.500v5h3.500l7.500 4V5.500l-7.500 4z"/><path d="M8 14.800l1 5h2.500l-.8-4M18.500 9a4.500 4.500 0 0 1 0 6"/>',
  calendar: '<rect x="3.5" y="5.5" width="17" height="15" rx="3"/><path d="M3.5 10.500h17M8 3v4M16 3v4"/>',
  chart: '<path d="M4 20h16M7 16v-4M12 16V6M17 16v-7"/>',
  door: '<path d="M6 21V4h12v17M3 21h18M14.500 12v1.500"/>',
  team: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/>',
  camera: '<path d="M4 8h3.500l1.500-2.500h6L16.500 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.300"/>',
  photo: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.7"/><path d="M4 17l5-4 3 2.5 4-4 4.5 4"/>',
  chat: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9.500h8M8 12.500h5"/>',
  look: '<path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.500-2.200-.6-1.500.3-2.800 2-2.800H18c1.600 0 2.500-1.300 2.500-3 0-5-3.800-9-8.500-9z"/><path d="M8 11.500h.01M11 7.800h.01M15.500 9h.01"/>',
  family: '<circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="12" cy="14.500" r="2.200"/><path d="M2 19c0-4 2-6 5-6M22 19c0-4-2-6-5-6M8 21.500c0-2.500 1.500-3.800 4-3.800s4 1.300 4 3.800"/>',
  form: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.500 9l1.200 1.200L12 8M14.500 9.500h1.500M8.500 15l1.200 1.200L12 14M14.500 15.500h1.500"/>',
  config: '<circle cx="12" cy="12" r="3"/><path d="M19.400 15a1.650 1.650 0 0 0 .33 1.820l.06.06a2 2 0 0 1-2.830 2.830l-.06-.06a1.650 1.650 0 0 0-2.820 1.180V21a2 2 0 0 1-4 0v-.09A1.650 1.650 0 0 0 7.180 19.730l-.06.06a2 2 0 0 1-2.830-2.830l.06-.06A1.650 1.650 0 0 0 3.090 14H3a2 2 0 0 1 0-4h.09A1.650 1.650 0 0 0 4.270 7.180l-.06-.06a2 2 0 0 1 2.830-2.830l.06.06A1.650 1.650 0 0 0 10 3.090V3a2 2 0 0 1 4 0v.09a1.650 1.650 0 0 0 2.820 1.180l.06-.06a2 2 0 0 1 2.830 2.830l-.06.06A1.650 1.650 0 0 0 20.910 10H21a2 2 0 0 1 0 4h-.09a1.650 1.650 0 0 0-1.510 1z"/>',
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
const photoField = (row, text, key) => html`<div class="crop" data-photo="${row?.has_photo && row.photo}"><label>${text}<small>${row?.has_photo ? row.photo_draft ? 'Foto escolhida. Envie outra só se quiser trocar.' : 'Envie outra só se quiser trocar. A foto anterior fica no histórico da igreja.' : `${t('foto_dica')}${required(key) ? '' : ' Opcional.'}`}</small><input type="file" name="photo" accept="image/jpeg,image/png,image/webp" tabindex="-1" ${!row?.has_photo && must(key)}></label>
<div class="photo-from"><button type="button" class="alt" data-camera="${key === 'child_photo' ? 'environment' : 'user'}">${icon(ICONS.camera)}Tirar foto</button><button type="button" class="alt" data-galeria>${icon(ICONS.photo)}Escolher foto</button></div>
<div class="stage" hidden><canvas width="500" height="500" tabindex="-1" role="img" aria-label="Prévia da foto. Use as setas para mover."></canvas></div>
<div class="tools" hidden><p class="soft center">Arraste a foto para centralizar o rosto no círculo.</p><label>Zoom<input type="range" min="1" max="4" step="0.01" value="1"></label></div>
<button class="alt adjust" type="button" hidden>Ajustar foto</button><input type="hidden" name="photo_draft" value="${row?.photo_draft}"></div>`;

const bioSwitch = (on) => html`<form method="post" action="/biometria/${on ? 'desligar' : 'ligar'}"><button class="push-switch ${on ? 'on' : ''}" role="switch" aria-checked="${String(on)}"><span class="grow"><strong>${t('bio_titulo')}</strong><small>${t('bio_texto')}</small></span><i></i></button></form>`;
export const personPage = ({ person: p = {}, self, message, action, id, accept, bio, notice }) => html`<main>
<div>${heading(self ? t('pessoa_eu') : id ? 'Editar responsável' : p.relation === 'Mãe' ? 'Cadastrar a mãe' : t('pessoa_novo'), '/')}<p class="soft">${self ? t('pessoa_eu_texto') : t('pessoa_texto')}</p></div>${error(message)}${notice && html`<p class="msg" role="status">${notice}</p>`}
<form method="post" action="${action}" enctype="multipart/form-data">
<label>${t('campo_nome')}<input name="name" value="${p.name}" maxlength="120" required></label>
<label>${t('pessoa_parentesco')}${free('relation')}<select name="relation" ${must('relation')}><option value="">Escolha</option>${[...new Set([...options().relations, p.relation].filter(Boolean))].map((r) => html`<option ${p.relation === r ? html`selected` : ''}>${r}</option>`)}</select></label>
<div class="two"><label>${t('pessoa_whatsapp')}${free('whatsapp')}<input name="whatsapp" type="tel" value="${p.whatsapp}" placeholder="(11) 91234-5678" ${must('whatsapp')}></label>
<label>CPF${free('person_cpf')}<input name="cpf" inputmode="numeric" value="${p.cpf}" placeholder="000.000.000-00" ${must('person_cpf')}></label></div>
${photoField(p, t('foto_pessoa'), 'person_photo')}
${!self && html`<label class="check"><input type="checkbox" name="can_pickup" value="1" ${p.can_pickup === false ? '' : html`checked`}><span>${t('pessoa_retira')}</span></label>`}
${accept && acceptPolicy}
<button>Salvar</button></form>
${self && !id && html`<form method="post" action="/sair"><button class="link">Sair</button></form>`}
${id && !self && html`<form method="post" action="/responsaveis/${id}/excluir" data-confirm="Excluir este responsável?"><button class="link bad">Excluir responsável</button></form>`}
${self && id && bio && bioSwitch(bio === 'ligada')}
${self && id && html`<div class="row wrap"><form method="post" action="/sair"><button class="link">Sair</button></form><form method="post" action="/conta/excluir" data-confirm="Excluir sua conta e seus filhos? Não dá para desfazer."><button class="link bad">Excluir minha conta</button></form></div>`}</main>`;

export const childPage = ({ child: c = {}, message, action, id }) => html`<main>${heading(id ? 'Editar criança' : t('crianca_titulo'), '/')}${error(message)}
<form method="post" action="${action}" enctype="multipart/form-data">
<label>${t('campo_nome')}<input name="name" value="${c.name}" maxlength="120" required></label>
<label>${t('crianca_nascimento')}<small>A idade é calculada sozinha.</small><input type="date" name="birth" value="${c.birth}" max="${today()}" required></label>
<div class="two"><label>CPF${free('child_cpf')}<input name="cpf" inputmode="numeric" value="${c.cpf}" placeholder="000.000.000-00" ${must('child_cpf')}></label>
${options().rg ? html`<label>${required('rg') ? 'RG' : 'RG (se tiver)'}<input name="rg" value="${c.rg}" maxlength="20" ${must('rg')}></label>` : html`<input type="hidden" name="rg" value="${c.rg}">`}</div>
<label>${t('crianca_restricao')}<small>${required('food') ? 'Se não tiver, escreva: não tem.' : t('crianca_restricao_dica')}</small><input name="food" value="${c.food}" maxlength="200" ${must('food')}></label>
${photoField(c, t('foto_crianca'), 'child_photo')}
${!id && html`<label class="check"><input type="checkbox" name="consent" value="1" required><span>${t('autorizacao')}</span></label>${POLICY && readPolicy}`}
<button>Salvar</button></form>
${id && html`<form method="post" action="/filhos/${id}/excluir" data-confirm="Excluir o cadastro desta criança?"><button class="link bad">Excluir criança</button></form>`}</main>`;

const pushSwitch = (on) => html`<form method="post" action="/avisos"><input type="hidden" name="desligar" value="${on ? '1' : ''}"><button class="push-switch ${on ? 'on' : ''}" role="switch" aria-checked="${String(on)}"><span class="grow"><strong>${t(on ? 'avisos_neste' : 'avisos_titulo')}</strong><small>${t(on ? 'avisos_desligar' : 'avisos_texto')}</small></span><i></i></button></form>`;
const pushCard = (state) => ({
  ligado: pushSwitch(true),
  desligado: pushSwitch(false),
  bloqueado: html`<p class="msg warn">${t('avisos_bloqueado')}</p>`,
  instalar: html`<p class="msg warn">${t('avisos_iphone')}</p>`,
})[state];
export const homePage = ({ user, children, people, whatsappEnabled, isStaff, notice, push }) => {
  const pickers = people.filter((p) => p.can_pickup && p.has_photo);
  return html`<main class="home">${notice && html`<p class="msg" role="status">${notice}</p>`}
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
<ul>${people.map((p) => html`<li class="card row">${pic('pessoa', p)}<div class="grow"><h3>${p.name}</h3><p class="soft">${p.relation}, ${!p.can_pickup ? 'não pode retirar' : p.has_photo ? 'pode retirar' : 'falta a foto para poder retirar'}</p></div>${iconLink('pencil', `Editar ${p.name}`, p.is_self ? '/meus-dados' : `/responsaveis/${p.id}`)}</li>`)}</ul></main>`;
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
const may = (admin, key) => admin && allowed(key);
// O botão da gestão fica verde enquanto há culto: de 1 hora antes, quando a entrada abre, até o fim.
let services = () => [];
export const setServices = (list) => { services = list; };
export const isLive = () => Boolean(eventOf(Date.now(), services()));
const staffNav = (admin, here) => html`<nav class="menu">${[
  allowed('qr') && ['qr', '/equipe/camera', t('menu_qr')], ['now', '/equipe', t('menu_resumo')],
  admin && ['manage', allowed('criancas') ? '/equipe/criancas' : '/equipe/gerenciar', t('menu_gerenciar')], ['me', '/', t('menu_eu')],
].filter(Boolean).map(([key, href, label]) => html`<a href="${href}" class="${key}${key === 'now' && isLive() ? ' live' : ''}" ${here === key ? html`aria-current="page"` : ''}>${icon(ICONS[key])}<span>${label}</span></a>`)}</nav>`;
// Tudo o que é de administrador fica dentro do Gerenciamento. O professor vê só as crianças e as salas.
const manageTop = (admin, here, notice, message, title = 'Crianças') => html`${staffNav(admin, 'manage')}${admin ? html`<h1>Gerenciamento</h1><nav class="menu three">${[
  ['criancas', 'Crianças', 'kids'], ['pais', 'Pais', 'family'], ['salas', 'Salas', 'door'], ['cadastro', 'Cadastro', 'form'], ['calendario', 'Calendário', 'calendar'], ['relatorio', 'Relatório', 'chart'], ['chamados', 'Chamados', 'bell'], ['gerenciar', 'Equipe', 'team'], ['fotos', 'Fotos', 'photo'], ['frases', 'Frases', 'chat'], ['aparencia', 'Aparência', 'look'], ['ajustes', 'Ajustes', 'gear'],
].filter(([key]) => key === 'gerenciar' || allowed({ calendario: 'report', relatorio: 'report' }[key] || key)).map(([key, label, symbol]) => html`<a href="/equipe/${key}" ${here === key ? html`aria-current="page"` : ''}>${icon(ICONS[symbol])}<span>${label}</span></a>`)}</nav>` : html`<h1>${title}</h1>`}${error(message)}${notice && html`<p class="msg" role="status">${notice}</p>`}`;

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
// Megafone ao lado da criança: as mesmas cores da etiqueta. Abre a janela de chamar sem sair da sala.
function horn(c) {
  const [kind, text] = callLook(c.call);
  const label = `Chamar o responsável de ${c.name}: ${text}`;
  return allowed('call') && html`<a class="horn ${kind}" href="/equipe/chamar/${c.id}" aria-label="${label}" title="${text}">${icon(ICONS.horn)}</a>`;
}
const callLook = (call) => (!call ? ['call', 'Chamar'] : call.seen_at ? ['yes', 'Respondeu'] : ['wait', 'Sem resposta']);
// Etiqueta do chamado: amarela para chamar, vermelha sem resposta, verde quando o responsável respondeu. Só abre a tela de chamar com a criança no Kids.
function callTag(call, child, inside) {
  if (!allowed('call')) return '';
  const [kind, text] = callLook(call);
  return inside ? html`<a class="tag ${kind}" href="/equipe/chamar/${child.id}" aria-label="Chamar o responsável de ${child.name}: ${text}">${text}</a>` : html`<span class="tag ${kind}">${text}</span>`;
}
const roomName = (name) => (name ? `Sala ${name}` : 'Sala a definir');
const roomAges = (r) => r && agesText(r) && html` <span class="ages-of">${agesText(r)}</span>`;
const roomTitle = (rooms, name) => { const r = rooms.find((x) => x.name === name); return html`${roomIcon(r?.icon)}<span>${roomName(name)}${roomAges(r)}</span>`; };
// `inside`: crianças que entraram e ainda não saíram, com o nome da sala e o chamado aberto, se houver.
// `detail` diz a sala e o cadastro de cada criança, os chamados do dia e o nome de quem confirmou cada leitura.
const eventWhen = (e) => `${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: '2-digit' }).format(eventStart(e)).replace('-feira', '')}, ${e.from} às ${e.to}`;
const addEvent = (admin) => may(admin, 'events') && iconLink('plus', 'Adicionar culto', '/equipe/culto/novo', 'fill');
// Uma entrada ou saída em linhas curtas: quando, de que forma e quem. `manual` só existe quando foi liberada pelo administrador.
// Saída gravada sem o nome de quem levou: o administrador completa uma vez (salinhas.js), e a regra do banco não deixa mudar de novo.
const completeButton = (k, admin) => k?.id && k.manual && !isEntry(k) && k.person_name === NOT_TOLD && may(admin, 'manual') && html`<button type="button" class="sym" data-completar="${k.id}" aria-label="Informar quem levou" title="Informar quem levou">${icon(ICONS.pencil)}</button>`;
export const completePop = ({ child, people }) => html`<div class="row"><h2 class="grow">Quem levou ${child}?</h2></div><form>${whoField('Quem levou a criança', people)}<p class="soft">Depois de salvar, não dá para mudar.</p><button>Salvar</button></form>`;
const moveCard = (k, staff, when = time, admin = false) => {
  const person = `${k.person_name}${k.relation && `, ${k.relation.toLowerCase()}`}`;
  const lines = [['Forma', k.manual ? 'Administrador, sem QR Code' : 'QR Code'], ...(isEntry(k) ? [['Recebeu', staff(k.by)], k.manual && ['Trouxe', person]] : [['Deu a baixa', staff(k.by)], ['Retirou', html`${person}${completeButton(k, admin)}`], k.edited_by && ['Informou depois', `${staff(k.edited_by)}, ${day(k.edited_at)}`]])].filter(Boolean);
  return html`<div class="move"><p><span class="${isEntry(k) ? 'came' : 'left'}">${isEntry(k) ? 'Entrou' : 'Saiu'}</span> <strong>${when(k.at)}</strong></p><dl>${lines.map(([label, value]) => html`<dt>${label}</dt><dd>${value}</dd>`)}</dl></div>`;
};
const leftToday = ({ inside, pickups }) => new Set(pickups.filter((k) => !isEntry(k) && !inside.some((c) => c.id === k.child_id)).map((k) => k.child_id)).size;
// Os quadros do dia. Tocar em um abre as crianças dele em uma janela (salinhas.js); quem ainda está nas salas só existe hoje.
const facts = (entered, out, now, part) => { const tile = (label, n, key, name) => html`<div${key && html` class="tap"`}>${label}<strong>${n}</strong>${key && html`<button type="button" data-quadro="${key}" data-parte="${part}" aria-label="${name}"></button>`}</div>`; return html`<div class="facts three">${tile(t('resumo_entraram'), entered, 'entrou', 'Ver as crianças que entraram')}${tile(t('resumo_sairam'), out, 'saiu', 'Ver as crianças que saíram')}${tile(t('resumo_faltam'), entered - out, now && 'salinhas', 'Ver as crianças que estão nas salinhas')}</div>`; };
// Só o que é de um culto de hoje, ou o que ficou fora de todos eles (`OUT`): os quadros e as janelas ficam dentro de cada cartão.
const OUT = 'fora';
export function dayPart(day, part) {
  const keyOf = (at) => todayEvent(at, day.events)?.id || OUT;
  return { ...day, inside: day.inside.filter((c) => keyOf(c.inside_at) === part), pickups: movesOf(part, day.pickups, keyOf, OUT) };
}
const partFacts = (part, day) => { const own = dayPart(day, part); return facts(own.inside.length + leftToday(own), leftToday(own), true, part); };
// Quem entrou ou saiu no dia, uma vez cada: vale a última entrada ou saída. `kid`, `room` e `staff` buscam pelo código.
export function dayKids(kind, { inside = [], pickups, kid, room, staff }) {
  const last = (type) => new Map([...pickups].filter((k) => isEntry(k) === type).sort((a, b) => a.at - b.at).map((k) => [k.child_id, k]));
  const [came, went] = [last(true), last(false)];
  const here = new Map(inside.map((c) => [c.id, c]));
  const ids = [...new Set([...here.keys(), ...came.keys(), ...went.keys()])].filter((id) => kind === 'entrou' || (went.has(id) && !here.has(id) && !(came.get(id)?.at > went.get(id).at)));
  return ids.map((id) => {
    const k = (kind === 'entrou' ? came : went).get(id);
    const at = k?.at || here.get(id)?.inside_at;
    const line = kind === 'entrou' ? html`${at ? html`Entrou às <strong>${time(at)}</strong>` : 'Sem entrada registrada'}${k && html`<br>Recebeu: ${staff(k.by)}`}` : html`Saiu às <strong>${time(at)}</strong><br>Levou: ${k.person_name}${k.relation && ` (${k.relation.toLowerCase()})`}`;
    return { ...kid(id), id, name: kid(id)?.name || k?.child || here.get(id)?.name, room: here.get(id)?.room || room(id) || null, line, k };
  }).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}
export const movesPop = ({ kind, kids, rooms, admin }) => html`<div class="row"><h2 class="grow">${kind === 'entrou' ? 'Entraram' : 'Saíram'}: ${kidsNow(kids.length)}</h2></div>
<div class="room-list">${byRoom(kids, rooms).map(([name, list]) => { const head = html`<span class="named">${roomTitle(rooms, name)}</span><span class="end">${kidsNow(list.length)}</span>`;
  return list.length ? html`<details class="room-fold"><summary>${head}</summary><ul>${list.map((c) => html`<li class="row">${pic('crianca', c)}<div class="grow"><strong>${c.name}</strong><p class="soft">${c.line}</p></div>${kind === 'saiu' && completeButton(c.k, admin)}</li>`)}</ul></details>` : html`<div class="room-fold empty">${head}</div>`; })}</div>`;
const byRoom = (kids, rooms) => [...rooms.map((r) => r.name), null].map((name) => [name, kids.filter((c) => (c.room || null) === name)]).filter(([name, list]) => name || list.length);
// O que abre ao tocar no quadro de quem ainda está nas salas (salinhas.js). A saída por aqui é só do administrador.
export const pickOptions = (people) => html`<option value="">Escolha</option>${people.map((p) => html`<option value="${p.id}">${p.name}, ${p.relation.toLowerCase()}</option>`)}<option value="outra">${NOT_TOLD}</option>`;
// Quem está com a criança. Em "Pessoa não informada" abrem o nome e o parentesco de quem não tem cadastro (tela.js mostra e esconde).
const whoField = (label, people) => html`<label>${label}<select name="person" required>${people ? pickOptions(people) : html`<option value="">Carregando…</option>`}</select></label>
<div class="other" data-outra hidden><label>Nome<input name="other" maxlength="100" autocomplete="off"></label><label>Parentesco<select name="other_relation"><option value="">Escolha</option>${options().relations.map((r) => html`<option>${r}</option>`)}</select></label></div>`;
// O registro de quem não tem cadastro leva a marca no parentesco: assim aparece igual em todas as telas. Sem nome, fica como não informada.
export function notListed(f) {
  const name = properName(cleanText(f.other, 100));
  return { person_name: name || NOT_TOLD, relation: name ? [cleanText(f.other_relation, 40), 'Sem cadastro'].filter(Boolean).join(', ') : '' };
}
const kidsNow = (n) => (n === 1 ? '1 criança' : `${n} crianças`);
export function insidePop({ inside, rooms, admin, notice, open }) {
  const kid = (c) => { const line = html`${pic('crianca', c)}<span class="grow"><strong>${c.name}</strong><br><small class="soft">${c.birth ? ageText(c.birth) : `Desde ${time(c.inside_at)}`}</small></span>`; return may(admin, 'manual') ? html`<li><details class="kid-out" data-crianca="${c.id}"><summary aria-label="Dar saída de ${c.name}">${line}${horn(c)}<span class="mini out">Dar saída</span></summary><form>${whoField('Quem levou a criança')}<button class="out">Confirmar saída</button></form></details></li>` : html`<li class="row">${line}${horn(c)}</li>`; };
  return html`<div class="row"><h2 class="grow">Nas salinhas</h2></div>${notice && html`<p class="msg" role="status">${notice}</p>`}
<div class="room-list by-state">${byRoom(inside, rooms).map(([name, kids]) => {
    const head = html`<span class="named">${roomTitle(rooms, name)}</span><span class="end">${kidsNow(kids.length)}</span>`;
    return kids.length ? html`<details class="room-fold busy" data-abre="${name || '-'}" ${open?.has(name || '-') && html`open`}><summary>${head}</summary><ul>${kids.map(kid)}</ul></details>` : html`<div class="room-fold empty">${head}</div>`;
  })}</div>`;
}
// Uma criança do dia. Fechada: nome, idade e responsável. Aberta: horários, chamados e os botões. `visit` traz as presenças e os chamados no culto.
function kidFold(c, { key, admin, detail, moves, parent, openRooms, visit, left }) {
  const id = `${key} ${c.id}`;
  const mine = moves.filter((k) => k.child_id === c.id && (!visit || visit.visits.some((p) => p.at === k.at || p.out === k.at))).sort((a, b) => a.at - b.at);
  const family = parent?.(c.id);
  return html`<li data-child="${c.id}" data-name="${c.name}" class="${visit?.calls.length || c.call ? 'was-called' : ''}${left ? ' gone' : ''}"><details class="kid-fold" data-sala="${id}" ${openRooms?.has(id) && html`open`}><summary>${pic('crianca', c)}<span class="grow"><strong>${c.name}</strong><br><small class="soft">${c.birth && ageText(c.birth)}${family && `${c.birth ? ', ' : ''}${family}`}</small></span>${left ? html`<small class="soft">Já saiu</small>` : horn(c) || unanswered([c])}</summary>
<div class="stack">${foodNote(c.food)}
${detail && mine.length ? mine.map((k) => moveCard(k, detail.staff, time, admin)) : c.inside_at && html`<p>Entrou às <strong>${time(c.inside_at)}</strong></p>`}
${visit?.calls.map((k) => html`<p>Pais chamados às <strong>${time(k.at)}</strong>: ${k.reason}</p>`)}${!left && c.call?.seen_at && html`<p class="in">Responsável respondeu às ${time(c.call.seen_at)}</p>`}
<div class="kid-do">${!left && html`${callTag(c.call, c, true)}${may(admin, 'manual') && html`<a class="mini out" href="/equipe/saida/${c.id}" aria-label="Dar saída de ${c.name}">Dar saída</a>`}`}${allowed('report') && html`<a class="mini card-link" href="/equipe/historico/${c.id}">Ver ficha</a>`}</div>${parentsLine}</div></details></li>`;
}
const unanswered = (list) => list.some((c) => c.call && !c.call.seen_at) && html`<span class="dot">sem resposta</span>`;
// As salas com quem está agora e, depois, quem já saiu (`gone`, só no culto de hoje).
// Na sala: primeiro quem ainda está nela, no fim quem já saiu, os dois em ordem alfabética.
const abc = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
function roomsNow({ key, inside, gone = [], rooms, openRooms, empty = true, visits: found = new Map(), ...day }) {
  const kid = (c, left) => kidFold(c, { key, openRooms, visit: found.get(c.id), left, ...day });
  return html`<div class="room-list by-state">${[...rooms.map((r) => r.name), null].map((name) => ({ name, here: abc(inside.filter((c) => (c.room || null) === name)), left: abc(gone.find((r) => r.name === name)?.kids || []) }))
    .filter((r) => r.here.length || r.left.length || (empty && r.name)).map(({ name, here, left }) => {
      const id = `${key} ${name || ''}`;
      const head = html`<span class="named">${roomTitle(rooms, name)}</span><span class="end">${unanswered(here)}<span>${kidsNow(here.length)}</span>${left.length > 0 && html`<small class="soft">${left.length} já ${left.length === 1 ? 'saiu' : 'saíram'}</small>`}</span>`;
      return here.length || left.length ? html`<details class="room-fold ${here.length ? 'busy' : 'empty'}" data-group data-sala="${id}" ${openRooms?.has(id) && html`open`}><summary>${head}</summary><ul>${here.map((c) => kid(c, false))}${left.map((c) => kid({ ...day.detail.kid(c.id), id: c.id, name: c.name, inside_at: null }, true))}</ul></details>` : html`<div class="room-fold empty">${head}</div>`;
    })}</div>`;
}
const todayEvent = (at, events) => { const e = eventOf(at, events); return e?.day === today() ? e : null; };
// O cartão do culto de hoje: quem está na sala vem do que já foi lido; quem saiu e os chamados chegam ao abrir (`detail`).
export function todayBody(e, day) {
  const { inside, rooms, pickups, detail, events, admin, openRooms, parent } = day;
  const here = inside.filter((c) => todayEvent(c.inside_at, events)?.id === e.id);
  const session = detail && sessions({ moves: pickups, calls: detail.log || [], events, rooms, room: detail.room, start: 0, end: Infinity, coming: true }).find((x) => x.key === e.id);
  const now = new Set(here.map((c) => c.id));
  const gone = (session?.rooms || []).map((x) => ({ ...x, kids: x.kids.filter((c) => !now.has(c.id)) }));
  return html`${partFacts(e.id, day)}<div class="row"><p class="grow">${session?.calls > 0 && callBadge(session.calls)}</p>${Date.now() < eventEnd(e) && may(admin, 'manual') && allowed('criancas') && html`<a class="mini in" href="/equipe/criancas">Dar entrada</a>`}${may(admin, 'events') && iconLink('pencil', `Editar ${e.name}`, `/equipe/culto/${e.id}/editar`)}</div>
${roomsNow({ key: e.id, inside: here, gone, rooms, admin, openRooms, detail, parent, moves: pickups, visits: new Map((session?.rooms || []).flatMap((x) => x.kids).map((c) => [c.id, c])) })}${!detail && html`<p class="soft" role="status">Carregando…</p>`}`;
}
export function daySection(day) {
  const { inside, rooms, pickups, detail, admin, openRooms, events, parent } = day;
  const report = allowed('report');
  const others = report ? inside.filter((c) => !todayEvent(c.inside_at, events)) : inside; // quem vê os cultos encontra as salas dentro do culto de hoje
  const own = report && dayPart(day, OUT);
  return html`${report && own.pickups.length + own.inside.length > 0 && html`<div class="room-list report"><details class="room-fold" data-sala="${OUT}" ${openRooms?.has(OUT) && html`open`}><summary><strong class="grow">${NO_EVENT}</strong><span class="end soft">${inOut(own.inside.length + leftToday(own), leftToday(own))}</span></summary><div>${partFacts(OUT, day)}</div></details></div>`}
${(!report || others.length > 0) && html`<h2>${report ? 'Ainda no Kids, fora dos cultos de hoje' : t('resumo_salas')}</h2>${roomsNow({ key: 'fora', inside: others, rooms, admin, openRooms, empty: !report, detail, parent, moves: pickups })}`}`;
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
  return html`<div class="row"><h2 class="grow">Cultos</h2>${addEvent(admin)}</div>${sorted.length ? html`<div class="room-list report">${sorted.map((e) => html`<details class="room-fold${e.day === now ? ' is-today' : ''}${isOn(e) ? ' is-live' : ''}" ${e.day === now && html`data-group data-hora="${eventStart(e)} ${eventEnd(e)}"`} data-chave="culto ${e.id}" data-culto="${e.id}"><summary><span class="grow"><strong>${e.name}</strong>${e.day >= now && html` <span class="ages-of">${e.day === now ? 'hoje' : 'próximo'}</span>`}<br><small class="soft">${eventWhen(e)}</small></span>${e.day === now && html`<span class="end soft" data-conta="${e.id}">${eventCount(e, day)}</span>`}</summary><div>${e.day === now ? todayBody(e, day) : html`<p class="soft" role="status">Carregando…</p>`}</div></details>`)}</div><p><a href="/equipe/calendario">Ver todos os cultos</a></p>` : html`<p class="soft">Nenhum culto cadastrado.</p>`}`;
}
// O que muda sozinho nos cartões dos cultos de hoje: a contagem e as salas.
export const todayCards = (day) => (allowed('report') ? day.events.filter((e) => e.day === today()).map((e) => ({ id: e.id, count: eventCount(e, day), body: todayBody(e, day) })) : []);
const dayField = (value) => html`<label class="pick-day">Ver o resumo do dia<input type="date" id="dia" value="${value}" required></label>`;
export const dayPage = ({ admin, notice, ...day }) => html`<main>${staffNav(admin, 'now')}${notice && html`<p class="msg" role="status">${notice}</p>`}<div class="row"><h1 class="grow">${t('resumo_titulo')}</h1>${allowed('report') && html`${iconLink('calendar', 'Calendário', '/equipe/calendario')}${iconLink('chart', 'Relatório de presenças', '/equipe/relatorio')}`}</div>${allowed('report') && html`${dayField(today())}<div id="cultos" class="stack">${eventFolds({ ...day, admin })}</div>`}${searchBox}<div id="agora" class="stack">${daySection({ ...day, admin })}</div></main>`;
// O resumo de outro dia: os cultos dele, com as salas e as crianças.
export const pastPage = ({ admin, day: value, list, rooms, pickups }) => {
  const [entered, out] = ['entrou', 'saiu'].map((kind) => dayKids(kind, { pickups, kid: () => null, room: () => null, staff: () => '' }).length);
  const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: '2-digit', month: '2-digit' }).format(new Date(`${value}T00:00:00Z`));
  return html`<main>${staffNav(admin, 'now')}${heading('Resumo do dia', '/equipe')}${dayField(value)}<h2>${date[0].toUpperCase()}${date.slice(1)}</h2><div id="totais">${facts(entered, out)}</div>
${list.length ? html`<div class="room-list report">${list.map((s) => sessionFold(s, rooms))}</div>` : html`<p class="soft">Nenhum culto cadastrado e nenhuma criança neste dia.</p>`}<a class="btn alt" href="/equipe">Voltar para hoje</a></main>`;
};

// Entrada e saída sem QR Code: só o administrador, e fica registrado com o nome de quem liberou.
export const NOT_TOLD = 'Pessoa não informada';
export const manualPage = ({ kind, child: c, people }) => { const entry = kind === 'entrada'; return html`<main>${staffNav(true, 'now')}${heading(entry ? 'Dar entrada' : 'Dar saída', entry ? '/equipe/criancas' : '/equipe')}
<div class="row">${kidPic(c)}<div><h3>${c.name}</h3><p class="soft">${roomName(c.room)}${!entry && `, desde ${time(c.inside_at)}`}</p></div></div>${foodNote(c.food)}
<p class="msg warn">Use só quando não der para ler o QR Code. Confira quem está ${entry ? 'trazendo' : 'levando'} a criança.</p>
<form method="post" action="/equipe/${entry ? 'entrada' : 'saida'}/${c.id}">${whoField(entry ? 'Quem trouxe a criança' : 'Quem levou a criança', people)}
<p class="soft">Fica registrado o seu nome, o dia, a hora e que foi liberado pelo administrador.</p><button class="${entry ? 'in' : 'out'}">${entry ? 'Confirmar entrada' : 'Confirmar saída'}</button></form></main>`; };

export const callState = (call) => (call.seen_at ? `O responsável respondeu às ${time(call.seen_at)}: está a caminho.` : `Aviso enviado no app às ${time(call.at)}. Ainda sem resposta.`);
// No computador abre direto o WhatsApp Web; no celular, o aplicativo. Quem envia é a pessoa da equipe, pelo WhatsApp dela.
function whatsappButton(phone, text, label) {
  const mobile = /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
  const href = mobile ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : `https://web.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;
  return html`<a class="btn" target="_blank" rel="noopener" href="${href}">${label || (mobile ? 'Abrir WhatsApp com a mensagem pronta' : 'Abrir WhatsApp Web com a mensagem pronta')}</a>`;
}

export const callPop = (info) => html`<h2>Chamar responsável</h2>${callBody(info)}`;
export const callPage = ({ admin, ...info }) => html`<main>${staffNav(admin, 'now')}${heading('Chamar responsável', '/equipe')}${callBody(info)}</main>`;
const callBody = ({ child: c, person: p, call, church, sent }) => html`<div class="row">${kidPic(c)}<div><h3>${c.name}</h3><p class="soft">${roomName(c.room)}</p>${calledBadge(c.stats)}</div></div>
<div class="row">${pic('pessoa', p)}<div><h3>${p.name}</h3><p class="soft">${p.relation}, ${p.whatsapp ? formatWhatsapp(p.whatsapp) : 'sem WhatsApp no cadastro'}</p></div></div>
${call && html`<section class="card"><p>${call.reason}<br><span class="soft">Quem chamou: ${call.by_name}</span></p><p id="visto" class="msg" role="status">${callState(call)}</p>
<p class="soft">${sent > 0 ? 'A notificação foi enviada ao celular da família. Se ninguém responder, mande também pelo WhatsApp:' : 'O aviso só aparece com o app aberto no celular da família. Mande também pelo WhatsApp:'}</p>
${p.whatsapp && whatsappButton(p.whatsapp, t('whatsapp', { responsavel: p.name.split(' ')[0], igreja: church, crianca: c.name, sala: c.room ? `sala ${c.room}` : 'sala do Kids', motivo: call.reason, equipe: call.by_name }))}</section>`}
<form method="post" action="/equipe/chamar/${c.id}"><label>Motivo<select name="reason">${options().reasons.map((r) => html`<option>${r}</option>`)}</select></label><label>Detalhe (se quiser)<input name="detail" maxlength="200"></label>
<button class="${call ? 'alt' : ''}">${call ? 'Chamar de novo' : 'Chamar'}</button></form>`;

// A foto de hoje e as 3 anteriores, para a equipe comparar com quem está na frente.
// Fotos anteriores, pequenas. Tocar em uma troca com a foto grande (tela.js); tocar de novo desfaz.
const older = (name, old, face) => old?.length > 0 && html`<div><small>Antes: ${name.split(' ')[0]}</small>${old.map((h) => { const label = `Foto de ${name} até ${dateOf(h.at)}`; return html`<button type="button" data-troca="${face}" aria-label="Ver grande: ${label}"><img src="/foto/historico/${h.id}" alt="${label}"></button>`; })}</div>`;

// `back` é para onde o administrador volta depois de criar o culto: ler~código, entrada~criança ou chamar~criança.
const problemText = (problem, admin, back) => html`<h1>${problem.title}</h1><p>${problem.text}</p>${problem.next && html`<p class="msg">${problem.next}</p>`}${problem.create && (may(admin, 'events')
  ? html`<a class="btn" href="/equipe/culto/novo/${back}">Criar culto agora</a>` : html`<p>Peça ao administrador para criar o culto.</p>`)}`;
export const noEventPop = ({ problem, admin, back }) => problemText(problem, admin, back);
export const noEventPage = ({ problem, admin, title, up, back }) => html`<main>${staffNav(admin, 'now')}${heading(title, up)}${problemText(problem, admin, back)}</main>`;
export const resultPage = ({ pass: p, problem, admin }) => problem
  ? html`<div class="status no" role="alert">${t('ler_nao')}</div><main>${problemText(problem, admin, `ler~${p?.id}`)}<a class="btn${problem.create && may(admin, 'events') ? ' alt' : ''}" href="/equipe/camera">Ler outro QR Code</a></main>`
  : html`<main class="verify"><div class="status ${isEntry(p) ? 'entry' : ''}">${isEntry(p) ? t('ler_entrada') : t('ler_retirada')}</div><div class="faces">
<section class="who"><div class="face">${pic('crianca', { id: p.child_id, name: p.child, has_photo: p.child_photo })}</div><div><h1>${p.child}</h1><p>${ageText(p.birth)}</p><p class="named">${roomIcon(p.room_icon)}<strong>${p.room || 'Sala a definir'}</strong></p></div></section>
<section class="who"><div class="face">${pic('pessoa', { id: p.person_id, name: p.person, has_photo: p.person_photo })}</div><div><p class="soft">${isEntry(p) ? 'Fez o cadastro' : 'Quem vai retirar'}</p><h2>${p.person}</h2><p>${p.relation}</p>${(p.cpf_mask || p.cpf) && html`<p class="soft">CPF <span class="nowrap">${p.cpf_mask || maskCpf(p.cpf)}</span></p>`}</div></section>
${foodNote(p.food)}${calledBadge(p.stats)}${(p.child_old?.length > 0 || p.person_old?.length > 0) && html`<div class="before">${older(p.child, p.child_old, 0)}${older(p.person, p.person_old, 1)}</div>`}</div>
<form method="post" action="/equipe/confirmar/${p.id}"><a class="btn alt" href="/equipe">Cancelar</a><button class="dark">${isEntry(p) ? t('ler_botao_entrada') : t('ler_botao_retirada')}</button></form></main>`;

const count = (n) => (n === 1 ? '1 criança' : `${n || 'Nenhuma'} ${n ? 'crianças' : 'criança'}`);
export const roomsPage = ({ children, rooms, notice }) => html`<main>${manageTop(true, 'salas', notice)}
<div class="row"><h2 class="grow">Salas</h2>${iconLink('plus', 'Adicionar sala', '/equipe/sala/nova', 'fill')}</div>
${rooms.length ? html`<ul>${rooms.map((r) => html`<li class="row room">${roomIcon(r.icon, 'big') || html`<span class="sala big none" aria-hidden="true">${r.name[0]}</span>`}<div class="grow"><strong>${r.name}</strong>${roomAges(r) || html` <a class="ages-of none" href="/equipe/sala/${r.id}">Colocar idade</a>`}<p class="soft">${count(children.filter((c) => c.room === r.name).length).toLowerCase()}</p></div>${iconLink('pencil', `Editar sala ${r.name}`, `/equipe/sala/${r.id}`)}${removeButton(`Remover sala ${r.name}`, `/equipe/salas/${r.id}/excluir`)}</li>`)}</ul>` : html`<p class="soft">Nenhuma sala ainda.</p>`}</main>`;

const roomFilter = (children, rooms) => children.length > 0 && html`<div class="per-room" role="group" aria-label="Mostrar só uma sala"><button type="button" data-filtro="" aria-pressed="true">Todas <strong>${children.length}</strong></button>${[...rooms, null].map((r) => [r, children.filter((c) => (c.room || null) === (r?.name || null)).length]).filter(([r, n]) => r || n).map(([r, n]) => html`<button type="button" data-filtro="${r ? r.name : '-'}" aria-pressed="false">${roomIcon(r?.icon)}${r ? r.name : 'Sem sala'} <strong>${n}</strong></button>`)}</div>`;
export const childrenPage = ({ admin, children, rooms, notice }) => html`<main>${manageTop(admin, 'criancas', notice)}
${admin && html`<h2>Crianças</h2>`}${roomFilter(children, rooms)}${children.length > 0 && searchBox}
${children.map((c) => html`<section class="card kid-card" data-na-sala="${c.room || '-'}" data-child="${c.id}" data-name="${c.name}"><div class="row">${kidPic(c)}<div class="grow"><h3>${c.name}</h3><p class="soft">${ageText(c.birth)}</p>${parentsLine}${calledBadge(c.stats)}</div>${allowed('report') && iconLink('clock', `Histórico de ${c.name}`, `/equipe/historico/${c.id}`)}</div>${foodNote(c.food)}
${html`<div class="row"><form class="grow" method="post" action="/equipe/criancas/${c.id}/sala"><label><span>Sala</span><select name="room" data-auto><option value="">${!c.room_id && c.room ? `${c.room} (idade)` : 'Pela idade'}</option>${rooms.map((r) => html`<option value="${r.id}" ${r.id === c.room_id ? html`selected` : ''}>${r.name}</option>`)}</select></label></form>${may(admin, 'manual') && (c.inside ? html`<a class="mini out" href="/equipe/saida/${c.id}">Dar saída</a>` : html`<a class="mini in" href="/equipe/entrada/${c.id}">Dar entrada</a>`)}</div>`}</section>`)}
${!children.length && html`<p class="soft">Nenhuma criança cadastrada ainda.</p>`}</main>`;

// Uma família por cartão: quem fez o cadastro, os outros responsáveis e, abaixo, os filhos.
// O aviso é do aparelho de quem fez o cadastro. Sem ele ativo, a equipe pode cobrar pelo WhatsApp.
const alertTag = (on) => html`<span class="tag ${on ? 'yes' : 'call'}">${on ? 'Aviso ativo' : 'Sem aviso'}</span>`;
// Quem aceitou a política de privacidade, e qual versão. `consents` traz o último aceite de cada conta.
const policyLine = (c) => html`<p class="${c?.version === VERSION ? 'soft' : 'late'}">${!c ? 'Ainda não aceitou a política de privacidade' : `Política de privacidade aceita em ${new Date(c.at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}${c.version === VERSION ? '' : ', versão antiga'}`}</p>`;
// O nome completo cabe em uma linha: quanto mais comprido, menor a letra.
const oneLine = (name) => html`<strong class="one-line${name.length > 34 ? ' xs' : name.length > 28 ? ' s' : ''}" title="${name}">${name}</strong>`;
export const parentsPage = ({ families, alerts, consents = new Map(), church, link }) => html`<main>${manageTop(true, 'pais')}
<h2>Pais cadastrados: ${families.length}</h2>${families.length > 0 && html`<p class="soft">Com aviso ativo: ${families.filter((f) => alerts.has(f.uid)).length} de ${families.length}</p>`}${families.length > 0 && html`<label>Buscar<input type="search" id="busca-pais" placeholder="Nome dos pais ou da criança" autocomplete="off"></label><label class="check"><input type="checkbox" id="sem-aviso"><span>Mostrar só quem está sem aviso</span></label><p class="soft" id="achados-pais" role="status" hidden></p>`}
${families.map(({ uid, people, children }) => html`<section class="card family" data-aviso="${alerts.has(uid) ? 'sim' : 'nao'}" data-familia="${[...people, ...children].map((x) => x.name).join(' ')}">
${people.map((p) => html`<div class="row">${pic('pessoa', p)}<div class="grow">${oneLine(p.name)}<div class="under"><p class="soft">${p.relation}${p.whatsapp && html`, <span class="phone">${formatWhatsapp(p.whatsapp)}</span>`}</p>${p.is_self && (alerts.has(uid) || !p.whatsapp ? alertTag(alerts.has(uid)) : whatsappButton(p.whatsapp, t('cobrar_aviso', { responsavel: p.name.split(' ')[0], igreja: church, link }), 'Pedir aviso'))}</div></div></div>`)}
${children.map((c) => html`<a class="row kid-line" href="/equipe/historico/${c.id}">${pic('crianca', c)}<span class="grow">${oneLine(c.name)}<small class="soft">${ageText(c.birth)}</small></span></a>`)}${!children.length && html`<p class="soft">Nenhum filho cadastrado</p>`}
${POLICY && policyLine(consents.get(uid))}</section>`)}
${!families.length && html`<p class="soft">Nenhum responsável cadastrado ainda.</p>`}</main>`;

const area = (name, value, rows, extra = '') => html`<textarea name="${name}" rows="${rows}" ${extra}>${value}</textarea>`;
export const settingsPage = ({ settings: s, message, notice }) => {
  const o = options();
  return html`<main>${manageTop(true, 'ajustes', notice, message)}
<form method="post" action="/equipe/ajustes"><label>Nome que aparece no app<input name="church_name" value="${s.church_name}" maxlength="60" required></label>
<label>Motivos para chamar os pais<small>Um em cada linha.</small>${area('reasons', o.reasons.join('\n'), Math.max(4, o.reasons.length + 1), html`required`)}</label>
<label>Parentescos<small>Um em cada linha.</small>${area('relations', o.relations.join('\n'), Math.max(4, o.relations.length + 1), html`required`)}</label>
${POLICY && html`<label>Nome oficial da igreja<small>Este e os dois campos abaixo aparecem na política de privacidade.</small><input name="owner" value="${o.owner}" maxlength="120"></label>
<div class="two"><label>CNPJ<input name="cnpj" value="${o.cnpj}" maxlength="18" placeholder="00.000.000/0000-00"></label><label>E-mail para as famílias<input type="email" name="contact" value="${o.contact}" maxlength="120"></label></div>`}
<button>Salvar</button></form>
<h2>Também dá para editar</h2><ul class="rooms">${[['salas', 'Salas e idades'], ['cadastro', 'Campos obrigatórios do cadastro'], ['gerenciar', 'Equipe e acessos'], ['frases', 'Frases e mensagens'], ['aparencia', 'Logotipo, fundo e cores']].map(([key, text]) => html`<li><a href="/equipe/${key}">${text}</a></li>`)}</ul></main>`;
};

// Tudo o que o cadastro pede. Com `why`, o campo fica marcado e travado, porque o app não funciona sem ele.
const FIELDS = [
  ['Conta', [[null, 'E-mail', { why: 'É com ele que a família entra.' }]]],
  ['Pais, responsáveis e autorizados', [[null, 'Nome', { why: 'Aparece na entrada e na retirada.' }], ['relation', 'Parentesco'], ['whatsapp', 'WhatsApp', { tip: 'Sem ele, não dá para chamar pelo WhatsApp.' }], ['person_cpf', 'CPF'], ['person_photo', 'Foto do rosto', { tip: 'Sem ela, a pessoa não consegue gerar o QR Code.' }]]],
  ['Crianças', [[null, 'Nome', { why: 'Identifica a criança.' }], [null, 'Data de nascimento', { why: 'Define a idade e a sala.' }], ['child_cpf', 'CPF'], ['rg', 'RG'], ['food', 'Restrição alimentar'], ['child_photo', 'Foto da criança', { tip: 'Sem ela, não dá para gerar o QR Code.' }], [null, 'Autorização do responsável', { why: 'Permite guardar os dados da criança.' }]]],
];
export const requiredPage = ({ notice }) => html`<main>${manageTop(true, 'cadastro', notice)}
<h2>Campos do cadastro</h2><p class="soft">Marcado é obrigatório. Desmarcado, a família pode deixar em branco.</p>
<form method="post" action="/equipe/cadastro">${FIELDS.map(([title, fields]) => html`<fieldset class="fields"><legend>${title}</legend>${fields.map(([key, label, { why, tip } = {}]) => html`<label class="check"><input type="checkbox" ${key ? html`name="${key}" value="1"` : html`disabled`} ${(!key || required(key)) && html`checked`}><span>${label}${(why || tip) && html`<small>${why ? `Sempre obrigatório. ${why}` : tip}</small>`}</span></label>`)}</fieldset>`)}
<label class="check"><input type="checkbox" name="ask_rg" value="1" ${options().rg && html`checked`}><span>Mostrar o campo RG<small>Se estiver obrigatório, ele sempre aparece.</small></span></label><button>Salvar</button></form></main>`;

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

const dayName = (at) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: '2-digit' }).format(new Date(at));
const removeCall = (k) => removeButton(`Excluir chamado de ${k.child || ''} às ${time(k.at)}`, `/equipe/chamados/${k.id}/excluir`);

// O filtro de datas, igual em Relatório e Chamados.
const filterBar = (base, f) => html`<nav class="tabs">${Object.entries({ ...TYPES, periodo: 'Período' }).map(([key, label]) => html`<a href="${base}/${key}" ${key === f.type ? html`aria-current="page"` : ''}>${label}</a>`)}</nav>
${f.type === 'periodo' ? html`<div class="two range" data-periodo="${base}/periodo"><label>De<input type="date" value="${f.from}" required></label><label>Até<input type="date" value="${f.to}" required></label></div>`
    : html`<div class="row">${iconLink('back', 'Anterior', `${base}/${f.type}/${f.offset - 1}`)}<h3 class="grow center">${f.label}</h3>${f.offset < 0 ? iconLink('next', 'Próximo', `${base}/${f.type}/${f.offset + 1}`) : html`<span class="sym"></span>`}</div>`}`;
// Só o que aconteceu: o culto abre as salas com chamado, e a sala abre quem foi chamado.
const calledKid = (list, dated) => html`<li><h3><a href="/equipe/historico/${list[0].child_id}">${list[0].child}</a></h3>${list.map((k) => html`<div class="call-item row"><div class="grow"><strong class="when">${time(k.at)}</strong>${dated && html` <span class="soft">${dayName(k.at)}</span>`}<br>${k.reason}<br><span class="soft">Quem chamou: ${k.by_name}${k.parent && html`<br>Responsável: ${k.parent}`}</span>${k.seen_at ? html`<br><span class="in">Respondeu às ${time(k.seen_at)}</span>` : k.last && html`<br><span class="late">Sem resposta</span>`}</div>${removeCall(k)}</div>`)}</li>`;
export function callsPage({ filter, called, moves, events, rooms, notice }) {
  const by = (list, key) => [...list.reduce((all, k) => all.set(k[key], [...(all.get(k[key]) || []), k]), new Map())];
  const groups = callsByEvent({ moves, calls: called, events });
  return html`<main>${manageTop(true, 'chamados', notice)}<h2>Chamados</h2>${filterBar('/equipe/chamados', filter)}
${groups.length ? html`<div class="room-list report calls">${groups.map(({ key, event, calls: list }) => fold(`chamados ${key}`, html`<span class="grow"><strong>${event ? event.name : NO_EVENT}</strong>${event && html`<br><small class="soft">${eventWhen(event)}</small>`}</span><span class="end">${callBadge(list.length)}</span>`,
    html`<div class="room-list">${by(list, 'room').sort(([a], [b]) => (a ? rooms.findIndex((r) => r.name === a) : 99) - (b ? rooms.findIndex((r) => r.name === b) : 99)).map(([name, some]) => fold(`chamados ${key} ${name || ''}`, html`<span class="named">${roomTitle(rooms, name)}</span><span class="end">${callBadge(some.length)}</span>`, html`<ul>${by(some, 'child_id').map(([, own]) => calledKid(own, !event))}</ul>`))}</div>`))}</div>` : html`<p class="soft">Nenhum chamado.</p>`}</main>`;
}

// Todos os que têm conta e os adicionados só pelo e-mail (pessoas.js). Tornar administrador fica na edição da pessoa.
export const peoplePage = ({ rows, me, notice }) => html`<main>${staffNav(true, 'manage')}${heading('Adicionar pessoa', '/equipe/gerenciar')}${notice && html`<p class="msg" role="status">${notice}</p>`}
<details class="room-fold add-mail"><summary><strong class="grow">Adicionar pelo e-mail</strong></summary><form method="post" action="/equipe/membros"><label>Nome<input name="name" maxlength="120" required></label><label>E-mail que a pessoa vai usar para entrar<input type="email" name="email" required></label><label class="switch"><span>Professor</span><input type="checkbox" role="switch" name="teacher" value="1" checked></label><p class="soft">No primeiro acesso, vale o cadastro que a pessoa preencher.</p><button>Adicionar</button></form></details>
<div class="search thin"><input id="busca-pessoas" type="search" placeholder="Buscar por nome" aria-label="Buscar pessoa por nome ou e-mail" autocomplete="off"><p id="achadas" class="soft" role="status" hidden>Ninguém encontrado.</p></div>
<ul class="everyone">${rows.map((r) => { const name = r.name || r.email; const what = r.waiting ? 'Ainda não entrou' : r.person ? r.person.relation : 'Sem cadastro preenchido'; const fixed = r.role === 'admin' || r.email === me; return html`<li data-pessoa="${r.name} ${r.email}"><div class="row">${pic('pessoa', r.person || { id: 'x', name })}<div class="grow"><strong class="${r.name ? '' : 'mail'}">${name}</strong><p class="soft">${what}${!fixed && html`<b class="teacher" ${r.role === 'staff' ? '' : html`hidden`}>, professor</b>`}</p>${!r.person && r.name && html`<p class="soft mail">${r.email}</p>`}${!r.email && html`<p class="soft">Precisa abrir o app para poder liberar.</p>`}</div>
${r.waiting && !fixed && removeButton(`Remover ${name}`, '/equipe/membros/apagar', html`<input type="hidden" name="email" value="${r.email}">`)}${fixed ? badge(r.role) : html`<label class="switch"><input type="checkbox" role="switch" data-professor="${r.email}" data-nome="${name}" aria-label="Professor: ${name}" ${r.role === 'staff' ? html`checked` : ''} ${r.email ? '' : html`disabled`}></label>`}</div>
${!fixed && html`<div class="ask" hidden><p>Vai ver os dados de todas as crianças.</p><button type="button">Confirmar</button></div><p class="msg err" role="alert" hidden></p>`}</li>`; })}</ul></main>`;
export const memberPage = ({ member: m }) => html`<main>${staffNav(true, 'manage')}${heading('Editar pessoa', '/equipe/gerenciar')}
<form method="post" action="/equipe/membros/editar"><input type="hidden" name="old" value="${m.email}"><label>Nome<input name="name" value="${m.name}" maxlength="120" required></label><label>E-mail que a pessoa usa para entrar<input type="email" name="email" value="${m.email}" required></label>
<fieldset><legend>Acesso</legend>${['staff', 'admin'].map((r) => html`<label class="check"><input type="radio" name="role" value="${r}" ${r === m.role ? html`checked` : ''}><span><strong>${roleName(r)}</strong></span></label>`)}</fieldset><button>Salvar</button></form></main>`;

export const roomPage = ({ room: r, message }) => html`<main>${staffNav(true, 'manage')}${heading(r ? 'Editar sala' : 'Nova sala', '/equipe/salas')}${error(message)}
<form method="post" action="/equipe/salas${r && `/${r.id}`}"><label>Nome da sala<input name="name" value="${r?.name}" maxlength="40" required></label>
<fieldset><legend>Idade das crianças</legend><div class="ages"><label>De<input type="number" name="from" value="${r?.from}" min="0" max="17" inputmode="numeric" required></label><label>Até<input type="number" name="to" value="${r?.to}" min="0" max="17" inputmode="numeric" required></label><span>anos</span></div><p class="soft">Quem tem esta idade já entra nesta sala. Use 0 para bebês.</p></fieldset>
<fieldset><legend>Ícone da sala</legend>${GROUPS.map(([ages, icons]) => html`<p class="soft">${ages}</p><div class="pick">${Object.entries(icons).map(([key, [name]]) => html`<label><input type="radio" name="icon" value="${key}" ${r?.icon === key ? html`checked` : ''}>${roomIcon(key)}<span>${name}</span></label>`)}</div>`)}</fieldset>
<button>Salvar</button></form></main>`;

// Uma chavinha salva sozinha ao ser tocada.
export const accessPage = ({ saved, notice }) => html`<main>${staffNav(true, 'manage')}${heading('Liberações', '/equipe/gerenciar')}${notice && html`<p class="msg" role="status">${notice}</p>`}
<div class="room-list">${Object.entries(ACCESS).map(([who, [name, groups]]) => { const can = accessOfRole(who === 'admin' ? 'admin' : 'staff', '', saved); return html`<details class="room-fold" data-chave="liberar ${who}"><summary><strong class="grow">O que o ${name.toLowerCase()} faz</strong></summary>
<form method="post" action="/equipe/liberacoes/${who}">${groups.map(([title, list]) => html`<fieldset><legend>${title}</legend>${list.map(([key, label, tip]) => html`<label class="switch"><span>${label}${tip && html`<small>${tip}</small>`}</span><input type="checkbox" role="switch" ${key ? html`name="${key}" value="1" data-auto` : html`disabled`} ${(!key || can(key)) && html`checked`}></label>`)}</fieldset>`)}</form></details>`; })}</div></main>`;
export const managePage = ({ me, staff, notice }) => html`<main>${manageTop(true, 'gerenciar', notice)}
<div class="row"><h2 class="grow">Equipe</h2>${iconLink('plus', 'Adicionar pessoa', '/equipe/pessoa/nova', 'fill')}${iconLink('config', 'Configurar liberações', '/equipe/liberacoes')}</div>
<ul class="team">${staff.map((m) => html`<li class="card"><div class="row"><div class="grow"><h3 class="${m.name ? '' : 'mail'}">${m.name || m.email}</h3><p>${badge(m.role)}${m.email === me && html` <span class="soft">Você</span>`}</p>${m.access && html`<p class="soft">${m.access.total ? `${m.access.month} ${m.access.month === 1 ? 'acesso' : 'acessos'} no mês, último ${day(m.access.last)}` : 'Nenhum acesso ainda'}</p>`}</div>${iconLink('pencil', `Editar ${m.name || m.email}`, m.email === me ? '/meus-dados' : `/equipe/pessoa/${encodeURIComponent(m.email)}`)}${m.email !== me && removeButton(`Remover ${m.name || m.email} da equipe`, '/equipe/membros/excluir', html`<input type="hidden" name="email" value="${m.email}">`)}</div></li>`)}</ul></main>`;

const typeTabs = (type, href) => html`<nav class="tabs">${Object.entries(TYPES).map(([key, label]) => html`<a href="${href(key)}" ${key === type ? html`aria-current="page"` : ''}>${label}</a>`)}</nav>`;
const callList = (list, admin) => html`<ul>${list.map((k) => html`<li class="row"><div class="grow"><strong>${day(k.at)}</strong><br><span class="soft">${k.reason}. Quem chamou: ${k.by_name}.</span></div>${may(admin, 'chamados') && removeCall(k)}</li>`)}</ul>`;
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
export const sessionBody = ({ session: s, rooms, admin, id }) => html`<div class="row"><p class="grow">${count(s.kids)}${s.calls > 0 && html` ${callBadge(s.calls)}`}</p>${may(admin, 'events') && iconLink('pencil', `Editar ${s.name}`, `/equipe/culto/${id}/editar`)}</div>${sessionRooms(s, rooms)}`;
// Cada sala tem o seu gráfico e a sua lista prontos; o botão só mostra um deles (grafico.js).
export function reportPage({ admin, filter, list, rooms }) {
  const kidsIn = (name) => new Set(list.flatMap((s) => s.rooms.filter((r) => name === undefined || r.name === name).flatMap((r) => r.kids.map((c) => c.id)))).size;
  const names = [...rooms.map((r) => r.name), ...(kidsIn(null) ? [null] : [])];
  const only = (name) => list.map((s) => { const r = s.rooms.find((x) => x.name === name); return r && { ...s, key: `${s.key} so`, rooms: [r], kids: r.kids.length, calls: r.calls }; }).filter(Boolean);
  const view = (key, found) => html`<section class="stack" data-visao="${key}" ${key ? html`hidden` : ''}>${chart(bars(found, filter.type, (filter.end - filter.start) / 864e5), rooms)}
${found.length ? html`<div class="room-list report">${found.map((s) => sessionFold(s, key ? rooms.filter((r) => r.name === s.rooms[0].name) : rooms))}</div>` : html`<p class="soft">Nenhuma presença neste período.</p>`}</section>`;
  const button = (key, label, n, color) => html`<button type="button" data-visao="${key}" aria-pressed="${String(!key)}">${color && html`<i style="background:${color}"></i>`}${label} <strong>${n}</strong></button>`;
  return html`<main>${manageTop(admin, 'relatorio', null, null, 'Relatório')}<h2>Crianças presentes</h2>${filterBar('/equipe/relatorio', filter)}
${kidsIn() > 0 && html`<div class="per-room" role="group" aria-label="Mostrar só uma sala">${button('', 'Todas', kidsIn())}${names.map((name) => button(`sala ${name || ''}`, name || 'Sem sala', kidsIn(name), roomColor(rooms, name)[0]))}</div>`}
${view('', list)}${kidsIn() > 0 && names.map((name) => view(`sala ${name || ''}`, only(name)))}</main>`;
}

// Cultos do mês, do mais novo para o mais antigo, e os próximos já marcados.
export const eventPage = ({ admin, event: e, events, moves, rooms, room, calls: called, notice }) => {
  const s = eventTotals(e, events, presences(moves));
  const over = Date.now() > Date.parse(`${e.day}T${e.to}:00-03:00`);
  const groups = [...rooms.map((r) => r.name), null].map((name) => [name, s.kids.filter((k) => (room(k.child_id) || null) === name)]).filter(([, list]) => list.length);
  return html`<main>${staffNav(admin, 'now')}${heading(e.name, '/equipe/calendario')}${notice && html`<p class="msg" role="status">${notice}</p>`}
<div class="row"><p class="grow">${eventWhen(e)}</p>${may(admin, 'events') && html`${iconLink('pencil', `Editar ${e.name}`, `/equipe/culto/${e.id}/editar`)}${removeButton(`Remover ${e.name}`, `/equipe/cultos/${e.id}/excluir`)}`}</div>
<div class="facts three"><div>${t('resumo_entraram')}<strong>${s.entered}</strong></div><div>${t('resumo_sairam')}<strong>${s.out}</strong></div><div>${t('resumo_faltam')}<strong>${s.left}</strong></div></div>
<p>${called ? `Pais chamados: ${times(called)}.` : 'Nenhum chamado neste culto.'}</p>${over && s.left > 0 && html`<p class="msg warn">${s.left === 1 ? '1 criança ficou' : `${s.left} crianças ficaram`} sem a baixa de saída.</p>`}
${groups.map(([name, list]) => html`<section class="stack"><h2 class="named">${roomTitle(rooms, name)}</h2><p class="soft">${count(list.length)}</p><ul class="rooms">${list.map((k) => html`<li><a href="/equipe/historico/${k.child_id}">${k.child}</a><span>${time(k.at)}${k.out ? ` às ${time(k.out)}` : html` <span class="soft">sem saída</span>`}</span></li>`)}</ul></section>`)}
${!s.entered && html`<p class="soft">Nenhuma criança ainda. Contam as entradas de 1 hora antes até o fim do culto.</p>`}</main>`;
};
// Culto criado na porta: já vem com hoje, a hora de agora e 2 horas de duração.
export const eventNow = (now = Date.now()) => ({ day: today(), from: time(now), to: time(now + 2 * 3600e3) > time(now) ? time(now + 2 * 3600e3) : '23:59' });
export const backTo = (back) => (/^(ler|entrada|chamar)~[\w-]+$/.test(back || '') ? `/equipe/${back.replace('~', '/')}` : '');
export const newEvent = (from) => (backTo(from) ? { event: eventNow(), back: from } : /^dia~\d{4}-\d\d-\d\d$/.test(from || '') ? { event: { day: from.slice(4) } } : {});
export const eventForm = ({ event: e, message, back }) => html`<main>${staffNav(true, 'now')}${heading(e?.id ? 'Editar culto' : 'Novo culto', e?.id ? `/equipe/culto/${e.id}` : '/equipe')}${error(message)}
<form method="post" action="/equipe/cultos${e?.id && `/${e.id}`}">${back && html`<input type="hidden" name="back" value="${back}">`}<label>Nome do culto<input name="name" value="${e?.name}" maxlength="40" placeholder="Culto da manhã" required></label>
<label>Dia<input type="date" name="day" value="${e?.day || today()}" required></label>
<div class="two"><label>Começa às<input type="time" name="from" value="${e?.from}" required></label><label>Termina às<input type="time" name="to" value="${e?.to}" required></label></div>
<p class="soft">A entrada das crianças abre 1 hora antes e fecha no fim do culto.</p><button>Salvar</button></form></main>`;

// Os números das cores ficam junto do calendário, para o administrador ver o efeito na hora.
const levelsForm = (draft, message) => html`${error(message)}<form method="post" action="/equipe/cores"><p class="soft">A partir de quantas crianças no dia. Menos que o azul fica verde.</p><div class="ages levels-in">${LEVELS.slice(1).map(([key, name], i) => html`<label>${name}<input type="number" name="${key}" value="${draft?.[key] ?? options().levels[i]}" min="2" max="999" inputmode="numeric" required></label>`)}</div><button>Salvar</button></form>`;
const panelButton = (key, label, symbol, open) => html`<button type="button" class="sym" data-painel="${key}" aria-pressed="${String(Boolean(open))}" aria-label="${label}" title="${label}">${icon(ICONS[symbol])}</button>`;
export const AHEAD = 12; // meses para a frente, para ver e marcar os próximos cultos
export const calendarPage = ({ admin, notice, message, draft, offset, label, data }) => html`<main>${manageTop(admin, 'calendario', notice, null, 'Calendário')}
${calendarSection({ data, label, previous: `/equipe/calendario/${offset - 1}`, next: offset < AHEAD && `/equipe/calendario/${offset + 1}`, link: (id) => `/equipe/historico/${id}`, service: (id) => `/equipe/culto/${id}`,
    add: may(admin, 'events') && ((day) => iconLink('plus', 'Adicionar culto neste dia', `/equipe/culto/novo/dia~${day}`, 'fill')),
    tools: html`<div class="row panels">${panelButton('medias', 'Média de cada culto no mês', 'chart')}${may(admin, 'ajustes') && panelButton('cores', 'Mudar as cores', 'look', message)}</div>
<section class="card" data-detalhe="medias" hidden><h2>Média de cada culto</h2>${averages(data)}</section>${may(admin, 'ajustes') && html`<section class="card" data-detalhe="cores" ${message ? '' : html`hidden`}><h2>Mudar as cores</h2>${levelsForm(draft, message)}</section>`}` })}</main>`;

export const historyPage = ({ admin, type, child: c, rows, called, notice, moves = [], staff }) => html`<main>${staffNav(admin, 'manage')}${heading('Histórico', '/equipe/criancas')}${notice && html`<p class="msg" role="status">${notice}</p>`}
<div class="row">${kidPic(c)}<div><h3>${c.name}</h3><p class="soft">${ageText(c.birth)}, ${visits(c.stats.visits)} no total</p>${calledBadge(c.stats)}</div></div>
${typeTabs(type, (key) => `/equipe/historico/${c.id}/${key}`)}
${rows.length ? html`<ul class="rooms">${rows.map((r) => html`<li><strong>${r.label}</strong><span>${visits(r.visits)}${r.calls > 0 && `, ${calls(r.calls)}`}</span></li>`)}</ul>` : html`<p class="soft">Nenhuma presença ainda.</p>`}
${moves.length > 0 && html`<h2>Entradas e saídas</h2><ul>${moves.slice(0, 30).map((k) => html`<li class="moves">${moveCard(k, staff, day, admin)}</li>`)}</ul>`}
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

// Um cartão por criança: a foto dela e as dos responsáveis, duas por linha, só com o primeiro nome. Tocar em uma foto abre ela grande, com o nome completo e as antigas.
const face = (kind, x, text, corner) => html`<figure><a href="/equipe/foto/${kind}/${x.id}" aria-label="Ver a foto de ${x.name}">${pic(kind, x)}${corner}</a><figcaption><strong>${x.name.split(' ')[0]}</strong>${text && html` <span class="soft">${text}</span>`}</figcaption></figure>`;
export const albumPeople = (people) => html`${people.map((p) => face('pessoa', p, p.relation))}`;
export const albumPage = ({ children, rooms, notice, people }) => html`<main>${manageTop(true, 'fotos', notice)}
<div class="row"><h2 class="grow">Fotos</h2>${iconLink('clock', 'Fotos trocadas', '/equipe/fotos/trocadas')}</div>${children.length > 0 && html`<div class="search thin"><input id="busca" type="search" placeholder="Buscar por nome" aria-label="Buscar por nome da criança ou do responsável" autocomplete="off"><p id="achados" class="soft" role="status" hidden></p></div>`}${roomFilter(children, rooms)}
<ul class="album">${children.map((c) => html`<li class="card" data-child="${c.id}" data-name="${c.name}" data-na-sala="${c.room || '-'}">${face('crianca', c, ageText(c.birth), html`<span class="in-room">${roomIcon(c.room_icon)}${c.room || 'Sem sala'}</span>`)}<div data-familia="${c.uid}">${people && albumPeople(people)}</div></li>`)}</ul>
${!children.length && html`<p class="soft">Nenhuma criança cadastrada ainda.</p>`}</main>`;
export const photoCard = ({ kind, row, old }) => html`<h2>${row.name}</h2><div class="big-photo">${pic(kind, row)}</div>${old.length > 0 && html`<h3>Fotos antigas</h3><div class="photos">${old.map((h) => html`<figure>${pic('historico', { ...h, has_photo: true })}<figcaption>Até ${dateOf(h.at)}</figcaption></figure>`)}</div><p><a href="/equipe/fotos/trocadas">Ver ou apagar fotos trocadas</a></p>`}`;
export const photosPage = ({ changes, more, notice }) => html`<main>${manageTop(true, 'fotos', notice)}
${heading('Fotos trocadas', '/equipe/fotos')}
<ul>${changes.map((h) => html`<li class="card"><div class="row"><div class="grow"><h3>${h.name}</h3><p class="soft">${h.kind === 'crianca' ? 'Criança' : 'Responsável'}, trocada em ${day(h.at)}</p></div>${removeButton('Apagar foto antiga', `/equipe/fotos/${h.id}/excluir`)}</div>
<div class="row"><figure>${pic('historico', { ...h, has_photo: true })}<figcaption>Antes</figcaption></figure>${h.now ? html`<figure>${pic(h.kind, h.now)}<figcaption>Atual</figcaption></figure>` : html`<p class="soft">O cadastro foi excluído pela família.</p>`}</div>
</li>`)}</ul>
${!changes.length && html`<p class="soft">Nenhuma foto foi trocada ainda.</p>`}${more && html`<a class="btn alt" href="/equipe/fotos/trocadas/${more}">Ver mais antigas</a>`}</main>`;

export const messagePage = ({ title, text }) => html`<main><h1>${title}</h1><p>${text}</p><a class="btn" href="/">Voltar ao início</a></main>`;
export const fields = { cpf: formatCpf, whatsapp: formatWhatsapp };
