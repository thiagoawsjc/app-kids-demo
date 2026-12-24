// E-mail de confirmação com a cara do app. Roda no Google Apps Script, na conta de Gmail do Kids, publicado como app da Web.
// O Firebase não deixa mudar o corpo do e-mail dele: aqui se pede só o link ao Firebase, e o Gmail do Kids envia o modelo.
// O arquivo confirmar.html, ao lado deste, vai para o mesmo projeto do Apps Script.
const PROJECT = 'app-kids-df433';
const API_KEY = 'AIzaSyAqxZeuzYTNsxHryL4HsSenV6SPJ4S_8O8'; // a mesma chave pública do config.js
const SITE = 'https://thiagoawsjc.github.io/app-kids-demo/';
const API = 'https://identitytoolkit.googleapis.com/v1/';

const answer = (data) => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
const call = (path, body, headers) => {
  const r = UrlFetchApp.fetch(API + path, { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), headers: headers || {}, muteHttpExceptions: true });
  return { ok: r.getResponseCode() === 200, data: JSON.parse(r.getContentText() || '{}') };
};
const confirmLink = (email) => call(`projects/${PROJECT}/accounts:sendOobCode`, { requestType: 'VERIFY_EMAIL', email, returnOobLink: true, continueUrl: SITE },
  { Authorization: `Bearer ${ScriptApp.getOAuthToken()}`, 'x-goog-user-project': PROJECT });

function send(email, link) {
  const page = HtmlService.createTemplateFromFile('confirmar');
  page.link = link;
  MailApp.sendEmail({ to: email, name: 'App Kids', subject: 'Confirme seu e-mail no App Kids', htmlBody: page.evaluate().getContent(),
    body: `Olá! Você criou uma conta no app do Kids.\n\nPara confirmar que este e-mail é seu, abra este link:\n${link}\n\nDepois, volte ao app e continue o cadastro da sua família.\n\nNão foi você? Pode ignorar este e-mail.` });
}

// O app manda o login de quem acabou de criar a conta. O endereço vem do Firebase, nunca do pedido: ninguém consegue enviar para outra pessoa.
function doPost(e) {
  try {
    const { idToken } = JSON.parse(e.postData.contents);
    const who = call(`accounts:lookup?key=${API_KEY}`, { idToken });
    const user = who.ok && who.data.users && who.data.users[0];
    if (!user || !user.email || user.emailVerified) return answer({ ok: false });
    const cache = CacheService.getScriptCache();
    const [recent, times] = [`um ${user.localId}`, `dia ${user.localId}`];
    if (cache.get(recent)) return answer({ ok: true, recent: true });
    const count = Number(cache.get(times) || 0);
    if (count >= 5 || MailApp.getRemainingDailyQuota() < 1) return answer({ ok: false });
    const made = confirmLink(user.email);
    if (!made.ok || !made.data.oobLink) { console.error(JSON.stringify(made.data.error || {})); return answer({ ok: false }); }
    send(user.email, `${made.data.oobLink}&lang=pt-BR`);
    cache.put(recent, '1', 45);
    cache.put(times, String(count + 1), 21600);
    return answer({ ok: true });
  } catch (error) {
    console.error(String(error));
    return answer({ ok: false });
  }
}

// Para rodar à mão no editor: pede as autorizações e manda o modelo para a própria conta, com um link que só abre o app.
function teste() { send(Session.getEffectiveUser().getEmail(), SITE); }

// Também à mão: confere a permissão no Firebase sem mandar nada. "USER_NOT_FOUND" quer dizer que está tudo certo.
function testePermissao() { const { error } = confirmLink('ninguem@example.com').data; console.log(error ? `${error.status || error.code} ${error.message}` : 'gerou'); }
