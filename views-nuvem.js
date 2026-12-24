// Telas que só existem no app com login do Firebase.
import { html } from './html.js';
import { t } from './textos.js';

const alert = (message, ok) => message && html`<p class="msg ${ok ? '' : 'err'}" role="${ok ? 'status' : 'alert'}">${message}</p>`;
const googleButton = html`<form method="post" action="/google"><button class="google"><svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z"/><path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.200a24 24 0 0 0 0 21.6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.200C6.5 42.6 14.6 48 24 48z"/></svg>Continuar com Google</button></form>`;
const emailField = (email, fill = 'email') => html`<label>Seu e-mail<input type="email" name="email" value="${email}" autocomplete="${fill}" placeholder="nome@gmail.com" required></label>`;

export const enterPage = ({ message, ok, email, google, canSave }) => html`<main><h1>${t('entrar_titulo')}</h1>${alert(message, ok)}
${google && html`${googleButton}<p class="ou">ou use seu e-mail</p>`}
<form method="post" action="/entrar">${emailField(email, 'username')}
<label>Senha<input type="password" name="password" autocomplete="current-password" required></label>
${canSave ? html`<label class="check"><input type="checkbox" name="save" value="1" checked><span>Salvar senha neste celular</span></label>` : html`<p class="soft">Para salvar a senha, aceite quando o celular perguntar.</p>`}<button>${t('entrar_botao')}</button></form>
<a class="btn alt" href="/criar">${t('entrar_criar')}</a><a href="/senha">${t('entrar_esqueci')}</a></main>`;

export const createPage = ({ message, email, google }) => html`<main><h1>${t('criar_titulo')}</h1><p class="soft">${t('criar_texto')}</p>${alert(message)}
${google && html`${googleButton}<p class="ou">ou use seu e-mail</p>`}
<form method="post" action="/criar">${emailField(email)}
<label>Crie uma senha<small>Use 8 letras ou números, ou mais.</small><input type="password" name="password" minlength="8" autocomplete="new-password" required></label><button>Criar conta</button></form>
<a href="/entrar">Já tenho conta</a></main>`;

export const resetPage = ({ message, email }) => html`<main><h1>${t('senha_titulo')}</h1><p class="soft">${t('senha_texto')}</p>${alert(message)}
<form method="post" action="/senha">${emailField(email)}<button>Receber link</button></form><a href="/entrar">Voltar</a></main>`;

export const verifyPage = ({ email, message, ok, google }) => html`<main><h1>${t('confirmar_titulo')}</h1>
<p>${t('confirmar_texto', { email })}</p><div class="msg warn spam"><strong>${t('confirmar_spam')}</strong><p>${t('confirmar_dica')}</p></div>${alert(message, ok)}
<form method="post" action="/confirmado"><button>Já confirmei</button></form>
<form method="post" action="/reenviar"><button class="alt">Enviar o link de novo</button></form>
${google && html`<p class="ou">${t('confirmar_google')}</p>${googleButton}`}
<form method="post" action="/sair"><button class="link">Usar outro e-mail</button></form></main>`;
