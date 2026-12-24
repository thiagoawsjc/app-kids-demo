// O app instalado fica dias aberto em segundo plano. Ao abrir e ao voltar para ele, confere se saiu versão nova e recarrega sozinho.
(() => {
  const KEY = 'kids-versao'; // data da última publicação que este aparelho já baixou
  let typing = false;
  addEventListener('input', () => { typing = true; });
  addEventListener('hashchange', () => { typing = false; });
  // Não recarrega por cima de um formulário mexido, da escolha de uma foto ou da câmera aberta.
  const busy = () => typing || Boolean(document.querySelector('input[type=file], video:not([hidden]), dialog[open]'));
  // Baixa de novo a página e todos os arquivos dela, seguindo os imports: velhos e novos misturados não abrem.
  window.baixarTudo = async () => {
    const base = new URL('./', location.href).href;
    const seen = new Set();
    const load = async (url) => {
      if (seen.has(url)) return;
      seen.add(url);
      const text = await (await fetch(url, { cache: 'reload' })).text();
      if (url.endsWith('.js')) await Promise.all([...text.matchAll(/(?:from|import)\s*\(?\s*['"](\.\/[\w-]+\.js)['"]/g)].map((m) => load(new URL(m[1], url).href)));
    };
    const used = performance.getEntriesByType('resource').map((x) => x.name).filter((x) => x.startsWith(base) && /\.(js|css)$/.test(x));
    await Promise.all([location.href.split('#')[0], `${base}inicio.js`, `${base}app.css`, ...used].map(load));
  };
  async function check(starting) {
    try {
      const page = await fetch(`./?v=${Date.now()}`, { method: 'HEAD', cache: 'no-store' });
      const version = Date.parse(page.headers.get('last-modified'));
      if (!page.ok || !version || version <= Number(localStorage.getItem(KEY)) || (!starting && busy())) return;
      await window.baixarTudo();
      if (busy()) return;
      localStorage.setItem(KEY, version);
      if (Number(localStorage.getItem(KEY)) === version) location.reload();
    } catch { /* sem internet: confere na próxima vez */ }
  }
  check(true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(false); });
})();
