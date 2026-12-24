// Notificações no aparelho da família. O endereço do aparelho fica em `devices`; o disparo é do Worker em aviso/worker.js.
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// O sw.js mostra a notificação com o app fechado: ele lê daqui as frases escolhidas pela igreja.
export async function saveNotice(title, body) {
  try { await (await caches.open('kids-frases')).put('aviso.json', new Response(JSON.stringify({ title, body }))); } catch { /* sem armazenamento: fica a frase original */ }
}

export function setupPush(server, { save, remove, called }) {
  if (!server) return { state: async () => null, sync: async () => {}, stop: async () => {}, quiet: async () => {}, send: async () => null };
  if (supported) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'chamado') called(); });
  }
  const current = async () => supported && (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  const name = async (endpoint) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const DEVICE = 'kids-aparelho'; // nome deste aparelho em `devices`, para apagar o endereço que deixou de valer
  const OFF = 'kids-avisos-desligados'; // a pessoa desligou aqui no app: não liga de novo sozinho
  const forget = async (except) => {
    const old = localStorage.getItem(DEVICE);
    if (!old || old === except) return;
    await remove(old).catch(() => {});
    localStorage.removeItem(DEVICE);
  };
  const store = async (sub) => {
    const id = await name(sub.endpoint);
    await save(id, sub.endpoint);
    await forget(id);
    localStorage.setItem(DEVICE, id);
  };
  async function subscribe() {
    const { publica } = await (await fetch(`${server}/chave`)).json();
    const registration = await navigator.serviceWorker.ready;
    await store(await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publica) }));
  }
  // Garante que o aparelho está ligado e no nome de quem entrou agora. Sair da conta desliga; quem já deu a permissão não precisa pedir de novo.
  async function check() {
    if (!supported || localStorage.getItem(OFF)) return;
    if (Notification.permission !== 'granted') { await forget(); return; } // a pessoa desligou nas configurações do celular
    const sub = await current();
    if (!sub) { await subscribe(); return; }
    try { await store(sub); } catch (e) {
      if (e.code !== 'permission-denied') return;
      await sub.unsubscribe(); // era de outra conta neste aparelho: pede um endereço novo
      await subscribe();
    }
  }
  let checking;
  const sync = () => (checking ||= check().finally(() => { checking = null; }));
  return {
    // Com a permissão já dada, liga de novo sozinho e não pergunta outra vez.
    // 'ligado', 'desligado', 'bloqueado', 'instalar' (iPhone fora da tela de início) ou null (não funciona aqui)
    async state() {
      if (!supported) return ios ? 'instalar' : null;
      if (Notification.permission === 'denied') return 'bloqueado';
      if (Notification.permission !== 'granted' || localStorage.getItem(OFF)) return 'desligado';
      if (!await current()) await Promise.race([sync().catch(() => {}), new Promise((done) => { setTimeout(done, 4000); })]);
      return await current() ? 'ligado' : 'desligado';
    },
    async enable() {
      if (await Notification.requestPermission() !== 'granted') return false;
      localStorage.removeItem(OFF);
      await subscribe();
      return true;
    },
    sync,
    // Quem já respondeu não precisa mais da notificação: tirá-la também para as repetições (sw.js).
    async quiet() { try { (await (await navigator.serviceWorker.getRegistration())?.getNotifications({ tag: 'chamado' }))?.forEach((x) => x.close()); } catch { /* sem notificações aqui */ } },
    async disable() { localStorage.setItem(OFF, '1'); await this.stop(); },
    async stop() {
      const sub = await current();
      if (!sub) return;
      try { await remove(await name(sub.endpoint)); localStorage.removeItem(DEVICE); } finally { await sub.unsubscribe(); }
    },
    async send(child, token) {
      const r = await fetch(`${server}/chamar`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ child }) });
      return r.ok ? (await r.json()).enviados : null;
    },
  };
}
