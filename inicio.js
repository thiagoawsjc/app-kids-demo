import config from './config.js';

document.getElementById('demo').hidden = Boolean(config);
const TRIES = 'kids-tentativas';
try {
  if (config) await import('./nuvem.js'); else await import('./demo.js');
  sessionStorage.removeItem(TRIES);
} catch (e) {
  // Logo depois de uma publicação, o aparelho pode ter arquivos velhos e novos: baixa tudo de novo e reabre, no máximo 3 vezes.
  const tries = Number(sessionStorage.getItem(TRIES));
  if (tries >= 3 || !window.baixarTudo) throw e;
  sessionStorage.setItem(TRIES, tries + 1);
  await window.baixarTudo();
  location.reload();
}
