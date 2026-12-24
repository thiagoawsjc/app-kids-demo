// Campo de busca da equipe: filtra as crianças da tela pelo nome delas ou dos responsáveis.
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// `lookup(ids)` devolve um Map com os nomes dos responsáveis de cada criança. Só é chamado quando alguém busca.
export function setupSearch(box, lookup) {
  const input = box.querySelector('#busca');
  const info = box.querySelector('#achados');
  return async function apply() {
    const text = input.value;
    const words = plain(text).split(/\s+/).filter(Boolean);
    const room = box.querySelector('[data-filtro][aria-pressed=true]')?.dataset.filtro;
    let parents = new Map();
    let offline = false;
    if (words.length) {
      const ids = new Set([...box.querySelectorAll('[data-child]')].map((x) => x.dataset.child));
      try { parents = await lookup([...ids]); } catch { offline = true; }
      if (input.value !== text || !input.isConnected) return; // a pessoa continuou digitando
    }
    const found = new Set();
    for (const item of box.querySelectorAll('[data-child]')) {
      const names = parents.get(item.dataset.child) || '';
      const all = plain(`${item.dataset.name} ${names}`);
      item.hidden = !words.every((w) => all.includes(w)) || Boolean(room && item.dataset.naSala !== room);
      if (!item.hidden) found.add(item.dataset.child);
      const line = item.querySelector('.parents');
      if (line) { line.textContent = names && `Responsáveis: ${names}`; line.hidden = !names; }
    }
    for (const group of box.querySelectorAll('[data-group]')) {
      group.hidden = words.length > 0 && !group.querySelector('[data-child]:not([hidden])');
      if (!group.matches('details')) continue;
      // A busca abre as salas com resultado e, ao limpar, fecha as que ela abriu.
      if (words.length && !group.open) { group.dataset.busca = '1'; group.open = true; } else if (!words.length && group.dataset.busca) { group.open = false; setTimeout(() => delete group.dataset.busca); }
    }
    info.hidden = !words.length && !(room && !found.size);
    info.textContent = `${found.size === 0 ? 'Nenhuma criança encontrada.' : found.size === 1 ? '1 criança encontrada.' : `${found.size} crianças encontradas.`}${offline ? ' Sem conexão: busquei só pelo nome da criança.' : ''}`;
  };
}

// Botões de sala no topo da tela Crianças. O escolhido continua valendo quando a tela se redesenha.
let chosenRoom = '';
export function setupRooms(box, apply) {
  const buttons = [...box.querySelectorAll('[data-filtro]')];
  const choose = (room) => {
    chosenRoom = buttons.some((b) => b.dataset.filtro === room) ? room : '';
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filtro === chosenRoom)));
    return apply();
  };
  buttons.forEach((b) => b.addEventListener('click', () => choose(b.dataset.filtro)));
  if (chosenRoom) choose(chosenRoom);
}

// Tela Fotos: só o filtro de sala. `load(uid)` busca os responsáveis quando a linha da criança aparece na tela.
export function setupAlbum(box, load) {
  setupRooms(box, () => {
    const room = box.querySelector('[data-filtro][aria-pressed=true]')?.dataset.filtro;
    box.querySelectorAll('[data-child]').forEach((x) => { x.hidden = Boolean(room && x.dataset.naSala !== room); });
  });
  if (!load) return;
  const seen = new IntersectionObserver((list) => list.filter((x) => x.isIntersecting).forEach(({ target }) => { seen.unobserve(target); load(target.querySelector('[data-familia]')); }), { rootMargin: '200px' });
  box.querySelectorAll('[data-child]').forEach((x) => seen.observe(x));
}

// Junta responsáveis e filhos da mesma conta. Quem fez o cadastro vem primeiro; as famílias ficam em ordem alfabética.
export function byFamily(people, children) {
  const families = new Map();
  const of = (uid) => families.get(uid) || families.set(uid, { uid, people: [], children: [] }).get(uid);
  people.forEach((p) => of(p.uid).people.push(p));
  children.forEach((c) => of(c.uid).children.push(c));
  const name = (f) => (f.people[0] || f.children[0]).name;
  const az = (a, b) => a.name.localeCompare(b.name, 'pt-BR');
  for (const f of families.values()) { f.people.sort((a, b) => Boolean(b.is_self) - Boolean(a.is_self) || az(a, b)); f.children.sort(az); }
  return [...families.values()].sort((a, b) => name(a).localeCompare(name(b), 'pt-BR'));
}
export function setupFamilies(box) {
  const info = box.querySelector('#achados-pais');
  const input = box.querySelector('#busca-pais');
  const missing = box.querySelector('#sem-aviso');
  const apply = () => {
    const words = plain(input.value).split(/\s+/).filter(Boolean);
    let found = 0;
    for (const card of box.querySelectorAll('[data-familia]')) { card.hidden = (missing.checked && card.dataset.aviso === 'sim') || !words.every((w) => plain(card.dataset.familia).includes(w)); if (!card.hidden) found += 1; }
    info.hidden = !words.length && !missing.checked;
    info.textContent = found === 0 ? 'Nenhuma família encontrada.' : found === 1 ? '1 família encontrada.' : `${found} famílias encontradas.`;
  };
  input?.addEventListener('input', apply);
  missing?.addEventListener('change', apply);
}
