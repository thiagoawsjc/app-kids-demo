// Notificações no aparelho da família. O endereço do aparelho fica em `devices`; o disparo é do Worker em aviso/worker.js.
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// O sw.js mostra a notificação com o app fechado: ele lê daqui as frases escolhidas pela igreja.
export async function saveNotice(title, body) {
  try { await (await caches.open('kids-frases')).put('aviso.json', new Response(JSON.stringify({ title, body }))); } catch { /* sem armazenamento: fica a frase original */ }
}

export function setupPush(server, { save, remove, called }) {
  if (!server) return { state: async () => null, sync: async () => {}, stop: async () => {}, send: async () => null };
  if (supported) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'chamado') called(); });
  }
  const current = async () => supported && (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  const name = async (endpoint) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const store = async (sub) => save(await name(sub.endpoint), sub.endpoint);
  async function subscribe() {
    const { publica } = await (await fetch(`${server}/chave`)).json();
    const registration = await navigator.serviceWorker.ready;
    await store(await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publica) }));
  }
  return {
    // 'ligado', 'desligado', 'bloqueado', 'instalar' (iPhone fora da tela de início) ou null (não funciona aqui)
    async state() {
      if (!supported) return ios ? 'instalar' : null;
      if (Notification.permission === 'denied') return 'bloqueado';
      return Notification.permission === 'granted' && await current() ? 'ligado' : 'desligado';
    },
    async enable() {
      if (await Notification.requestPermission() !== 'granted') return false;
      await subscribe();
      return true;
    },
    // Garante que o aparelho está no nome de quem entrou agora.
    async sync() {
      const sub = await current();
      if (!sub || Notification.permission !== 'granted') return;
      try { await store(sub); } catch (e) {
        if (e.code !== 'permission-denied') return;
        await sub.unsubscribe(); // era de outra conta neste aparelho: pede um endereço novo
        await subscribe();
      }
    },
    async stop() {
      const sub = await current();
      if (!sub) return;
      try { await remove(await name(sub.endpoint)); } finally { await sub.unsubscribe(); }
    },
    async send(child, token) {
      const r = await fetch(`${server}/chamar`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ child }) });
      return r.ok ? (await r.json()).enviados : null;
    },
  };
}
