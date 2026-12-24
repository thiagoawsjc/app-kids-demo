// Aviso na tela da família quando a equipe chama. Fica por cima de qualquer página até a pessoa responder.
import { html } from './html.js';
import { t } from './textos.js';
import { time } from './views.js';

// Só o primeiro nome, mesmo quando o cadastro foi feito em maiúsculas.
const firstName = (name) => { const first = name.trim().split(/\s+/)[0]; return first === first.toUpperCase() ? first[0] + first.slice(1).toLowerCase() : first; };
// O iPhone não deixa o site vibrar; no Android só vibra com o app aberto na tela.
const buzz = () => { try { navigator.vibrate?.([600, 200, 600, 200, 600]); } catch { /* sem vibração neste aparelho */ } };

export function showCall(call, answer) {
  if (document.querySelector('dialog.call')) return;
  const crianca = firstName(call.child);
  const title = t('chamado_titulo', { crianca });
  const box = document.createElement('dialog');
  box.className = 'call';
  box.innerHTML = String(html`<p class="siren"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 21h20zM12 10v5M12 18v.2"/></svg>${t('chamado_alerta')}</p>
${call.photo ? html`<img src="${call.photo}" alt="Foto de ${crianca}">` : ''}<h2>${title}</h2>${!title.includes(crianca) && html`<p><strong>${crianca}</strong></p>`}<p>${call.reason}</p><p class="soft">${t('chamado_por', { equipe: call.by_name, hora: time(call.at) })}</p><p class="msg err" role="alert" hidden></p><button>${t('chamado_botao')}</button>`);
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
  buzz();
  // Repete até a pessoa responder.
  const again = setInterval(() => { if (box.isConnected) buzz(); else { clearInterval(again); navigator.vibrate?.(0); } }, 4000);
}
