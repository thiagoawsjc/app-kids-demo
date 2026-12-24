// Janela "Nas salinhas": as salas, quem ainda está em cada uma e a saída sem QR Code, sem trocar de tela.
import { html } from './html.js';
import { insidePop, pickOptions } from './views.js';
import { openSheet } from './tela.js';

// `data` traz o dia como está agora, `people` quem pode retirar a criança, e `leave` registra a saída e devolve o recado.
export async function openInside({ data, people, leave, sheet }) {
  const { box, draw } = await openSheet(() => insidePop(data()), { ...sheet, label: 'Crianças nas salinhas' });
  // O que estava aberto continua aberto, menos a criança que acabou de sair.
  const redraw = (notice) => {
    const open = new Set([...box.querySelectorAll('details[open][data-abre]')].map((x) => x.dataset.abre));
    draw(insidePop({ ...data(), notice, open }));
  };
  box.addEventListener('toggle', async (e) => {
    const { crianca } = e.target.dataset;
    if (!crianca || !e.target.open) return;
    for (const other of box.querySelectorAll('details[data-crianca][open]')) if (other !== e.target) other.open = false;
    const select = e.target.querySelector('select');
    if (select.dataset.pronto) return;
    select.dataset.pronto = 'sim';
    try { select.innerHTML = String(pickOptions(await people(crianca))); } catch (error) { delete select.dataset.pronto; fail(e.target, error); }
  }, true);
  const fail = (place, error) => {
    place.querySelector('.msg.err')?.remove();
    place.querySelector('form').insertAdjacentHTML('afterbegin', String(html`<p class="msg err" role="alert">${sheet.explain(error)}</p>`));
  };
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = e.target.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    const kid = e.target.closest('[data-crianca]');
    try { redraw(await leave(kid.dataset.crianca, new FormData(e.target).get('person'))); box.scrollTop = 0; } catch (error) { fail(kid, error); button.disabled = false; }
  });
  return { refresh: () => { if (box.isConnected && !box.querySelector('details[data-crianca][open]')) redraw(); } }; // não mexe enquanto alguém escolhe quem retirou
}
