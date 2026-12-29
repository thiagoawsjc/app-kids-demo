// Entrar com a biometria do próprio celular (digital ou rosto). Quem confere a digital é o celular: o app só recebe "confirmado" e nunca vê nem guarda a biometria.
// Com ela ligada, o login do Firebase continua neste aparelho e o app fica trancado até a confirmação. A senha e o Google continuam valendo.
const KEY = 'kids-biometria'; // { uid, email, id, locked }
const NO = 'kids-biometria-nao'; // conta que já respondeu ao convite neste aparelho
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const write = (x) => localStorage.setItem(KEY, JSON.stringify(x));
const toText = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)));
const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const challenge = () => crypto.getRandomValues(new Uint8Array(32));
// O celular diz na resposta (bit 2 dos dados do autenticador) se conferiu mesmo a pessoa, e não só um toque.
const verified = (data) => Boolean(new Uint8Array(data)[32] & 4);

export const KEY_NAME = KEY;
export const of = (uid) => { const x = read(); return x && x.uid === uid ? x : null; };
export const lock = () => { const x = read(); if (x) write({ ...x, locked: true }); };
export const unlock = () => { const x = read(); if (x) write({ ...x, locked: false }); };
export const off = () => localStorage.removeItem(KEY);
export const asked = (uid) => localStorage.getItem(NO) === uid;
export const dontAsk = (uid) => localStorage.setItem(NO, uid);

let ready = false;
export const available = () => ready;
export async function check() {
  try { ready = Boolean(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { ready = false; }
}

// As duas chamadas ao celular precisam ser a primeira coisa depois do toque: o iPhone recusa se houver espera antes.
export async function enable({ uid, email }) {
  const made = await navigator.credentials.create({ publicKey: {
    challenge: challenge(), rp: { name: 'App Kids' }, user: { id: new TextEncoder().encode(uid), name: email, displayName: email },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'discouraged', userVerification: 'required' }, attestation: 'none', timeout: 60000,
  } });
  write({ uid, email, id: toText(made.rawId), locked: false });
}
export async function confirm(uid) {
  const { id } = of(uid);
  const answer = await navigator.credentials.get({ publicKey: {
    challenge: challenge(), allowCredentials: [{ type: 'public-key', id: toBytes(id), transports: ['internal'] }], userVerification: 'required', timeout: 60000,
  } });
  if (toText(answer.rawId) !== id || !verified(answer.response.authenticatorData)) throw new DOMException('', 'NotAllowedError');
}
