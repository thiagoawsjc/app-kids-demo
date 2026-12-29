// Telas que só existem no app com login do Firebase.
import { html } from './html.js';
import { t } from './textos.js';

const alert = (message, ok) => message && html`<p class="msg ${ok ? '' : 'err'}" role="${ok ? 'status' : 'alert'}">${message}</p>`;
const finger = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9a7.5 7.5 0 0 1 14 0M4 14c.6-1.5.5-2.5.7-3.5M8 19.5c1.200-2.5 1-4.5 1-7a3 3 0 0 1 6 0c0 3-.2 5.5-1.300 8M12 12.5c0 3.5-.2 5.5-1.300 8M18 12.5c0 2.5-.1 4.5-.7 6.5"/></svg>`;
const googleButton = html`<form method="post" action="/google"><button class="google"><svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z"/><path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.200a24 24 0 0 0 0 21.6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.200C6.5 42.6 14.6 48 24 48z"/></svg>Continuar com Google</button></form>`;
const emailField = (email, fill = 'email') => html`<label>Seu e-mail<input type="email" name="email" value="${email}" autocomplete="${fill}" placeholder="nome@gmail.com" required></label>`;

const saveField = (canSave) => (canSave ? html`<label class="check"><input type="checkbox" name="save" value="1" checked><span>Salvar senha neste celular</span></label>` : html`<p class="soft">Para salvar a senha, aceite quando o celular perguntar.</p>`);
const ways = ({ email, google, canSave }) => html`${google && html`${googleButton}<p class="ou">ou use seu e-mail</p>`}
<form method="post" action="/entrar">${emailField(email, 'username')}
<label>Senha<input type="password" name="password" autocomplete="current-password" required></label>
${saveField(canSave)}<button>${t('entrar_botao')}</button></form>
<a class="btn alt" href="/criar">${t('entrar_criar')}</a><a href="/senha">${t('entrar_esqueci')}</a>`;
// `bio` é o e-mail da conta trancada neste celular: a biometria vem primeiro e o resto fica recolhido.
export const enterPage = ({ message, ok, email, bio, ...rest }) => html`<main><h1>${t('entrar_titulo')}</h1>${alert(message, ok)}
${bio ? html`<form method="post" action="/biometria/entrar"><button class="bio">${finger}${t('bio_botao')}</button></form><p class="soft center mail">${bio}</p>
<details class="ways" ${email && html`open`}><summary>${t('bio_outro')}</summary><div class="stack">${ways({ email: email || bio, ...rest })}</div></details>
<form method="post" action="/biometria/sair" data-confirm="1"><button class="link">Tirar minha conta deste celular</button></form>` : ways({ email, ...rest })}</main>`;
export const bioInvite = () => html`<h2 class="beside">${t('bio_convite')}</h2><p>${t('bio_convite_texto')}</p><button type="button" class="bio" data-ativar>${finger}${t('bio_ativar')}</button><button type="button" class="alt" data-depois>${t('bio_depois')}</button>`;

export const createPage = ({ message, email, google, canSave }) => html`<main><h1>${t('criar_titulo')}</h1><p class="soft">${t('criar_texto')}</p>${alert(message)}
${google && html`${googleButton}<p class="ou">ou use seu e-mail</p>`}
<form method="post" action="/criar">${emailField(email, 'username')}
<label>Crie uma senha<small>Use 8 letras ou números, ou mais.</small><input type="password" name="password" minlength="8" autocomplete="new-password" required></label>${saveField(canSave)}<button>Criar conta</button></form>
<a href="/entrar">Já tenho conta</a></main>`;

export const resetPage = ({ message, email }) => html`<main><h1>${t('senha_titulo')}</h1><p class="soft">${t('senha_texto')}</p>${alert(message)}
<form method="post" action="/senha">${emailField(email)}<button>Receber link</button></form><a href="/entrar">Voltar</a></main>`;

export const verifyPage = ({ email, message, ok, google }) => html`<main><h1>${t('confirmar_titulo')}</h1>
<p>${t('confirmar_texto', { email })}</p><div class="msg warn spam"><strong>${t('confirmar_spam')}</strong><p>${t('confirmar_dica')}</p></div>${alert(message, ok)}
<form method="post" action="/confirmado"><button>Já confirmei</button></form>
<form method="post" action="/reenviar"><button class="alt">Enviar o link de novo</button></form>
${google && html`<p class="ou">${t('confirmar_google')}</p>${googleButton}`}
<form method="post" action="/sair"><button class="link">Usar outro e-mail</button></form></main>`;
