// Partes comuns à demonstração e ao app com login.
import { encode, setupCrop } from './recortar.js';
import { THEMES, options } from './opcoes.js';
import { policyText } from './politica.js';
import { isLive, layout } from './views.js';

export const root = document.getElementById('app');
export class Invalid extends Error {}

export function setImages(box, image) {
  for (const img of box.querySelectorAll('img')) {
    const [, area, kind, key] = img.getAttribute('src').split(/[/?]/);
    img.src = image(area, kind, key);
  }
}

// A tela não pula para o topo: fica onde a pessoa está, e ao voltar para uma tela já vista abre no ponto em que ela parou.
const seen = new Map();
let here = null;
let resumed = null;
try { resumed = JSON.parse(sessionStorage.getItem('kids-ponto')); } catch { /* sem armazenamento */ }
history.scrollRestoration = 'manual';
addEventListener('pagehide', () => { try { sessionStorage.setItem('kids-ponto', JSON.stringify({ here, y: scrollY })); } catch { /* sem armazenamento */ } });
const tabs = () => root.querySelector('.menu.three')?.getBoundingClientRect();
function place(key, from, hadTabs) {
  const start = Math.min(from, root.querySelector('main')?.offsetTop ?? 0); // tela nova: abre no começo do conteúdo, sem mostrar de novo o que já tinha subido
  const y = here === null ? (resumed?.here === key ? resumed.y : 0) : here === key || (hadTabs && tabs()) ? from : seen.get(key) ?? start;
  here = key;
  scrollTo(0, y);
}
// O culto pode começar ou acabar com a tela parada: o botão da gestão e o cartão do culto mudam de cor sozinhos.
setInterval(() => {
  root.querySelector('.menu .now')?.classList.toggle('live', isLive());
  for (const card of root.querySelectorAll('[data-hora]')) {
    const [start, end] = card.dataset.hora.split(' ');
    card.classList.toggle('is-live', Date.now() >= start && Date.now() < end);
  }
}, 20000);

// Na conferência do QR Code, a foto antiga tocada troca de lugar com a foto grande.
root.addEventListener('click', (e) => {
  const small = e.target.closest('[data-troca]')?.querySelector('img');
  const big = small && root.querySelectorAll('.face')[small.parentNode.dataset.troca].querySelector('img');
  if (big) [small.src, big.src, small.alt, big.alt] = [big.src, small.src, big.alt, small.alt];
});

// Quem trouxe ou levou a criança não tem cadastro: abre os campos de nome e parentesco.
document.addEventListener('change', (e) => { if (e.target.matches?.('[name=person]')) { const other = e.target.form?.querySelector('[data-outra]'); if (other) other.hidden = e.target.value !== 'outra'; } });

// Tocar na fotinha de alguém abre ela grande por cima de tudo, até de outra janela, sem abrir nem fechar a linha. Tocar de novo fecha.
// Ficam de fora as fotos que já são link e as da conferência do QR Code, que trocam de lugar.
document.addEventListener('click', (e) => {
  const small = e.target.closest?.('img.pic');
  if (!small || small.closest('a, button, .face, [data-troca], .big-photo')) return;
  e.preventDefault();
  const box = document.createElement('dialog');
  box.className = 'zoom';
  box.setAttribute('aria-label', small.alt);
  const big = document.createElement('img');
  Object.assign(big, { src: small.src, alt: small.alt });
  const name = document.createElement('strong');
  name.textContent = small.alt.replace('Foto de ', '');
  const close = document.createElement('button');
  Object.assign(close, { type: 'button', className: 'alt', textContent: 'Fechar' });
  box.append(big, name, close);
  const leave = () => box.close();
  addEventListener('hashchange', leave);
  box.addEventListener('click', leave);
  box.addEventListener('close', () => { removeEventListener('hashchange', leave); box.remove(); });
  document.body.append(box);
  box.showModal();
});

// Recado que ficou fora da vista aparece também embaixo da tela, por alguns segundos.
export function tell(message) {
  document.querySelector('.toast')?.remove();
  if (!message) return;
  const box = message.getBoundingClientRect();
  if (box.top >= 0 && box.bottom <= innerHeight) return;
  const toast = message.cloneNode(true);
  toast.classList.add('toast');
  document.body.append(toast);
  setTimeout(() => toast.remove(), 5000);
}

// Tudo que abre e fecha começa recolhido. O que a pessoa abriu só continua aberto enquanto ela está na mesma tela: sair e voltar recolhe.
const unfolded = new Set();
// Trocar de período no relatório não é sair da tela.
const screenOf = (url) => (url.split('#')[1] || '').split('/').slice(0, 3).join('/');
export const onLeave = (forget) => addEventListener('hashchange', (e) => { if (screenOf(e.oldURL) !== screenOf(e.newURL)) forget(); });
onLeave(() => unfolded.clear());
export const unfold = (box) => box.querySelectorAll('[data-chave]').forEach((x) => { x.open = unfolded.has(x.dataset.chave); });
root.addEventListener('toggle', (e) => { const { chave } = e.target.dataset; if (chave) unfolded[e.target.open ? 'add' : 'delete'](chave); }, true);

