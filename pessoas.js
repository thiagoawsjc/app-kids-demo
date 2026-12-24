// Tela Adicionar pessoa: todo mundo que tem conta ou foi adicionado pelo e-mail, com a chavinha de professor.
import { plain } from './buscar.js';

// Junta contas (`accounts`, pelo e-mail), cadastros e equipe, uma linha por pessoa. O nome que vale é o do cadastro que ela mesma fez.
// Sem conta conhecida não há e-mail, e sem e-mail não dá para liberar: é o caso de quem ainda não abriu o app depois que ele passou a guardar isso.
export function everyone({ people, accounts, staff, seen = new Set() }) {
  const cards = new Map(people.map((p) => [p.uid || p.id, p]));
  const team = new Map(staff.map((m) => [m.id, m]));
  const known = new Set(accounts.map((a) => a.uid).filter(Boolean));
  const rows = accounts.map((a) => ({ email: a.id, uid: a.uid, name: cards.get(a.uid)?.name || team.get(a.id)?.name || a.name || '', person: cards.get(a.uid), role: team.get(a.id)?.role, waiting: !a.uid && !seen.has(a.id) }));
  const listed = new Set(accounts.map((a) => a.id));
  for (const m of staff) if (!listed.has(m.id)) rows.push({ email: m.id, name: m.name || '', role: m.role, waiting: !seen.has(m.id) });
  for (const [uid, p] of cards) if (!known.has(uid)) rows.push({ email: '', uid, name: p.name, person: p, waiting: false });
  return rows.sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email, 'pt-BR'));
}

// `save(email, name, on)` liga ou desliga o acesso de professor. Ligar pede confirmação, porque mostra os dados de todas as crianças.
export function setupPeople(box, save, explain) {
  const search = box.querySelector('#busca-pessoas');
  const info = box.querySelector('#achadas');
  const rows = [...box.querySelectorAll('[data-pessoa]')];
  search.addEventListener('input', () => {
    const words = plain(search.value).split(/\s+/).filter(Boolean);
    rows.forEach((x) => { x.hidden = !words.every((w) => plain(x.dataset.pessoa).includes(w)); });
    info.hidden = rows.some((x) => !x.hidden);
  });
  const apply = async (row, on) => {
    const input = row.querySelector('[data-professor]');
    const error = row.querySelector('.msg.err');
    const ask = row.querySelector('.ask');
    input.disabled = true;
    error.hidden = true;
    try {
      await save(input.dataset.professor, input.dataset.nome, on);
      row.querySelector('.teacher').hidden = !on;
      ask.hidden = true;
    } catch (e) {
      input.checked = !on;
      ask.hidden = true;
      error.textContent = explain(e);
      error.hidden = false;
    }
    input.disabled = false;
  };
  box.addEventListener('change', (e) => {
    if (!e.target.matches('[data-professor]')) return;
    const row = e.target.closest('[data-pessoa]');
    if (e.target.checked) row.querySelector('.ask').hidden = false;
    else if (!row.querySelector('.ask').hidden) row.querySelector('.ask').hidden = true; // desistiu antes de confirmar
    else apply(row, false);
  });
  box.addEventListener('click', (e) => { const ask = e.target.closest('.ask button'); if (ask) apply(ask.closest('[data-pessoa]'), true); });
}
