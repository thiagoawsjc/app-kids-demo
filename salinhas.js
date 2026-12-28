// As janelas dos quadros do dia. Em "Nas salinhas": as salas, quem ainda está em cada uma e a saída sem QR Code, sem trocar de tela.
import { html } from './html.js';
import { completePop, dayKids, insidePop, movesPop, pickOptions } from './views.js';
import { openSheet } from './tela.js';

// Quem entrou ou saiu. `load` busca o dia: rooms, pickups, inside e como achar cada criança (dayKids).
export const openMoves = (kind, load, sheet) => openSheet(async () => { const day = await load(); return movesPop({ kind, rooms: day.rooms, admin: day.admin, kids: dayKids(kind, day) }); }, { ...sheet, label: kind === 'entrou' ? 'Crianças que entraram' : 'Crianças que saíram' });
// Completa uma saída sem nome. `load(id)` traz a criança e quem pode retirar; `save(id, f)` grava e atualiza a tela.
export function setupComplete(load, save, sheet) {
  document.addEventListener('click', async (e) => {
    const id = e.target.closest?.('[data-completar]')?.dataset.completar;
    if (!id) return;
    e.preventDefault();
    const { box } = await openSheet(async () => completePop(await load(id)), { ...sheet, label: 'Quem levou a criança' });
    box.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = event.target.querySelector('button');
      if (button.disabled) return;
      button.disabled = true;
      try { await save(id, Object.fromEntries(new FormData(event.target))); box.close(); } catch (error) {
        event.target.querySelector('.msg.err')?.remove();
        event.target.insertAdjacentHTML('afterbegin', String(html`<p class="msg err" role="alert">${sheet.explain(error)}</p>`));
        button.disabled = false;
      }
    });
  });
}
// Chamar os pais em uma janela, sem sair da sala. `load(id)` traz o conteúdo, `send(id, f)` chama, e `state(id)` diz se já responderam.
export function setupCall({ load, send, state, sheet }) {
  document.addEventListener('click', async (e) => {
    const [, id] = e.target.closest?.('a[href^="/equipe/chamar/"]')?.getAttribute('href').match(/^\/equipe\/chamar\/([^/]+)$/) || [];
    if (!id) return;
    e.preventDefault();
    e.stopPropagation();
    const { box, draw } = await openSheet(() => load(id), { ...sheet, label: 'Chamar responsável', over: true });
    let answered = false;
    const watch = async () => {
      if (!box.isConnected) return;
      const line = !answered && box.querySelector('#visto');
      const answer = line && await state(id).catch(() => null);
      if (answer && line.isConnected) { line.textContent = answer; answered = true; }
      setTimeout(watch, 5000);
    };
    watch();
    box.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = event.target.querySelector('button');
      if (button.disabled) return;
      button.disabled = true;
      try { await send(id, Object.fromEntries(new FormData(event.target))); draw(await load(id)); answered = false; box.scrollTop = 0; } catch (error) {
        event.target.querySelector('.msg.err')?.remove();
        event.target.insertAdjacentHTML('afterbegin', String(html`<p class="msg err" role="alert">${sheet.explain(error)}</p>`));
        button.disabled = false;
      }
    });
  }, true);
}
// `open` recebe o quadro tocado (entrou, saiu ou salinhas) e de qual culto ele é.
export const setupTiles = (box, open) => box.querySelector('main').addEventListener('click', (e) => { const tile = e.target.closest('[data-quadro]'); if (tile) open(tile.dataset.quadro, tile.dataset.parte); });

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
    const select = e.target.querySelector('[name=person]');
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
    try { redraw(await leave(kid.dataset.crianca, Object.fromEntries(new FormData(e.target)))); box.scrollTop = 0; } catch (error) { fail(kid, error); button.disabled = false; }
  });
  return { refresh: () => { if (box.isConnected && !box.querySelector('details[data-crianca][open]')) redraw(); } }; // não mexe enquanto alguém escolhe quem retirou
}
