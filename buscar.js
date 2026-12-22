// Campo de busca da equipe: filtra as crianças da tela pelo nome delas ou dos responsáveis.
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// `lookup(ids)` devolve um Map com os nomes dos responsáveis de cada criança. Só é chamado quando alguém busca.
export function setupSearch(box, lookup) {
  const input = box.querySelector('#busca');
  const info = box.querySelector('#achados');
  return async function apply() {
    const text = input.value;
    const words = plain(text).split(/\s+/).filter(Boolean);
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
      item.hidden = !words.every((w) => all.includes(w));
      if (!item.hidden) found.add(item.dataset.child);
      const line = item.querySelector('.parents');
      if (line) { line.textContent = names && `Responsáveis: ${names}`; line.hidden = !names; }
    }
    for (const group of box.querySelectorAll('[data-group]')) group.hidden = words.length > 0 && !group.querySelector('[data-child]:not([hidden])');
    info.hidden = !words.length;
    info.textContent = `${found.size === 0 ? 'Nenhuma criança encontrada.' : found.size === 1 ? '1 criança encontrada.' : `${found.size} crianças encontradas.`}${offline ? ' Sem conexão: busquei só pelo nome da criança.' : ''}`;
  };
}