export function render({ settings, me, title, body, image, banner, ...extra }) {
  const page = new DOMParser().parseFromString(layout({ settings, user: me ? { self: me } : null, title, body, ...extra }), 'text/html');
  setImages(page, image);
  const top = page.querySelector('.banner');
  if (top) top.style.backgroundImage = `url("${banner || 'cena.svg'}")`;
  if (document.body.className === 'login' && page.body.className !== 'login') here = null; // acabou de entrar: começa do alto
  document.body.className = page.body.className;
  document.title = page.title;
  for (const [name, color] of Object.entries(THEMES[options().theme][1])) document.documentElement.style.setProperty(`--${name}`, color);
  const key = location.hash.slice(1) || title;
  const [from, menu] = [scrollY, tabs()];
  if (here !== null) seen.set(here, from);
  root.replaceChildren(...page.body.children);
  unfold(root);
  root.querySelectorAll('.crop').forEach(setupCrop);
  place(key, from, menu?.bottom > 0);
  tell(root.querySelector('main .msg.err, main p.msg[role=status]:not([id]):not([hidden])'));
}

export function qrImage(text) {
  const code = window.qrcode(0, 'M');
  code.addData(text);
  code.make();
  return code.createDataURL(8, 24);
}

export async function photo(file, { width = 500, height = width, crop = true, max = 300000 } = {}) {
  if (!file?.size) return null;
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Invalid('Não conseguimos abrir a imagem. Envie uma foto JPG ou PNG.'); }
  const scale = (crop ? Math.max : Math.min)(width / bitmap.width, height / bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = crop ? width : Math.max(1, bitmap.width * scale);
  canvas.height = crop ? height : Math.max(1, bitmap.height * scale);
  const [w, h] = [bitmap.width * scale, bitmap.height * scale];
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  const data = encode(canvas, max);
  if (!data) throw new Invalid('Esta imagem ficou grande demais. Envie outra.');
  return data;
}

// Janela por cima da tela. `load` busca o conteúdo; fecha no X, tocando fora ou ao ir para outra tela.
export async function openSheet(load, { image, go, explain, label = 'Ficha da criança', over = false }) {
  if (!over) document.querySelector('dialog.sheet')?.remove(); // `over` abre por cima da janela que já está aberta
  const box = document.createElement('dialog');
  box.className = 'sheet';
  box.setAttribute('aria-label', label);
  box.innerHTML = '<button type="button" class="sym" aria-label="Fechar" title="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="stack"><p class="soft" role="status">Carregando…</p></div>';
  const leave = () => box.close();
  addEventListener('hashchange', leave);
  box.addEventListener('close', () => { removeEventListener('hashchange', leave); box.remove(); });
  box.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="/"]');
    if (link) { e.preventDefault(); box.close(); go(link.getAttribute('href')); } else if (e.target === box || e.target.closest('button.sym')) box.close();
  });
  document.body.append(box);
  box.showModal();
  const body = box.lastElementChild;
  const draw = (content) => {
    const draft = document.createElement('template');
    draft.innerHTML = String(content);
    setImages(draft.content, image);
    body.replaceChildren(draft.content);
  };
  try { draw(await load()); } catch (e) { body.replaceChildren(explain(e)); }
  return { box, draw };
}

// A política abre por cima da tela, sem perder o que já foi preenchido.
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-politica]')) openSheet(() => policyText(), { image: () => '', label: 'Política de privacidade' }); });

// `kid` abre a ficha: vale para todo nome de criança que leva ao histórico. `photos` abre as fotos de uma pessoa.
export function listen(go, submit, kid, photos) {
  root.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="/"]');
    if (link) {
      e.preventDefault();
      const [, id] = link.getAttribute('href').match(/^\/equipe\/historico\/([^/]+)$/) || [];
      const [, kind, owner] = link.getAttribute('href').match(/^\/equipe\/foto\/(crianca|pessoa)\/([^/]+)$/) || [];
      if (id) kid(id); else if (owner) photos(kind, owner); else go(link.getAttribute('href'));
    }
    const idea = e.target.closest('[data-ideia]');
    if (idea) { const field = idea.closest('.phrase').querySelector('textarea'); field.value = idea.textContent; field.focus(); }
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-auto]')) e.target.form.requestSubmit();
    const range = e.target.closest('[data-periodo]');
    const days = range && [...range.querySelectorAll('input')].map((x) => x.value);
    if (days?.every(Boolean)) go(`${range.dataset.periodo}/${days.join('~')}`);
  });
  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const button = e.submitter || form.querySelector('button:not([type=button])') || {}; // a sala da criança salva sozinha, sem botão
    if (form.dataset.confirm) {
      button.textContent = button.matches('.sym') ? 'Excluir?' : 'Toque de novo para confirmar';
      button.classList.add('sure');
      delete form.dataset.confirm;
      return;
    }
    if (button.disabled) return;
    button.disabled = true;
    try { await submit(form.getAttribute('action'), Object.fromEntries(new FormData(form))); } finally { button.disabled = false; }
  });
}
