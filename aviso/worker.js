// Dispara a notificação "O Kids está chamando você" (Cloudflare Workers, plano grátis).
// Recebe da equipe só o código da criança e o login de quem chamou. Quem decide o que pode ser lido é o firestore.rules:
// o Worker consulta o Firestore com o login da própria pessoa e não guarda senha do Firebase nem dados das famílias.
// Ligação necessária: um KV chamado CHAVES, onde o Worker cria e guarda a própria chave de envio.
const SITE = 'https://thiagoawsjc.github.io';
const PROJECT = 'app-kids-df433';
const PUSH_HOSTS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/;

const base64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const text = (s) => base64(new TextEncoder().encode(s));
const curve = { name: 'ECDSA', namedCurve: 'P-256' };

async function keys(env) {
  const saved = await env.CHAVES.get('envio', 'json');
  if (saved) return saved;
  const pair = await crypto.subtle.generateKey(curve, true, ['sign', 'verify']);
  const made = { publica: base64(await crypto.subtle.exportKey('raw', pair.publicKey)), privada: await crypto.subtle.exportKey('jwk', pair.privateKey) };
  await env.CHAVES.put('envio', JSON.stringify(made));
  return made;
}
async function push(endpoint, { publica, privada }) {
  const key = await crypto.subtle.importKey('jwk', privada, curve, false, ['sign']);
  const body = `${text('{"typ":"JWT","alg":"ES256"}')}.${text(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: SITE }))}`;
  const signature = base64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body)));
  const r = await fetch(endpoint, { method: 'POST', headers: { authorization: `vapid t=${body}.${signature}, k=${publica}`, ttl: '1800', urgency: 'high' } });
  return r.status;
}

async function call(request, env) {
  const authorization = request.headers.get('authorization') || '';
  const { child } = await request.json().catch(() => ({}));
  if (!authorization.startsWith('Bearer ') || !/^[\w-]{1,60}$/.test(child || '')) return [400, { erro: 'pedido' }];
  const base = `${env.FIRESTORE || 'https://firestore.googleapis.com'}/v1/projects/${env.PROJECT || PROJECT}/databases/(default)/documents`;
  const headers = { authorization, 'content-type': 'application/json' };
  const found = await fetch(`${base}/calls/${child}`, { headers });
  if (!found.ok) return [403, { erro: 'chamado' }];
  const { fields } = await found.json();
  // Só vale para um chamado feito agora: assim ninguém reenvia avisos antigos.
  if (Date.now() - Date.parse(fields.at.timestampValue) > 120000) return [409, { erro: 'antigo' }];
  const query = { structuredQuery: { from: [{ collectionId: 'devices' }], where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: fields.uid } }, limit: 10 } };
  const list = await fetch(`${base}:runQuery`, { method: 'POST', headers, body: JSON.stringify(query) });
  if (!list.ok) return [403, { erro: 'aparelhos' }];
  const devices = (await list.json()).filter((x) => x.document).map((x) => ({ name: x.document.name.split('/').at(-1), endpoint: x.document.fields.endpoint.stringValue }));
  const ours = await keys(env);
  const status = await Promise.all(devices.map(async (d) => {
    const url = new URL(d.endpoint);
    if (url.protocol !== 'https:' || !PUSH_HOSTS.test(url.hostname)) return 0;
    return push(d.endpoint, ours).catch(() => 0);
  }));
  // Aparelho que desinstalou o app ou bloqueou os avisos: apaga o endereço.
  await Promise.all(devices.filter((_, i) => [404, 410].includes(status[i])).map((d) => fetch(`${base}/devices/${d.name}`, { method: 'DELETE', headers }).catch(() => {})));
  return [200, { enviados: status.filter((s) => s >= 200 && s < 300).length }];
}

export default {
  async fetch(request, env) {
    const site = env.SITE || SITE;
    const cors = { 'access-control-allow-origin': site, 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400', vary: 'origin' };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    const { pathname } = new URL(request.url);
    let answer = [404, { erro: 'endereço' }];
    try {
      if (request.method === 'GET' && pathname === '/chave') answer = [200, { publica: (await keys(env)).publica }];
      if (request.method === 'POST' && pathname === '/chamar') answer = await call(request, env);
    } catch (e) { console.error(e); answer = [500, { erro: 'falha' }]; }
    return Response.json(answer[1], { status: answer[0], headers: cors });
  },
};
