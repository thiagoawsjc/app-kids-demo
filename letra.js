// Tamanho da letra, escolhido no topo e guardado neste aparelho. Carrega antes da tela para ela já abrir no tamanho certo.
{
  const SIZES = [0.8, 0.9, 1, 1.12, 1.25];
  const KEY = 'kids-letra';
  const read = () => { const i = SIZES.indexOf(Number(localStorage.getItem(KEY))); return i < 0 ? 2 : i; };
  const apply = () => document.documentElement.style.setProperty('--letra', SIZES[read()]);
  apply();
  document.addEventListener('click', (e) => {
    const step = Number(e.target.closest('[data-letra]')?.dataset.letra);
    if (!step) return;
    localStorage.setItem(KEY, SIZES[Math.max(0, Math.min(SIZES.length - 1, read() + step))]);
    apply();
  });
}
