// O app instalado fica dias aberto em segundo plano. Ao abrir e ao voltar para ele, confere se saiu versão nova e recarrega sozinho.
(() => {
  const KEY = 'kids-versao'; // data da última publicação que este aparelho já baixou
  let typing = false;
  addEventListener('input', () => { typing = true; });
  addEventListener('hashchange', () => { typing = false; });
  // Não recarrega por cima de um formulário mexido, da escolha de uma foto ou da câmera aberta.
  const busy = () => typing || Boolean(document.querySelector('input[type=file], video:not([hidden]), dialog[open]'));
  async function check(starting) {
    try {
      const page = await fetch(`./?v=${Date.now()}`, { method: 'HEAD', cache: 'no-store' });
      const version = Date.parse(page.headers.get('last-modified'));
      if (!page.ok || !version || version <= Number(localStorage.getItem(KEY)) || (!starting && busy())) return;
      const files = performance.getEntriesByType('resource').map((x) => x.name).filter((x) => x.startsWith(new URL('./', location.href).href) && /\.(js|css)$/.test(x));
      await Promise.all([...new Set([location.href.split('#')[0], ...files])].map((x) => fetch(x, { cache: 'reload' })));
      if (busy()) return;
      localStorage.setItem(KEY, version);
      if (Number(localStorage.getItem(KEY)) === version) location.reload();
    } catch { /* sem internet: confere na próxima vez */ }
  }
  check(true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(false); });
})();
