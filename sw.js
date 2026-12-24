// As frases da notificação ficam guardadas pelo app (saveNotice, em avisos.js) porque aqui não há acesso ao banco.
const notice = async () => { try { return await (await (await caches.open('kids-frases')).match('aviso.json'))?.json(); } catch { return null; } };
// Recebe o aviso da equipe com o app fechado. Não guarda páginas nem dados: o app sempre abre a versão atual.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
const TIMES = 6; // quantas vezes a notificação toca
const PAUSE = 7000;
// O Android e o iPhone não deixam o site escolher a vibração: vale a configuração do celular. Por isso a notificação toca
// de novo, algumas vezes, até a pessoa abrir, dispensar ou responder.
self.addEventListener('push', (e) => e.waitUntil((async () => {
  const saved = await notice();
  for (let n = 0; n < TIMES; n++) {
    await self.registration.showNotification(saved?.title || 'O Kids está chamando você', {
      body: saved?.body || 'Toque para ver o motivo e responder.', icon: 'icone.png', tag: 'chamado', renotify: true, requireInteraction: true, vibrate: [600, 200, 600, 200, 600], lang: 'pt-BR',
    });
    const open = await windows();
    if (!n) open.forEach((w) => w.postMessage('chamado'));
    if (open.some((w) => w.visibilityState === 'visible')) return; // o aviso já está na tela, com a foto
    await new Promise((done) => { setTimeout(done, PAUSE); });
    if (!(await self.registration.getNotifications({ tag: 'chamado' })).length) return;
  }
})()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [open] = await windows();
    if (!open) return self.clients.openWindow('./');
    open.postMessage('chamado');
    return open.focus();
  })());
});
