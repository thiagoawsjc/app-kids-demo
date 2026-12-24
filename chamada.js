// Aviso na tela da família quando a equipe chama. Fica por cima de qualquer página até a pessoa responder.
import { html } from './html.js';
import { t } from './textos.js';
import { time } from './views.js';

export function showCall(call, answer) {
  if (document.querySelector('dialog.call')) return;
  const box = document.createElement('dialog');
  box.className = 'call';
  box.innerHTML = String(html`<h2>${t('chamado_titulo')}</h2><p><strong>${call.child}</strong></p><p>${call.reason}</p><p class="soft">${t('chamado_por', { equipe: call.by_name, hora: time(call.at) })}</p><p class="msg err" role="alert" hidden></p><button>${t('chamado_botao')}</button>`);
  box.addEventListener('cancel', (e) => e.preventDefault()); // só fecha respondendo
  const button = box.querySelector('button');
  button.addEventListener('click', async () => {
    button.disabled = true;
    try { await answer(); box.close(); box.remove(); } catch {
      const p = box.querySelector('.err');
      p.textContent = 'Não conseguimos responder. Confira a internet e tente de novo.'; p.hidden = false;
      button.disabled = false;
    }
  });
  document.body.append(box);
  box.showModal();
  try { navigator.vibrate?.([400, 200, 400, 200, 400]); } catch { /* sem vibração neste aparelho */ }
}
