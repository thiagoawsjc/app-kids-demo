// As frases da notificação ficam guardadas pelo app (saveNotice, em avisos.js) porque aqui não há acesso ao banco.
const notice = async () => { try { return await (await (await caches.open('kids-frases')).match('aviso.json'))?.json(); } catch { return null; } };
// Recebe o aviso da equipe com o app fechado. Não guarda páginas nem dados: o app sempre abre a versão atual.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
self.addEventListener('push', (e) => e.waitUntil((async () => {
  const saved = await notice();
  await self.registration.showNotification(saved?.title || 'O Kids está chamando você', {
    body: saved?.body || 'Toque para ver o motivo e responder.', icon: 'icone.png', tag: 'chamado', renotify: true, requireInteraction: true, vibrate: [400, 200, 400, 200, 400], lang: 'pt-BR',
  });
  (await windows()).forEach((w) => w.postMessage('chamado'));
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
