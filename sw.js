// Recebe o aviso da equipe com o app fechado. Não guarda páginas nem dados: o app sempre abre a versão atual.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
self.addEventListener('push', (e) => e.waitUntil((async () => {
  await self.registration.showNotification('O Kids está chamando você', {
    body: 'Toque para ver o motivo e responder.', icon: 'icone.png', tag: 'chamado', renotify: true, requireInteraction: true, vibrate: [400, 200, 400, 200, 400], lang: 'pt-BR',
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
