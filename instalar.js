// Faixa "Instalar". O Chrome abre a janela dele; nos outros navegadores mostramos o caminho.
const bar = document.getElementById('instalar');
const help = document.getElementById('como-instalar');
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let prompt = null;

bar.hidden = installed;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; help.hidden = true; });
addEventListener('appinstalled', () => { bar.hidden = true; });
bar.querySelector('button').addEventListener('click', async () => {
  if (prompt) {
    const event = prompt;
    prompt = null; // cada aviso do navegador só pode ser usado uma vez
    await event.prompt();
    return;
  }
  help.textContent = ios
    ? 'No iPhone: abra este site no Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".'
    : 'Abra este site no Chrome, toque no menu de três pontinhos e depois em "Instalar app" ou "Adicionar à tela inicial". Se o app já está instalado, abra pelo ícone.';
  help.hidden = false;
});
